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
        const id = searchParams.get('id');

        if (!id) {
            return NextResponse.json(
                { error: 'Interview ID is required' },
                { status: 400 }
            );
        }

        // Fetch interview by ID
        const { data, error } = await supabase
            .from('interviews')
            .select('*')
            .eq('id', id)
            .single();

        if (error) {
            console.error('Database error:', error);
            throw new Error(`Database error: ${error.message}`);
        }

        if (!data) {
            return NextResponse.json(
                { error: 'Interview not found' },
                { status: 404 }
            );
        }

        return NextResponse.json({ interview: data });
    } catch (error: any) {
        console.error('Error fetching interview:', error);
        return NextResponse.json(
            { 
                error: error.message || 'Failed to fetch interview',
                interview: null
            },
            { status: error.message?.includes('not found') ? 404 : 500 }
        );
    }
}

