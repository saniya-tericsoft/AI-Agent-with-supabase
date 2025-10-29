import { NextRequest, NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export async function DELETE(request: NextRequest) {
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

        // Delete interview (CASCADE will delete related sessions and conversations)
        const { error } = await supabase
            .from('interviews')
            .delete()
            .eq('id', id);

        if (error) {
            console.error('Database error:', error);
            throw new Error(`Database error: ${error.message}`);
        }

        return NextResponse.json({ 
            message: 'Interview deleted successfully'
        });
    } catch (error: any) {
        console.error('Error deleting interview:', error);
        return NextResponse.json(
            { 
                error: error.message || 'Failed to delete interview'
            },
            { status: 500 }
        );
    }
}

