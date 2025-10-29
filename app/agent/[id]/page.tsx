'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Users, TrendingUp, Calendar, Briefcase, CheckCircle } from 'lucide-react';

interface Interview {
    id: string;
    job_title: string;
    job_description: string;
    company_info: string;
    interview_link: string;
    status: string;
    created_at: string;
}

interface Session {
    id: string;
    candidate_name: string;
    started_at: string;
    completed_at: string | null;
    status: string;
    total_questions_asked: number;
    rating: number | null;
    evaluation: any;
    created_at: string;
}

export default function AgentDetailPage() {
    const params = useParams();
    const router = useRouter();
    const interviewId = params.id as string;
    
    const [interview, setInterview] = useState<Interview | null>(null);
    const [sessions, setSessions] = useState<Session[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchInterviewDetails();
    }, [interviewId]);

    const fetchInterviewDetails = async () => {
        try {
            setLoading(true);
            
            // Fetch interview details
            const interviewResponse = await fetch(`/api/get-interview-by-id?id=${interviewId}`);
            if (!interviewResponse.ok) {
                throw new Error('Interview not found');
            }
            const interviewData = await interviewResponse.json();
            setInterview(interviewData.interview);

            // Fetch sessions
            const sessionsResponse = await fetch(`/api/get-interview-sessions?interviewId=${interviewId}`);
            if (!sessionsResponse.ok) {
                throw new Error('Failed to fetch sessions');
            }
            const sessionsData = await sessionsResponse.json();
            setSessions(sessionsData.sessions || []);
            
            setError(null);
        } catch (err: any) {
            console.error('Error fetching interview details:', err);
            setError(err.message || 'Failed to load interview details');
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const getRatingColor = (rating: number | null) => {
        if (rating === null) return 'text-gray-500';
        if (rating >= 8) return 'text-green-600 font-semibold';
        if (rating >= 6) return 'text-blue-600 font-semibold';
        if (rating >= 4) return 'text-yellow-600 font-semibold';
        return 'text-red-600 font-semibold';
    };

    const getRatingBadgeColor = (rating: number | null) => {
        if (rating === null) return 'bg-gray-100 text-gray-600';
        if (rating >= 8) return 'bg-green-100 text-green-800';
        if (rating >= 6) return 'bg-blue-100 text-blue-800';
        if (rating >= 4) return 'bg-yellow-100 text-yellow-800';
        return 'bg-red-100 text-red-800';
    };

    const averageRating = sessions.length > 0
        ? sessions
            .filter(s => s.rating !== null)
            .reduce((sum, s) => sum + (s.rating || 0), 0) / sessions.filter(s => s.rating !== null).length
        : 0;

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
                <div className="max-w-6xl mx-auto py-12">
                    <div className="text-center">
                        <p className="text-gray-600 dark:text-gray-400">Loading interview details...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (error || !interview) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
                <div className="max-w-6xl mx-auto py-12">
                    <Card>
                        <CardContent className="py-12 text-center">
                            <p className="text-red-600 mb-4">{error || 'Interview not found'}</p>
                            <Button onClick={() => router.push('/')} variant="outline">
                                <ArrowLeft className="w-4 h-4 mr-2" />
                                Back to Dashboard
                            </Button>
                        </CardContent>
                    </Card>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
            <div className="max-w-6xl mx-auto py-8">
                {/* Header */}
                <div className="mb-6">
                    <Button
                        onClick={() => router.push('/')}
                        variant="outline"
                        className="mb-4"
                    >
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Dashboard
                    </Button>
                    
                    <Card>
                        <CardHeader>
                            <div className="flex items-start justify-between">
                                <div>
                                    <CardTitle className="text-2xl mb-2">{interview.job_title}</CardTitle>
                                    <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
                                        <div className="flex items-center gap-2">
                                            <Calendar className="w-4 h-4" />
                                            <span>Created: {formatDate(interview.created_at)}</span>
                                        </div>
                                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                            interview.status === 'active'
                                                ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                                                : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
                                        }`}>
                                            {interview.status}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-2">
                                <p className="text-sm text-gray-600 dark:text-gray-400">
                                    <strong>Description:</strong> {interview.job_description.substring(0, 200)}...
                                </p>
                                {interview.company_info && (
                                    <p className="text-sm text-gray-600 dark:text-gray-400">
                                        <strong>Company:</strong> {interview.company_info.substring(0, 200)}...
                                    </p>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Statistics Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <Card>
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Candidates</p>
                                    <p className="text-3xl font-bold mt-2">{sessions.length}</p>
                                </div>
                                <Users className="w-8 h-8 text-indigo-600" />
                            </div>
                        </CardContent>
                    </Card>
                    
                    <Card>
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Average Rating</p>
                                    <p className={`text-3xl font-bold mt-2 ${getRatingColor(averageRating)}`}>
                                        {sessions.filter(s => s.rating !== null).length > 0
                                            ? averageRating.toFixed(1)
                                            : 'N/A'}
                                    </p>
                                </div>
                                <TrendingUp className="w-8 h-8 text-green-600" />
                            </div>
                        </CardContent>
                    </Card>
                    
                    <Card>
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Completed</p>
                                    <p className="text-3xl font-bold mt-2">
                                        {sessions.filter(s => s.status === 'completed').length}
                                    </p>
                                </div>
                                <CheckCircle className="w-8 h-8 text-blue-600" />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Candidates Table */}
                <Card>
                    <CardHeader>
                        <CardTitle>Candidates ({sessions.length})</CardTitle>
                        <CardDescription>
                            List of all candidates who took this interview with their ratings
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {sessions.length === 0 ? (
                            <div className="text-center py-8 text-gray-500">
                                <Users className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                                <p>No candidates have taken this interview yet.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b">
                                            <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">Candidate Name</th>
                                            <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">Started</th>
                                            <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">Completed</th>
                                            <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">Questions</th>
                                            <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">Status</th>
                                            <th className="text-left py-3 px-4 font-semibold text-gray-700 dark:text-gray-300">Rating</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {sessions.map((session) => (
                                            <tr key={session.id} className="border-b hover:bg-gray-50 dark:hover:bg-gray-800">
                                                <td className="py-3 px-4">
                                                    {session.candidate_name || 'Anonymous'}
                                                </td>
                                                <td className="py-3 px-4 text-sm text-gray-600 dark:text-gray-400">
                                                    {formatDate(session.started_at)}
                                                </td>
                                                <td className="py-3 px-4 text-sm text-gray-600 dark:text-gray-400">
                                                    {session.completed_at ? formatDate(session.completed_at) : '-'}
                                                </td>
                                                <td className="py-3 px-4">
                                                    {session.total_questions_asked}
                                                </td>
                                                <td className="py-3 px-4">
                                                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                                        session.status === 'completed'
                                                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                                                            : session.status === 'in_progress'
                                                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                                                            : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
                                                    }`}>
                                                        {session.status}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4">
                                                    {session.rating !== null ? (
                                                        <span className={`px-3 py-1 rounded-full text-sm font-semibold ${getRatingBadgeColor(session.rating)}`}>
                                                            {session.rating.toFixed(1)}/10
                                                        </span>
                                                    ) : (
                                                        <span className="text-gray-400 text-sm">Pending</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

