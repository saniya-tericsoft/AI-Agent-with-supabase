'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Briefcase, Plus, Copy, CheckCircle, ExternalLink, Calendar, FileText, Building, Edit, Trash2, Users } from 'lucide-react';

interface Interview {
    id: string;
    job_title: string;
    job_description: string;
    company_info: string;
    interview_link: string;
    status: string;
    created_at: string;
    max_questions?: number;
}

export default function Dashboard() {
    const [interviews, setInterviews] = useState<Interview[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [editingInterview, setEditingInterview] = useState<Interview | null>(null);
    const [formData, setFormData] = useState({
        jobTitle: '',
        jobDescription: '',
        companyInfo: '',
    });
    const [formLoading, setFormLoading] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [copiedLink, setCopiedLink] = useState<string | null>(null);
    const [configError, setConfigError] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    // Fetch all interviews
    useEffect(() => {
        fetchInterviews();
    }, []);

    const fetchInterviews = async () => {
        try {
            const response = await fetch('/api/list-interviews');
            if (!response.ok) {
                throw new Error('Failed to fetch interviews');
            }
            const data = await response.json();
            setInterviews(data.interviews || []);
            setConfigError(false);
        } catch (error) {
            console.error('Error fetching interviews:', error);
            setConfigError(true);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateInterview = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!formData.jobTitle.trim() || !formData.jobDescription.trim()) {
            setFormError('Please fill in all required fields');
            return;
        }
        
        setFormLoading(true);
        setFormError(null);

        try {
            const response = await fetch('/api/create-interview', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to create interview');
            }

            const data = await response.json();
            if (data.interviewLink) {
                // Reset form
                setFormData({ jobTitle: '', jobDescription: '', companyInfo: '' });
                setShowCreateForm(false);
                // Refresh the interviews list
                await fetchInterviews();
                setConfigError(false);
            }
        } catch (error: any) {
            console.error('Error creating interview:', error);
            if (error.message && error.message.includes('not configured')) {
                setFormError('⚠️ Database Setup Required! Please configure your .env.local file with Supabase credentials.');
                setConfigError(true);
            } else {
                setFormError(error.message || 'Failed to create interview. Please check your configuration.');
            }
        } finally {
            setFormLoading(false);
        }
    };

    const handleEditInterview = (interview: Interview) => {
        setEditingInterview(interview);
        setFormData({
            jobTitle: interview.job_title,
            jobDescription: interview.job_description,
            companyInfo: interview.company_info || '',
        });
        setShowCreateForm(false);
        setFormError(null);
    };

    const handleUpdateInterview = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!editingInterview) return;
        
        if (!formData.jobTitle.trim() || !formData.jobDescription.trim()) {
            setFormError('Please fill in all required fields');
            return;
        }
        
        setFormLoading(true);
        setFormError(null);

        try {
            const response = await fetch('/api/update-interview', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: editingInterview.id,
                    jobTitle: formData.jobTitle,
                    jobDescription: formData.jobDescription,
                    companyInfo: formData.companyInfo,
                }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to update interview');
            }

            // Reset form and state
            setFormData({ jobTitle: '', jobDescription: '', companyInfo: '' });
            setEditingInterview(null);
            // Refresh the interviews list
            await fetchInterviews();
        } catch (error: any) {
            console.error('Error updating interview:', error);
            setFormError(error.message || 'Failed to update interview. Please check your configuration.');
        } finally {
            setFormLoading(false);
        }
    };

    const handleDeleteInterview = async (id: string) => {
        if (!confirm('Are you sure you want to delete this interview agent? This action cannot be undone and will delete all associated sessions and conversations.')) {
            return;
        }

        setDeletingId(id);
        try {
            const response = await fetch(`/api/delete-interview?id=${id}`, {
                method: 'DELETE',
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to delete interview');
            }

            // Remove from local state immediately for instant UI update
            setInterviews(prev => prev.filter(interview => interview.id !== id));
            
            // Also refresh from server to ensure consistency
            await fetchInterviews();
        } catch (error: any) {
            console.error('Error deleting interview:', error);
            alert(error.message || 'Failed to delete interview. Please try again.');
            // Refresh list in case of error to sync state
            await fetchInterviews();
        } finally {
            setDeletingId(null);
        }
    };

    const cancelForm = () => {
        setFormData({ jobTitle: '', jobDescription: '', companyInfo: '' });
        setShowCreateForm(false);
        setEditingInterview(null);
        setFormError(null);
    };

    const copyToClipboard = (link: string) => {
        const fullLink = `${window.location.origin}/interview/${link}`;
        navigator.clipboard.writeText(fullLink);
        setCopiedLink(link);
        setTimeout(() => setCopiedLink(null), 2000);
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

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
            <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
                {/* Header */}
                <div className="mb-8">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                            <div className="inline-flex items-center justify-center w-12 h-12 bg-indigo-600 rounded-full">
                                <Briefcase className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                                    Interview Agents
                                </h1>
                                <p className="text-gray-600 dark:text-gray-300 mt-1">
                                    Manage your AI-powered interview sessions
                                </p>
                            </div>
                        </div>
                        <Button
                            onClick={() => setShowCreateForm(!showCreateForm)}
                            className="gap-2"
                        >
                            <Plus className="w-4 h-4" />
                            Create New Agent
                        </Button>
                    </div>

                    {configError && (
                        <div className="mb-6 p-4 bg-yellow-50 border-2 border-yellow-400 rounded-lg">
                            <div className="flex items-start gap-3">
                                <span className="text-2xl">⚠️</span>
                                <div>
                                    <h3 className="font-bold text-yellow-900 mb-1">Configuration Required</h3>
                                    <p className="text-sm text-yellow-800">
                                        Your database is not configured yet. Please update your <code className="bg-yellow-100 px-1 rounded">.env.local</code> file with:
                                    </p>
                                    <ul className="text-sm text-yellow-800 mt-2 ml-4 list-disc">
                                        <li>NEXT_PUBLIC_SUPABASE_URL (from your Supabase dashboard)</li>
                                        <li>NEXT_PUBLIC_SUPABASE_ANON_KEY (from your Supabase dashboard)</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Create/Edit Interview Form */}
                {(showCreateForm || editingInterview) && (
                    <Card className="mb-8">
                        <CardHeader>
                            <CardTitle>{editingInterview ? 'Edit Interview Agent' : 'Create New Interview Agent'}</CardTitle>
                            <CardDescription>
                                {editingInterview 
                                    ? 'Update the job details for this interview agent'
                                    : 'Fill in the job details to generate an AI-powered interview link'}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={editingInterview ? handleUpdateInterview : handleCreateInterview} className="space-y-6">
                                <div className="space-y-2">
                                    <Label htmlFor="jobTitle">Job Title</Label>
                                    <Input
                                        id="jobTitle"
                                        placeholder="e.g., Python Developer"
                                        value={formData.jobTitle}
                                        onChange={(e) =>
                                            setFormData({ ...formData, jobTitle: e.target.value })
                                        }
                                        required
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="jobDescription">Job Description</Label>
                                    <Textarea
                                        id="jobDescription"
                                        placeholder="Describe the role, responsibilities, and requirements..."
                                        value={formData.jobDescription}
                                        onChange={(e) =>
                                            setFormData({ ...formData, jobDescription: e.target.value })
                                        }
                                        rows={6}
                                        required
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="companyInfo">About the Company (Optional)</Label>
                                    <Textarea
                                        id="companyInfo"
                                        placeholder="Tell us about your company, culture, and values..."
                                        value={formData.companyInfo}
                                        onChange={(e) =>
                                            setFormData({ ...formData, companyInfo: e.target.value })
                                        }
                                        rows={4}
                                    />
                                </div>

                                {formError && (
                                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                                        <p className="text-sm text-red-800">{formError}</p>
                                    </div>
                                )}

                                <div className="flex gap-3">
                                    <Button type="submit" disabled={formLoading} className="flex-1">
                                        {formLoading 
                                            ? (editingInterview ? 'Updating...' : 'Creating...') 
                                            : (editingInterview ? 'Update Interview Agent' : 'Create Interview Agent')}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={cancelForm}
                                    >
                                        Cancel
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                )}

                {/* Interviews List */}
                {loading ? (
                    <div className="text-center py-12">
                        <p className="text-gray-600 dark:text-gray-400">Loading interview agents...</p>
                    </div>
                ) : interviews.length === 0 ? (
                    <Card>
                        <CardContent className="py-12 text-center">
                            <Briefcase className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                                No Interview Agents Yet
                            </h3>
                            <p className="text-gray-600 dark:text-gray-400 mb-4">
                                Create your first interview agent to get started
                            </p>
                            <Button onClick={() => setShowCreateForm(true)} className="gap-2">
                                <Plus className="w-4 h-4" />
                                Create Your First Agent
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {interviews.map((interview) => (
                            <Card key={interview.id} className="hover:shadow-lg transition-shadow">
                                <CardHeader>
                                    <div className="flex items-start justify-between">
                                        <div className="flex-1">
                                            <CardTitle className="text-lg mb-1">{interview.job_title}</CardTitle>
                                            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                                                <Calendar className="w-4 h-4" />
                                                <span>{formatDate(interview.created_at)}</span>
                                            </div>
                                        </div>
                                        <div className="flex flex-col items-end gap-2">
                                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                                interview.status === 'active'
                                                    ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                                                    : interview.status === 'archived'
                                                    ? 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
                                                    : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                                            }`}>
                                                {interview.status}
                                            </span>
                                            <div className="flex gap-1">
                                                <Button
                                                    onClick={() => handleEditInterview(interview)}
                                                    variant="outline"
                                                    size="icon"
                                                    className="h-7 w-7"
                                                    title="Edit"
                                                >
                                                    <Edit className="w-3.5 h-3.5" />
                                                </Button>
                                                <Button
                                                    onClick={() => handleDeleteInterview(interview.id)}
                                                    variant="outline"
                                                    size="icon"
                                                    className="h-7 w-7 text-red-600 hover:text-red-700 hover:bg-red-50"
                                                    title="Delete"
                                                    disabled={deletingId === interview.id}
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-4">
                                        {interview.company_info && (
                                            <div className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-400">
                                                <Building className="w-4 h-4 mt-0.5 flex-shrink-0" />
                                                <p className="line-clamp-2">{interview.company_info.substring(0, 100)}...</p>
                                            </div>
                                        )}
                                        <div className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-400">
                                            <FileText className="w-4 h-4 mt-0.5 flex-shrink-0" />
                                            <p className="line-clamp-3">{interview.job_description.substring(0, 150)}...</p>
                                        </div>
                                        
                                        <div className="pt-2 border-t">
                                            <div className="flex items-center gap-2 mb-3">
                                                <Input
                                                    value={`${typeof window !== 'undefined' ? window.location.origin : ''}/interview/${interview.interview_link}`}
                                                    readOnly
                                                    className="text-xs font-mono flex-1"
                                                />
                                                <Button
                                                    onClick={() => copyToClipboard(interview.interview_link)}
                                                    variant="outline"
                                                    size="icon"
                                                    className="flex-shrink-0"
                                                >
                                                    {copiedLink === interview.interview_link ? (
                                                        <CheckCircle className="w-4 h-4 text-green-600" />
                                                    ) : (
                                                        <Copy className="w-4 h-4" />
                                                    )}
                                                </Button>
                                                <Button
                                                    onClick={() => window.open(`/interview/${interview.interview_link}`, '_blank')}
                                                    variant="outline"
                                                    size="icon"
                                                    className="flex-shrink-0"
                                                    title="Open Interview Link"
                                                >
                                                    <ExternalLink className="w-4 h-4" />
                                                </Button>
                                                <Button
                                                    onClick={() => window.open(`/agent/${interview.id}`, '_blank')}
                                                    variant="outline"
                                                    size="icon"
                                                    className="flex-shrink-0"
                                                    title="View Details & Candidates"
                                                >
                                                    <Users className="w-4 h-4" />
                                                </Button>
                                            </div>
                                            {copiedLink === interview.interview_link && (
                                                <p className="text-xs text-green-600 mt-1">Link copied!</p>
                                            )}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
