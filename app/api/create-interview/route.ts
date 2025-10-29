import { NextRequest, NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { generateInterviewQuestions } from '@/lib/gemini';

export const maxDuration = 60;

export async function POST(request: NextRequest) {
    try {
        // Check Supabase configuration
        if (!isSupabaseConfigured) {
            return NextResponse.json(
                { 
                    error: 'Database not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local file.' 
                },
                { status: 500 }
            );
        }

        const body = await request.json();
        const { jobTitle, jobDescription, companyInfo } = body;

        if (!jobTitle || !jobDescription) {
            return NextResponse.json(
                { error: 'Job title and description are required' },
                { status: 400 }
            );
        }

        console.log('📋 Creating interview for:', jobTitle);
        console.log('📄 Job description length:', jobDescription.length);
        console.log('🏢 Company info provided:', !!companyInfo);

        // Generate unique interview link
        const interviewLink = Math.random().toString(36).substring(2, 15);

        // Generate questions with timeout protection
        let questions: string[] = [];
        try {
            const timeoutPromise = new Promise<never>((_, reject) => 
                setTimeout(() => reject(new Error('Question generation timeout - Gemini API took too long')), 55000)
            );
            
            console.log('🚀 Starting question generation with Gemini API...');
            questions = await Promise.race([
                generateInterviewQuestions(jobTitle, jobDescription, companyInfo),
                timeoutPromise
            ]);
            console.log('✅ Question generation completed:', questions.length, 'questions');
            console.log('📝 First question preview:', questions[0]?.substring(0, 100));
            
            // Validate we got questions from Gemini
            if (!questions || questions.length === 0) {
                throw new Error('Gemini API returned no questions');
            }
            
            if (questions.length < 6) {
                console.warn('⚠️ Only got', questions.length, 'questions from Gemini. Expected 10.');
            }
        } catch (error: any) {
            console.error('❌ Question generation error:', error);
            // Don't use fallback - throw error to force fixing
            return NextResponse.json(
                { 
                    error: `Failed to generate interview questions: ${error.message || 'Unknown error'}. Please check Gemini API configuration and try again.`,
                    details: process.env.NODE_ENV === 'development' ? error.message : undefined
                },
                { status: 500 }
            );
        }

        // Store interview in database
        if (!supabase) {
            throw new Error('Supabase client is not initialized');
        }

        // Prepare the insert data - handle optional fields
        const insertData: any = {
            job_title: jobTitle,
            job_description: jobDescription,
            company_info: companyInfo || '',
            interview_link: interviewLink,
            status: 'active',
        };

        // Only include questions if the column exists (safe if migration hasn't run yet)
        // The questions will be stored, but if column doesn't exist, we'll catch the error
        insertData.questions = questions;

        const { data, error } = await supabase
            .from('interviews')
            .insert(insertData)
            .select()
            .single();

        if (error) {
            console.error('❌ Database error details:', {
                message: error.message,
                code: error.code,
                details: error.details,
                hint: error.hint
            });
            
            // Check if it's a missing column error
            if (error.message?.includes('column') && error.message?.includes('does not exist')) {
                throw new Error(`Database schema error: Missing column. Please run the migration: supabase/migrations/add_questions_column.sql. Original error: ${error.message}`);
            }
            
            throw new Error(`Database error: ${error.message} (Code: ${error.code || 'UNKNOWN'})`);
        }

        return NextResponse.json({ 
            interviewLink, 
            questions,
            message: 'Interview created successfully'
        });
    } catch (error: any) {
        console.error('❌ Error creating interview:', error);
        const errorMessage = error?.message || 'Unknown error occurred';
        const errorCode = error?.code || 'UNKNOWN';
        
        // Provide more specific error messages
        let userMessage = 'Failed to create interview. Please check your configuration.';
        
        if (errorMessage.includes('Database error')) {
            userMessage = `Database error: ${errorMessage}`;
        } else if (errorMessage.includes('Supabase')) {
            userMessage = 'Database configuration error. Please check your Supabase credentials.';
        } else if (errorMessage.includes('Timeout')) {
            userMessage = 'Request timed out. Please try again.';
        }
        
        return NextResponse.json(
            { 
                error: userMessage,
                details: process.env.NODE_ENV === 'development' ? errorMessage : undefined,
                code: process.env.NODE_ENV === 'development' ? errorCode : undefined
            },
            { status: 500 }
        );
    }
}