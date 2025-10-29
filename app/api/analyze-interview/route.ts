import { NextRequest, NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { GoogleGenerativeAI } from '@google/generative-ai';

export const maxDuration = 60;

const geminiApiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || '';
const genAI = geminiApiKey ? new GoogleGenerativeAI(geminiApiKey) : null;

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { 
            sessionId, 
            interviewId, 
            jobTitle, 
            jobDescription, 
            conversationHistory 
        } = body;

        if (!conversationHistory || conversationHistory.length === 0) {
            return NextResponse.json(
                { error: 'No conversation history provided' },
                { status: 400 }
            );
        }

        if (!genAI) {
            return NextResponse.json(
                { 
                    error: 'AI analysis not available',
                    rating: 5.0,
                    reasons: ['AI service not configured. Default rating provided.']
                },
                { status: 500 }
            );
        }

        // Build detailed conversation text with proper formatting
        const conversationText = conversationHistory
            .map((entry: any, index: number) => {
                return `QUESTION ${index + 1}:\n"${entry.question}"\n\nCANDIDATE'S ANSWER:\n"${entry.answer}"\n\n---\n`;
            })
            .join('\n');

        const model = genAI.getGenerativeModel({ 
            model: 'gemini-2.5-flash',
            generationConfig: {
                temperature: 0.5,
                maxOutputTokens: 3000,
            }
        });

        const prompt = `You are an expert technical recruiter and interviewer evaluating a candidate's interview performance. Your task is to deeply analyze each question-answer pair and provide a comprehensive evaluation.

JOB TITLE: ${jobTitle}

FULL JOB DESCRIPTION:
${jobDescription}

COMPLETE INTERVIEW CONVERSATION:
${conversationText}

CRITICAL INSTRUCTIONS:
1. Analyze EACH question-answer pair individually
2. Evaluate the QUALITY of each answer, not just quantity
3. Assess how well each answer addresses the specific question asked
4. Consider relevance to the job requirements for each response
5. Evaluate technical depth, clarity, and substance of answers
6. Consider communication skills demonstrated in answers

EVALUATION CRITERIA (Apply to each Q&A pair):
- Relevance: Does the answer directly address the question and relate to the job?
- Depth: Does the answer show sufficient knowledge and understanding?
- Clarity: Is the answer clear, well-structured, and easy to understand?
- Examples: Does the candidate provide specific examples or concrete details?
- Technical Accuracy: Are technical concepts mentioned correctly (if applicable)?
- Professionalism: Is the tone appropriate and professional?

RATING GUIDELINES:
- 9.0-10.0: Exceptional - Outstanding answers that exceed requirements, excellent technical depth, clear communication
- 7.0-8.9: Strong - Good answers that meet requirements, solid technical knowledge, clear responses
- 5.0-6.9: Average - Adequate answers but may lack depth or specific examples, basic understanding shown
- 3.0-4.9: Below Average - Answers are vague, lack specifics, or show limited understanding
- 0.0-2.9: Poor - Answers don't address questions, show poor understanding, or lack substance

IMPORTANT:
- Base the rating SOLELY on the QUALITY of answers provided, not on number of questions answered
- If candidate answered well but only a few questions, they can still score high
- If candidate answered many questions poorly, score should be low
- Provide specific examples from their answers in your feedback

RESPOND IN JSON FORMAT ONLY:
{
  "rating": 7.5,
  "reasons": [
    "Specific feedback point 1 referencing their actual answer...",
    "Specific feedback point 2 with example from conversation...",
    "Specific feedback point 3...",
    "Specific feedback point 4...",
    "Specific feedback point 5...",
    "Overall assessment based on answer quality..."
  ]
}

Ensure the rating is a number between 0.0 and 10.0, and provide 6-8 detailed reasons that reference specific answers from the conversation.`;

        console.log('🔍 Starting interview analysis...');
        console.log('📝 Conversation history summary:', {
            totalQuestions: conversationHistory.length,
            questions: conversationHistory.map((e: any, i: number) => ({
                qNum: i + 1,
                question: e.question.substring(0, 60) + '...',
                answerLength: e.answer?.length || 0,
            })),
        });
        console.log('🎯 Job details:', {
            title: jobTitle,
            descriptionLength: jobDescription.length,
        });
        
        const result = await model.generateContent(prompt);
        const response = result.response.text();
        
        console.log('📊 Raw analysis response:', response.substring(0, 500));

        // Parse the JSON response
        let analysis;
        try {
            const cleanResponse = response
                .replace(/```json\n?|\n?```/g, '')
                .replace(/```\n?|```/g, '')
                .trim();
            
            analysis = JSON.parse(cleanResponse);
            
            // Validate and normalize rating
            let rating = parseFloat(analysis.rating);
            if (isNaN(rating) || rating < 0) rating = 0;
            if (rating > 10) rating = 10;
            analysis.rating = parseFloat(rating.toFixed(1));

            // Ensure reasons is an array
            if (!Array.isArray(analysis.reasons)) {
                analysis.reasons = [String(analysis.reasons)];
            }

            // Ensure at least 5 reasons with good detail
            if (analysis.reasons.length < 5) {
                const needed = 5 - analysis.reasons.length;
                for (let i = 0; i < needed; i++) {
                    analysis.reasons.push('Additional evaluation based on overall answer quality and relevance to job requirements.');
                }
            }
            
            // Limit to 8 reasons max for UI
            analysis.reasons = analysis.reasons.slice(0, 8);
        } catch (parseError) {
            console.error('❌ Error parsing analysis response:', parseError);
            console.error('Raw response that failed:', response);
            
            // Try to extract rating from text if JSON parse fails
            const ratingMatch = response.match(/rating["\s:]+([0-9.]+)/i);
            const extractedRating = ratingMatch ? parseFloat(ratingMatch[1]) : null;
            
            if (extractedRating !== null && !isNaN(extractedRating) && extractedRating >= 0 && extractedRating <= 10) {
                // We got a rating, try to extract reasons
                const reasonsMatch = response.match(/reasons["\s:]*\[([^\]]+)\]/i);
                let reasons = [
                    'Analysis based on answer quality and relevance to job requirements.',
                    'Evaluation considers clarity and depth of responses provided.',
                    'Assessment reflects how well answers addressed each question.',
                ];
                
                if (reasonsMatch) {
                    // Try to extract individual reasons
                    const reasonsText = reasonsMatch[1];
                    const extractedReasons = reasonsText.split(',').slice(0, 5);
                    if (extractedReasons.length > 0) {
                        reasons = extractedReasons.map(r => r.trim().replace(/^["']|["']$/g, ''));
                    }
                }
                
                analysis = {
                    rating: parseFloat(Math.min(10, Math.max(0, extractedRating)).toFixed(1)),
                    reasons: reasons.slice(0, 6),
                };
            } else {
                // Complete fallback - but don't base on quantity
                analysis = {
                    rating: 5.0,
                    reasons: [
                        'Unable to complete detailed analysis due to response format issues.',
                        'All interview responses have been recorded for manual review.',
                        'Evaluation requires detailed review of specific question-answer pairs.',
                        'Analysis would benefit from examining individual answer quality and relevance.',
                        'Please review the conversation history for comprehensive assessment.',
                    ]
                };
            }
        }

        // Store analysis in database if configured
        if (isSupabaseConfigured && supabase) {
            try {
                // Store as JSONB (Supabase will handle the conversion)
                await supabase
                    .from('interview_sessions')
                    .update({
                        evaluation: analysis, // Store as JSON object, Supabase will convert to JSONB
                    })
                    .eq('id', sessionId);
            } catch (dbError) {
                console.error('Error storing analysis in database:', dbError);
                // Continue even if DB update fails
            }
        }

        console.log('✅ Analysis completed. Rating:', analysis.rating);

        return NextResponse.json({
            rating: analysis.rating,
            reasons: analysis.reasons,
            totalQuestions: conversationHistory.length,
        });
    } catch (error: any) {
        console.error('❌ Error analyzing interview:', error);
        
        // Return default analysis on error
        return NextResponse.json(
            {
                rating: 5.0,
                reasons: [
                    'Unable to complete full analysis due to technical issues.',
                    'Interview responses were received and recorded.',
                    'Manual review may be required for detailed evaluation.',
                ],
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            },
            { status: 500 }
        );
    }
}

