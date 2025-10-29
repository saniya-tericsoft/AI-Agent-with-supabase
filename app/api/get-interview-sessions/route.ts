import { NextRequest, NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export async function GET(request: NextRequest) {
    try {
        if (!isSupabaseConfigured) {
            return NextResponse.json(
                { error: 'Database not configured' },
                { status: 500 }
            );
        }

        if (!supabase) {
            throw new Error('Supabase client is not initialized');
        }

        const searchParams = request.nextUrl.searchParams;
        const interviewId = searchParams.get('interviewId');

        if (!interviewId) {
            return NextResponse.json(
                { error: 'Interview ID is required' },
                { status: 400 }
            );
        }

        // Fetch all sessions for this interview with their evaluation data
        const { data: sessions, error } = await supabase
            .from('interview_sessions')
            .select('*')
            .eq('interview_id', interviewId)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Database error:', error);
            throw new Error(`Database error: ${error.message}`);
        }

        // Format sessions data with parsed evaluation
        const formattedSessions = (sessions || []).map((session: any) => {
            let evaluationData = null;
            let rating = null;
            
            // Parse evaluation if it exists
            if (session.evaluation) {
                try {
                    // Handle both JSON string and JSONB
                    if (typeof session.evaluation === 'string') {
                        evaluationData = JSON.parse(session.evaluation);
                    } else {
                        evaluationData = session.evaluation;
                    }
                    rating = evaluationData?.rating || null;
                } catch (e) {
                    console.error('Error parsing evaluation:', e);
                }
            }

            return {
                id: session.id,
                candidate_name: session.candidate_name || 'Anonymous',
                started_at: session.started_at,
                completed_at: session.completed_at,
                status: session.status,
                total_questions_asked: session.total_questions_asked || 0,
                rating: rating,
                evaluation: evaluationData,
                created_at: session.created_at,
            };
        });

        return NextResponse.json({ 
            sessions: formattedSessions,
            total: formattedSessions.length
        });
    } catch (error: any) {
        console.error('Error fetching interview sessions:', error);
        return NextResponse.json(
            { 
                error: error.message || 'Failed to fetch interview sessions',
                sessions: [],
                total: 0
            },
            { status: 500 }
        );
    }
}

