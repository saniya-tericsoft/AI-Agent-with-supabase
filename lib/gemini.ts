import { GoogleGenerativeAI } from '@google/generative-ai';

const geminiApiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || '';
if (!geminiApiKey) {
    console.warn('⚠️ NEXT_PUBLIC_GEMINI_API_KEY is not set. Gemini features will not work.');
}

const genAI = geminiApiKey ? new GoogleGenerativeAI(geminiApiKey) : null;

export async function generateInterviewQuestions(
    jobTitle: string,
    jobDescription: string,
    companyInfo?: string
) {
    if (!genAI) {
        console.warn('⚠️ Gemini API not configured, using fallback questions');
        return generateFallbackQuestions(jobTitle, jobDescription);
    }

    const model = genAI.getGenerativeModel({ 
        model: 'gemini-2.5-flash',
        generationConfig: {
            temperature: 0.8,
            maxOutputTokens: 3000, // For 10 questions - increased to prevent truncation
        }
    });

    // Detect industry type from job description
    const description = jobDescription.toLowerCase();
    const jobTitleLower = jobTitle.toLowerCase();
    let industryContext = '';
    
    if (description.includes('medical') || description.includes('healthcare') || description.includes('hospital') || 
        description.includes('doctor') || description.includes('nurse') || description.includes('patient') ||
        description.includes('clinical') || description.includes('pharmaceutical') || jobTitleLower.includes('medical') ||
        jobTitleLower.includes('health')) {
        industryContext = 'MEDICAL/HEALTHCARE INDUSTRY';
    } else if (description.includes('software') || description.includes('programming') || description.includes('developer') ||
               description.includes('coding') || description.includes('code') || description.includes('programmer') ||
               description.includes('engineer') || description.includes('technology') || jobTitleLower.includes('it') ||
               jobTitleLower.includes('software')) {
        industryContext = 'IT/TECHNOLOGY INDUSTRY';
    } else {
        industryContext = 'GENERAL/NON-IT INDUSTRY';
    }

    const prompt = `You are an expert recruiter specializing in ${industryContext}. Generate 10 highly customized interview questions for the following job position.

CRITICAL REQUIREMENTS:
1. This is for ${industryContext} - tailor ALL questions to this industry context
2. Read the job description THOROUGHLY - analyze every requirement, skill, and responsibility
3. Create questions that are HIGHLY SPECIFIC to this job and industry, NOT generic
4. Identify the specific domain, skills, tools, technologies, or knowledge areas mentioned
5. Questions must reflect the ACTUAL job requirements - if it's medical, ask medical questions; if IT, ask IT questions
6. Make questions INDUSTRY-SPECIFIC and ROLE-SPECIFIC

JOB TITLE: ${jobTitle}

FULL JOB DESCRIPTION:
${jobDescription}

${companyInfo ? `COMPANY INFO:\n${companyInfo}` : ''}

INSTRUCTIONS FOR QUESTION GENERATION:
1. Analyze the job description to identify:
   - Specific skills required (name them in questions)
   - Industry-specific knowledge needed
   - Tools, technologies, or methodologies mentioned
   - Experience level expected
   - Responsibilities and daily tasks

2. Generate EXACTLY 10 questions that:
   - Directly reference skills/tools from the job description
   - Are relevant to ${industryContext}
   - Test actual knowledge needed for this role
   - Feel natural and conversational
   - Cover: experience, skills, scenarios, problem-solving, domain knowledge

OUTPUT FORMAT - ABSOLUTELY CRITICAL - FOLLOW THIS EXACTLY:
Your output must be EXACTLY 10 lines, each containing ONE question.

Format rules:
1. Each line = ONE question
2. Question must end with a question mark (?)
3. No numbering, no bullets, no labels
4. No explanations, no comments
5. No "Here are 10 questions:" or similar text
6. Start directly with the first question
7. Each question on a new line

CORRECT OUTPUT EXAMPLE:
Tell me about your experience with React and TypeScript?
How do you handle state management in large applications?
Can you describe a project where you used REST APIs?
What is your approach to code testing and quality assurance?
How do you collaborate with design teams on frontend projects?
What experience do you have with version control systems?
Describe a challenging bug you debugged recently?
How do you stay updated with frontend technology trends?
What tools do you use for frontend performance optimization?
Do you have experience with CI/CD pipelines?

WRONG OUTPUT (DO NOT DO THIS):
- Don't add "Here are 10 questions:"
- Don't number them "1. Question text?"
- Don't add explanations
- Don't use bullets "- Question text?"

IMPORTANT: 
- Output ONLY the 10 questions, one per line, starting immediately
- Each question must be COMPLETE and end with a question mark (?)
- Do not include any other text before or after the questions
- Make sure all 10 questions are fully written (no partial/cut-off questions)
- Return all 10 questions even if the response might be long

EXAMPLE OF CORRECT FORMAT (START OUTPUT LIKE THIS):
Tell me about your experience with React and TypeScript?
How do you handle state management in large applications?
Can you describe a project where you used REST APIs?
What is your approach to code testing and quality assurance?
How do you collaborate with design teams on frontend projects?
What experience do you have with version control systems?
Describe a challenging bug you debugged recently?
How do you stay updated with frontend technology trends?
What tools do you use for frontend performance optimization?
Do you have experience with CI/CD pipelines?

NOW GENERATE EXACTLY 10 COMPLETE CUSTOMIZED QUESTIONS FOR THIS ${industryContext} POSITION:`;

    try {
        console.log('🤖 Calling Gemini API for question generation...');
        const result = await model.generateContent(prompt);
        const response = result.response.text();
        
        console.log('📝 Gemini Raw Response Length:', response.length);
        console.log('📝 Gemini Response (first 1000 chars):', response.substring(0, 1000));
        
        if (!response || response.trim().length === 0) {
            throw new Error('Gemini API returned empty response');
        }

        // Try multiple extraction strategies
        let lines: string[] = [];
        
        // Strategy 1: Extract by question marks first (most reliable)
        const questionMarkMatches = response.match(/[^?]*\?/g);
        if (questionMarkMatches && questionMarkMatches.length > 0) {
            lines = questionMarkMatches
                .map(q => q.trim())
                .filter(q => q.length > 10)
                .map(q => {
                    // Clean up the question
                    return q
                        .replace(/^\d+[.)]\s*/, '')
                        .replace(/^[\-\*\•]\s*/, '')
                        .replace(/^["']+|["']+$/g, '')
                        .trim();
                });
            console.log('📌 Strategy 1 (question marks): Found', lines.length, 'questions');
        }
        
        // Strategy 1b: Extract sentences that look like questions even without ?
        if (lines.length < 5) {
            // Split by line breaks and look for question-like sentences
            const linesWithoutQ = response.split(/\r?\n/).map(line => {
                const cleaned = line.trim()
                    .replace(/^\d+[.)]\s*/, '')
                    .replace(/^[\-\*\•]\s*/, '')
                    .replace(/^["']+|["']+$/g, '')
                    .trim();
                
                if (cleaned.length > 20) {
                    const lower = cleaned.toLowerCase();
                    // If it starts with question words, treat as question
                    if (lower.startsWith('tell me') ||
                        lower.startsWith('describe') ||
                        lower.startsWith('how ') ||
                        lower.startsWith('what ') ||
                        lower.startsWith('why ') ||
                        lower.startsWith('can you') ||
                        lower.startsWith('could you') ||
                        lower.startsWith('would you') ||
                        lower.startsWith('walk me') ||
                        lower.startsWith('explain') ||
                        lower.startsWith('share') ||
                        lower.startsWith('talk about')) {
                        // Add ? if missing
                        return cleaned.endsWith('?') ? cleaned : cleaned + '?';
                    }
                }
                return null;
            }).filter(q => q !== null) as string[];
            
            if (linesWithoutQ.length > lines.length) {
                lines = linesWithoutQ;
                console.log('📌 Strategy 1b (question-like without ?): Found', lines.length, 'questions');
            }
        }
        
        // Strategy 2: If question marks didn't work, try line-by-line
        if (lines.length < 5) {
            const lineBased = response
                .split(/\r?\n/)
                .map(line => {
                    let cleaned = line
                        .replace(/^\s*[\d\w]+[.)]\s*/, '')
                        .replace(/^\s*[\-\*\•]\s*/, '')
                        .replace(/^\s*["']|["']\s*$/g, '')
                        .replace(/^QUESTION\s*\d+\s*[:.]?\s*/i, '')
                        .replace(/^["']+|["']+$/g, '')
                        .trim();
                    return cleaned;
                })
                .filter(line => {
                    if (!line || line.length < 10) return false;
                    const lowerLine = line.toLowerCase();
                    // Exclude obvious non-questions
                    if (lowerLine.includes('example format') || 
                        lowerLine.includes('now generate') || 
                        lowerLine.includes('instructions') ||
                        lowerLine.includes('output format') ||
                        lowerLine.startsWith('note:') ||
                        lowerLine.startsWith('tip:') ||
                        lowerLine.includes('respond in json')) {
                        return false;
                    }
                    // Very lenient - accept anything with ? or question words
                    return line.includes('?') ||
                           lowerLine.startsWith('tell me') ||
                           lowerLine.startsWith('describe') ||
                           lowerLine.startsWith('how ') ||
                           lowerLine.startsWith('what ') ||
                           lowerLine.startsWith('why ') ||
                           lowerLine.startsWith('can you') ||
                           lowerLine.startsWith('could you') ||
                           lowerLine.startsWith('walk me') ||
                           lowerLine.startsWith('explain') ||
                           lowerLine.startsWith('share') ||
                           lowerLine.startsWith('talk about');
                })
                .map(line => {
                    line = line.trim();
                    if (!line.endsWith('?') && line.length > 15) {
                        line = line + '?';
                    }
                    return line;
                });
            
            if (lineBased.length > lines.length) {
                lines = lineBased;
                console.log('📌 Strategy 2 (line-based): Found', lines.length, 'questions');
            }
        }

        console.log('✅ Total extracted questions:', lines.length);
        console.log('📋 Sample questions:', lines.slice(0, 5));

        // Accept if we got at least 3 questions (very lenient - better than failing)
        if (lines.length >= 3) {
            // Use the extracted questions from Gemini
            const questions = lines.slice(0, 10);
            // If we got fewer than 10, supplement with variations or re-prompt
            if (questions.length < 10) {
                console.warn(`⚠️ Only extracted ${questions.length} questions. Will use what we have.`);
            }
            console.log('🎯 ✅ Using Gemini-generated questions:', questions.length);
            console.log('📝 Full questions list:');
            questions.forEach((q, i) => console.log(`  ${i+1}. ${q}`));
            return questions;
        }

        // If we didn't get enough questions, try JSON parsing as fallback
        try {
            const cleanResponse = response
                .replace(/```json\n?|\n?```/g, '')
                .replace(/```\n?|\n?```/g, '')
                .trim();
            
            const parsed = JSON.parse(cleanResponse);
            if (Array.isArray(parsed) && parsed.length >= 6) {
                console.log('🎯 ✅ Using JSON-parsed questions:', parsed.length);
                return parsed.slice(0, 10);
            }
        } catch (jsonError) {
            console.log('⚠️ JSON parsing failed, trying alternative extraction');
        }

        // Try alternative extraction - look for questions in numbered format
        const numberedQuestions = response.match(/\d+[.)]\s*(.+?\?)/g);
        if (numberedQuestions && numberedQuestions.length >= 5) {
            const extracted = numberedQuestions.map(q => q.replace(/^\d+[.)]\s*/, '').trim());
            console.log('🎯 ✅ Using numbered format extraction:', extracted.length);
            return extracted.slice(0, 10);
        }
        
        // Try extracting sentences ending with ? (even without line breaks)
        const allQuestions = response.split(/([^?]*\?)/g).filter(q => {
            const cleaned = q.trim();
            return cleaned.length > 15 && cleaned.includes('?');
        });
        if (allQuestions.length >= 3) {
            const cleaned = allQuestions.map(q => {
                return q.trim()
                    .replace(/^\d+[.)]\s*/, '')
                    .replace(/^[\-\*\•]\s*/, '')
                    .replace(/^["']+|["']+$/g, '')
                    .trim();
            }).filter(q => q.length > 10);
            if (cleaned.length >= 3) {
                console.log('🎯 ✅ Using sentence-based extraction:', cleaned.length);
                return cleaned.slice(0, 10);
            }
        }

        // Strategy 5: Handle truncated/incomplete responses - extract what we can
        if (lines.length === 0 && response.length > 50) {
            // Sometimes Gemini returns questions that got cut off - extract what we can
            // First try splitting by newlines, then by sentences
            const byNewlines = response.split(/\r?\n/).filter(line => line.trim().length > 20);
            
            let questionLike: string[] = [];
            
            // Process each line
            byNewlines.forEach(line => {
                const trimmed = line.trim()
                    .replace(/^\d+[.)]\s*/, '')
                    .replace(/^[\-\*\•]\s*/, '')
                    .replace(/^["']+|["']+$/g, '')
                    .trim();
                
                if (trimmed.length > 20) {
                    const lower = trimmed.toLowerCase();
                    // Check if it looks like a question start
                    const isQuestionStart = lower.startsWith('tell me') || lower.startsWith('describe') || 
                        lower.startsWith('how ') || lower.startsWith('what ') || 
                        lower.startsWith('why ') || lower.startsWith('can you') ||
                        lower.startsWith('could you') || lower.startsWith('would you') ||
                        lower.startsWith('explain') || lower.startsWith('share') || 
                        lower.startsWith('walk me') || lower.startsWith('talk about') ||
                        lower.startsWith('given your') || lower.startsWith('based on') ||
                        lower.startsWith('what\'s') || lower.startsWith('how do') ||
                        lower.startsWith('what do') || lower.startsWith('when ') ||
                        lower.startsWith('where ');
                    
                    if (isQuestionStart) {
                        // If it ends with a question mark, use as is
                        if (trimmed.endsWith('?')) {
                            questionLike.push(trimmed);
                        } 
                        // If it's reasonably long but cut off, complete it with ?
                        else if (trimmed.length > 30 && trimmed.split(' ').length > 5) {
                            // Check if it looks complete (doesn't end with connecting words that suggest truncation)
                            const lastWords = trimmed.toLowerCase().split(' ').slice(-3).join(' ');
                            if (!lastWords.includes('multiple') && !lastWords.includes('and the') && 
                                !lastWords.includes('or ') && !lastWords.includes('...')) {
                                questionLike.push(trimmed + '?');
                            } else {
                                // It's clearly truncated, but let's complete it intelligently
                                const completed = trimmed.replace(/,\s*(multiple|and the|or )[\s\S]*$/i, '?')
                                    .replace(/\s+\.\.\..*$/, '?')
                                    .trim();
                                if (completed.length > trimmed.length * 0.7) { // At least 70% of original
                                    questionLike.push(completed.endsWith('?') ? completed : completed + '?');
                                }
                            }
                        }
                    }
                }
            });
            
            // If still nothing, try splitting the whole response by sentences
            if (questionLike.length === 0 && response.includes(' ')) {
                const sentences = response.split(/[.!?\n]/).filter(s => s.trim().length > 25);
                sentences.forEach(s => {
                    const trimmed = s.trim()
                        .replace(/^\d+[.)]\s*/, '')
                        .replace(/^[\-\*\•]\s*/, '')
                        .trim();
                    if (trimmed.length > 25) {
                        const lower = trimmed.toLowerCase();
                        if (lower.startsWith('how ') || lower.startsWith('what ') || 
                            lower.startsWith('tell me') || lower.startsWith('describe') ||
                            lower.startsWith('given your') || lower.startsWith('can you')) {
                            questionLike.push(trimmed.endsWith('?') ? trimmed : trimmed + '?');
                        }
                    }
                });
            }
            
            if (questionLike.length >= 3) {
                lines = questionLike.filter((q, i, arr) => arr.indexOf(q) === i); // Remove duplicates
                console.log('📌 Strategy 5 (partial/truncated response): Found', lines.length, 'questions');
            }
        }

        // Last resort: Try to generate with simpler prompt
        console.warn('⚠️ Primary extraction failed. Trying simpler prompt...');
        try {
            const simplePrompt = `Generate exactly 10 interview questions for this ${jobTitle} position based on this job description: ${jobDescription.substring(0, 800)}. Return only the questions, one per line, each ending with ?. Start immediately with question 1.`;
            
            const simpleResult = await model.generateContent(simplePrompt);
            const simpleResponse = simpleResult.response.text();
            console.log('📝 Simple prompt response:', simpleResponse.substring(0, 500));
            
            // Extract questions from simple response
            const simpleQuestions = simpleResponse
                .split(/\r?\n/)
                .map(line => {
                    let q = line.trim()
                        .replace(/^\d+[.)]\s*/, '')
                        .replace(/^[\-\*\•]\s*/, '')
                        .replace(/^["']+|["']+$/g, '')
                        .trim();
                    if (q && q.length > 15 && !q.toLowerCase().includes('generate') && !q.toLowerCase().includes('question')) {
                        return q.endsWith('?') ? q : q + '?';
                    }
                    return null;
                })
                .filter(q => q !== null && q.length > 15) as string[];
            
            if (simpleQuestions.length >= 3) {
                console.log('🎯 ✅ Using questions from simple prompt:', simpleQuestions.length);
                return simpleQuestions.slice(0, 10);
            }
        } catch (retryError) {
            console.error('❌ Retry with simple prompt also failed:', retryError);
        }

        // Log the raw response for debugging
        console.error('❌ Failed to extract enough questions from Gemini response');
        console.error('📄 Raw response length:', response.length);
        console.error('📄 Full response:', response);
        console.error('📄 Extracted lines so far:', lines);
        
        // If we have at least 1 question, use it and generate rest based on JD
        if (lines.length > 0) {
            console.warn('⚠️ Only got', lines.length, 'questions. Will supplement with job-specific questions.');
            // Generate supplemental questions based on job description
            const supplemental = generateSupplementalQuestions(jobTitle, jobDescription, 10 - lines.length);
            const allQuestions = [...lines, ...supplemental].slice(0, 10);
            console.log('🎯 Using partial Gemini questions + supplements:', allQuestions.length);
            return allQuestions;
        }
        
        // Absolute last resort - throw error
        throw new Error(`Failed to generate questions from Gemini API. Only extracted ${lines.length} questions. Response preview: ${response.substring(0, 500)}`);
    } catch (error: any) {
        console.error('❌ Gemini API Error:', error);
        
        // Only use fallback if it's a network/API error, not extraction error
        if (error?.message?.includes('Failed to generate questions')) {
            // This is an extraction error - rethrow to surface the issue
            throw error;
        }
        
        // For actual API errors (network, auth, etc), still use fallback but log warning
        console.error('⚠️ Using fallback questions due to API error. Check Gemini API configuration.');
        throw new Error(`Gemini API error: ${error.message}. Please check API key and configuration.`);
    }
}

// Helper function to generate supplemental questions when we get partial results
function generateSupplementalQuestions(jobTitle: string, jobDescription: string, count: number): string[] {
    const description = jobDescription.toLowerCase();
    
    // Extract key skills/technologies
    const techKeywords = [
        'react', 'angular', 'vue', 'python', 'java', 'javascript', 'typescript',
        'node', 'django', 'flask', 'spring', 'docker', 'kubernetes', 'aws',
        'azure', 'sql', 'mongodb', 'postgresql', 'rest', 'graphql', 'api'
    ];
    
    const foundTechs = techKeywords.filter(tech => description.includes(tech)).slice(0, 3);
    const techText = foundTechs.length > 0 ? foundTechs.join(', ') : 'the required technologies';
    
    const baseQuestions = [
        `Tell me about your background and what interests you about this ${jobTitle} role?`,
        `How does your previous experience relate to this position?`,
        `Can you describe a recent project relevant to this ${jobTitle} role?`,
        `${foundTechs.length > 0 ? `What experience do you have with ${techText}?` : `What skills do you bring to this ${jobTitle} role?`}`,
        `Tell me about a complex challenge you faced in a similar role and how you solved it?`,
        `How do you stay updated with the latest trends and technologies in your field?`,
        `Describe a situation where you had to work under pressure or tight deadlines?`,
        `Can you walk me through your process for tackling a new technical problem?`,
        `What motivates you in your work as a ${jobTitle}?`,
        `How do you approach collaboration and communication with team members?`
    ];
    
    return baseQuestions.slice(0, count);
}

// Helper function to generate better fallback questions
function generateFallbackQuestions(jobTitle: string, jobDescription: string): string[] {
    // Extract key technologies from job description
    const description = jobDescription.toLowerCase();
    const technologies: string[] = [];
    
    // Common tech keywords
    const techKeywords = [
        'react', 'angular', 'vue', 'python', 'java', 'javascript', 'typescript',
        'node', 'django', 'flask', 'spring', 'docker', 'kubernetes', 'aws',
        'azure', 'sql', 'mongodb', 'postgresql', 'rest', 'graphql', 'api',
        'microservices', 'ci/cd', 'git', 'agile', 'scrum'
    ];
    
    techKeywords.forEach(tech => {
        if (description.includes(tech)) {
            technologies.push(tech);
        }
    });

    const techList = technologies.slice(0, 5).join(', ') || 'the required technologies';

    // Generate 10 diverse questions covering multiple aspects
    return [
        `Tell me about your background and what interests you about this ${jobTitle} role?`,
        `How does your previous experience relate to this position?`,
        `Can you describe a recent project relevant to this ${jobTitle} role?`,
        `What experience do you have with ${techList}?`,
        `Tell me about a complex challenge you faced in a similar role and how you solved it?`,
        `How do you stay updated with the latest trends and technologies in your field?`,
        `Describe a situation where you had to work under pressure or tight deadlines?`,
        `Can you walk me through your process for tackling a new technical problem?`,
        `What motivates you in your work as a ${jobTitle}?`,
        `How do you approach collaboration and communication with team members?`
    ];
}

export async function evaluateAnswer(
    question: string,
    answer: string,
    jobTitle: string,
    conversationHistory: Array<{ question: string; answer: string }>
) {
    if (!genAI) {
        console.warn('⚠️ Gemini API not configured, using default evaluation');
        return {
            evaluation: 'neutral',
            reason: 'AI evaluation not available',
            shouldContinue: true,
        };
    }

    const model = genAI.getGenerativeModel({ 
        model: 'gemini-2.5-flash',
        generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 512,
        }
    });

    const historyText = conversationHistory
        .slice(-3)
        .map((h, i) => `Q: ${h.question}\nA: ${h.answer}`)
        .join('\n');

    const prompt = `Evaluate this interview answer for ${jobTitle} position.

${historyText ? `Recent context:\n${historyText}\n` : ''}
Current Q: ${question}
Current A: ${answer}

Respond with JSON only:
{
  "evaluation": "positive" or "negative",
  "reason": "brief reason (max 50 words)",
  "shouldContinue": true or false
}

Set shouldContinue=false if:
- Candidate clearly lacks required skills
- Answers show fundamental misunderstanding
- Multiple weak answers in a row
- Candidate explicitly wants to end interview`;

    try {
        const result = await model.generateContent(prompt);
        const response = result.response.text();

        const cleanedResponse = response.replace(/```json\n?|\n?```/g, '').trim();
        const parsed = JSON.parse(cleanedResponse);
        
        return {
            evaluation: parsed.evaluation || 'neutral',
            reason: parsed.reason || 'Evaluated',
            shouldContinue: parsed.shouldContinue !== false
        };
    } catch (error) {
        console.error('Evaluation error:', error);
        return {
            evaluation: 'neutral',
            reason: 'Unable to evaluate',
            shouldContinue: true,
        };
    }
}

// NEW: Function to detect if candidate is asking a question
export async function detectQuestion(answer: string): Promise<boolean> {
    const questionIndicators = [
        '?',
        'can you tell me',
        'what is',
        'what are',
        'how does',
        'could you explain',
        'i want to know',
        'tell me about',
        'what about',
        'can i ask',
        'i have a question',
        'may i know',
        'could i know'
    ];

    const lowerAnswer = answer.toLowerCase().trim();
    return questionIndicators.some(indicator => lowerAnswer.includes(indicator));
}

// NEW: Function to answer candidate questions
export async function answerCandidateQuestion(
    candidateQuestion: string,
    jobTitle: string,
    jobDescription: string,
    companyInfo: string
): Promise<string> {
    if (!genAI) {
        return "That's an excellent question! Unfortunately, I don't have that specific information at the moment, but the hiring team will be able to provide more details. Let's continue with the interview for now.";
    }

    const model = genAI.getGenerativeModel({ 
        model: 'gemini-2.5-flash',
        generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 300,
        }
    });

    const prompt = `You are an interviewer for a ${jobTitle} position. A candidate asked you a question during the interview.

Job Title: ${jobTitle}
Job Description: ${jobDescription.substring(0, 600)}
Company Info: ${companyInfo ? companyInfo.substring(0, 400) : 'Not provided'}

Candidate's Question: "${candidateQuestion}"

Provide a helpful, concise answer (2-4 sentences) based on the information available. If information isn't available, politely say so. Be professional and encouraging.

Answer:`;

    try {
        const result = await model.generateContent(prompt);
        const response = result.response.text().trim();
        return response || "That's a great question! Based on the job description, I'd be happy to discuss that further. However, let's continue with the interview questions first, and we can address more details at the end.";
    } catch (error) {
        console.error('Answer generation error:', error);
        return "That's an excellent question! Unfortunately, I don't have that specific information at the moment, but the hiring team will be able to provide more details. Let's continue with the interview for now.";
    }
}

export async function generateNextQuestion(
    candidateName: string,
    previousQuestion: string,
    previousAnswer: string,
    remainingQuestions: string[]
) {
    if (remainingQuestions.length === 0) return null;

    const nextQuestion = remainingQuestions[0];
    return `Hey ${candidateName}, ${nextQuestion.toLowerCase()}`;
}