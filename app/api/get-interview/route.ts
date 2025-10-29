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

        const searchParams = request.nextUrl.searchParams;
        const link = searchParams.get('link');

        const { data, error } = await supabase
            .from('interviews')
            .select('*')
            .eq('interview_link', link)
            .eq('status', 'active')
            .single();

        if (error) throw error;

        return NextResponse.json(data);
    } catch (error) {
        console.error('Error fetching interview:', error);
        return NextResponse.json({ error: 'Interview not found' }, { status: 404 });
    }
}