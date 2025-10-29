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

        // Fetch all interviews, ordered by most recent first
        const { data, error } = await supabase
            .from('interviews')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Database error:', error);
            throw new Error(`Database error: ${error.message}`);
        }

        return NextResponse.json({ interviews: data || [] });
    } catch (error: any) {
        console.error('Error fetching interviews:', error);
        return NextResponse.json(
            { 
                error: error.message || 'Failed to fetch interviews',
                interviews: []
            },
            { status: 500 }
        );
    }
}

