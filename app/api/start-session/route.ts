import { NextRequest, NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export async function POST(request: NextRequest) {
    try {
        if (!isSupabaseConfigured) {
            return NextResponse.json(
                { error: 'Database not configured' },
                { status: 500 }
            );
        }

        const body = await request.json();
        const { interviewId, candidateName } = body;

        const { data, error } = await supabase
            .from('interview_sessions')
            .insert({
                interview_id: interviewId,
                candidate_name: candidateName,
                status: 'in_progress',
            })
            .select()
            .single();

        if (error) throw error;

        return NextResponse.json({ sessionId: data.id });
    } catch (error) {
        console.error('Error starting session:', error);
        return NextResponse.json({ error: 'Failed to start session' }, { status: 500 });
    }
}