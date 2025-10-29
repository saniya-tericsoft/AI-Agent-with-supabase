import { NextRequest, NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { evaluateAnswer, detectQuestion, answerCandidateQuestion } from '@/lib/gemini';

export async function POST(request: NextRequest) {
    try {
        if (!isSupabaseConfigured) {
            return NextResponse.json(
                { error: 'Database not configured' },
                { status: 500 }
            );
        }

        const body = await request.json();
        const { 
            sessionId, 
            questionNumber, 
            question, 
            answer, 
            conversationHistory, 
            jobTitle, 
            allQuestions,
            interviewId // NEW: Need interview ID to fetch job details
        } = body;

        // NEW: Check if candidate is asking a question
        const isCandidateAsking = await detectQuestion(answer);

        if (isCandidateAsking) {
            // Fetch interview details to answer candidate's question
            const { data: interviewData } = await supabase
                .from('interviews')
                .select('job_description, company_info')
                .eq('id', interviewId)
                .single();

            if (interviewData) {
                // Generate answer to candidate's question
                const aiAnswer = await answerCandidateQuestion(
                    answer,
                    jobTitle,
                    interviewData.job_description,
                    interviewData.company_info || ''
                );

                // Store the candidate question and AI response
                await supabase.from('interview_conversations').insert({
                    session_id: sessionId,
                    question_number: questionNumber,
                    question: `[CANDIDATE QUESTION]: ${answer}`,
                    answer: aiAnswer,
                    ai_evaluation: JSON.stringify({
                        type: 'candidate_question',
                        handled: true
                    }),
                });

                // Return the AI's answer and repeat the current question
                return NextResponse.json({
                    shouldContinue: true,
                    nextQuestion: question, // Repeat same question
                    candidateAskedQuestion: true,
                    aiResponse: aiAnswer,
                    evaluation: 'incomplete'
                });
            }
        }

        // EXISTING: Normal answer evaluation flow
        const conversationEntry = await supabase.from('interview_conversations').insert({
            session_id: sessionId,
            question_number: questionNumber,
            question,
            answer,
            ai_evaluation: 'pending',
        }).select().single();

        let evaluation;
        try {
            const timeoutPromise = new Promise<never>((_, reject) => 
                setTimeout(() => reject(new Error('Timeout')), 15000)
            );
            
            evaluation = await Promise.race([
                evaluateAnswer(question, answer, jobTitle, conversationHistory),
                timeoutPromise
            ]);
        } catch (error) {
            console.error('Evaluation timeout:', error);
            evaluation = {
                evaluation: 'neutral',
                reason: 'Evaluation timeout',
                shouldContinue: true,
            };
        }

        await supabase
            .from('interview_conversations')
            .update({ ai_evaluation: JSON.stringify(evaluation) })
            .eq('id', conversationEntry.data.id);

        await supabase
            .from('interview_sessions')
            .update({ total_questions_asked: questionNumber })
            .eq('id', sessionId);

        const { data: session } = await supabase
            .from('interview_sessions')
            .select('interview_id, candidate_name')
            .eq('id', sessionId)
            .single();

        let nextQuestion = null;
        const storedQuestions = allQuestions || [];
        
        console.log('🔍 Question progression debug:', {
            questionNumber,
            allQuestionsProvided: Array.isArray(allQuestions),
            allQuestionsLength: allQuestions?.length || 0,
            storedQuestionsLength: storedQuestions.length,
            storedQuestionsPreview: storedQuestions.slice(0, 3),
            shouldContinue: evaluation.shouldContinue
        });
        
        // Next question index: if we just answered question 1 (questionNumber=1), next is index 1 (2nd question)
        const nextQuestionIndex = questionNumber;
        
        if (evaluation.shouldContinue && nextQuestionIndex < 10 && nextQuestionIndex < storedQuestions.length) {
            const nextQuestionText = storedQuestions[nextQuestionIndex];
            
            if (!nextQuestionText) {
                console.error(`❌ Question at index ${nextQuestionIndex} is empty or undefined`);
            }
            
            // Make questions more conversational - don't repeat name every time
            // Add natural transitions based on question number
            let conversationalPrefix = '';
            if (nextQuestionIndex === 1) {
                // First question (index 1 = 2nd question overall)
                conversationalPrefix = 'Great! ';
            } else if (nextQuestionIndex === 2) {
                conversationalPrefix = 'Interesting! ';
            } else if (nextQuestionIndex === 3) {
                conversationalPrefix = 'Thanks for sharing that. ';
            } else if (nextQuestionIndex >= 4 && nextQuestionIndex <= 6) {
                conversationalPrefix = 'That\'s helpful to know. ';
            } else {
                // Later questions - more varied
                const transitions = ['Got it. ', 'Understood. ', 'I see. ', 'That makes sense. '];
                conversationalPrefix = transitions[Math.floor(Math.random() * transitions.length)];
            }
            
            // Use question as-is, add conversational prefix
            nextQuestion = `${conversationalPrefix}${nextQuestionText}`;
            console.log(`✅ Next question generated (index ${nextQuestionIndex}):`, nextQuestion);
        } else {
            console.log(`⚠️ No next question. Reason:`, {
                shouldContinue: evaluation.shouldContinue,
                nextQuestionIndex,
                maxQuestions: 10,
                totalStored: storedQuestions.length,
                condition1: nextQuestionIndex < 10,
                condition2: nextQuestionIndex < storedQuestions.length
            });
        }

        let finalEvaluation = 'incomplete';
        if (!evaluation.shouldContinue) {
            finalEvaluation = evaluation.evaluation === 'negative' ? 'not_fit' : 'good_fit';
        } else if (questionNumber >= 10 || questionNumber >= storedQuestions.length) {
            finalEvaluation = evaluation.evaluation === 'negative' ? 'not_fit' : 'good_fit';
        }

        return NextResponse.json({
            ...evaluation,
            nextQuestion,
            evaluation: finalEvaluation,
            candidateAskedQuestion: false
        });
    } catch (error) {
        console.error('Error submitting answer:', error);
        return NextResponse.json({ error: 'Failed to submit answer' }, { status: 500 });
    }
}