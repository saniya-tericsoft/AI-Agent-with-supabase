import { NextRequest, NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export async function PUT(request: NextRequest) {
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

        const body = await request.json();
        const { id, jobTitle, jobDescription, companyInfo, status } = body;

        if (!id) {
            return NextResponse.json(
                { error: 'Interview ID is required' },
                { status: 400 }
            );
        }

        // Build update object with only provided fields
        const updateData: any = {
            updated_at: new Date().toISOString(),
        };

        if (jobTitle !== undefined) updateData.job_title = jobTitle;
        if (jobDescription !== undefined) updateData.job_description = jobDescription;
        if (companyInfo !== undefined) updateData.company_info = companyInfo;
        if (status !== undefined) updateData.status = status;

        const { data, error } = await supabase
            .from('interviews')
            .update(updateData)
            .eq('id', id)
            .select()
            .single();

        if (error) {
            console.error('Database error:', error);
            throw new Error(`Database error: ${error.message}`);
        }

        return NextResponse.json({ 
            interview: data,
            message: 'Interview updated successfully'
        });
    } catch (error: any) {
        console.error('Error updating interview:', error);
        return NextResponse.json(
            { 
                error: error.message || 'Failed to update interview'
            },
            { status: 500 }
        );
    }
}

