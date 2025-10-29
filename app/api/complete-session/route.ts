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
        const { sessionId, evaluation, totalQuestions } = body;

        // Build update object
        const updateData: any = {
            status: 'completed',
            completed_at: new Date().toISOString(),
            total_questions_asked: totalQuestions,
        };

        // Only update evaluation if provided (may already be set by analyze-interview)
        if (evaluation !== undefined) {
            updateData.evaluation = evaluation; // Store as JSON object, Supabase will convert to JSONB if needed
        }

        const { error } = await supabase
            .from('interview_sessions')
            .update(updateData)
            .eq('id', sessionId);

        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Error completing session:', error);
        return NextResponse.json({ error: 'Failed to complete session' }, { status: 500 });
    }
}