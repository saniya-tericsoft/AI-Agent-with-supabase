'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Mic, Loader2, CheckCircle, XCircle, MessageCircle, Video, VideoOff, Square } from 'lucide-react';

export default function InterviewPage() {
    const params = useParams();
    const [interview, setInterview] = useState<any>(null);
    const [sessionId, setSessionId] = useState<string>('');
    const [candidateName, setCandidateName] = useState('');
    const [isNameSubmitted, setIsNameSubmitted] = useState(false);
    const [isInterviewStarted, setIsInterviewStarted] = useState(false);
    const [showIntroduction, setShowIntroduction] = useState(false);
    const [introductionPlayed, setIntroductionPlayed] = useState(false);
    const [currentQuestion, setCurrentQuestion] = useState('');
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [conversationHistory, setConversationHistory] = useState<
        Array<{ question: string; answer: string }>
    >([]);
    const [questionNumber, setQuestionNumber] = useState(0);
    const [isCompleted, setIsCompleted] = useState(false);
    const [evaluation, setEvaluation] = useState<string>('');
    const [allQuestions, setAllQuestions] = useState<string[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [aiResponse, setAiResponse] = useState<string>('');
    const [isVideoEnabled, setIsVideoEnabled] = useState(false);
    const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const [showAnalysis, setShowAnalysis] = useState(false);
    const [interviewAnalysis, setInterviewAnalysis] = useState<any>(null);

    useEffect(() => {
        fetchInterview();
        
        // Cleanup video stream on unmount
        return () => {
            if (videoStream) {
                videoStream.getTracks().forEach(track => track.stop());
            }
        };
    }, [videoStream]);

    // Update video element when stream changes or interview starts
    useEffect(() => {
        if (videoRef.current && videoStream) {
            videoRef.current.srcObject = videoStream;
            // Force play
            videoRef.current.play().catch(err => {
                console.error('Error playing video:', err);
            });
        } else if (videoRef.current && !videoStream) {
            videoRef.current.srcObject = null;
        }
    }, [videoStream, isInterviewStarted]);

    const fetchInterview = async () => {
        try {
            const response = await fetch(`/api/get-interview?link=${params.id}`);
            
            if (!response.ok) {
                throw new Error('Interview not found');
            }
            
            const data = await response.json();
            console.log('📋 Interview data:', {
                id: data.id,
                jobTitle: data.job_title,
                questionsCount: data.questions?.length || 0,
                questions: data.questions
            });
            setInterview(data);
            const questions = data.questions || [];
            setAllQuestions(questions);
            console.log('✅ Set allQuestions:', questions.length, 'questions');
        } catch (error) {
            console.error('Error fetching interview:', error);
            alert('Interview not found or has expired.');
        }
    };

    const submitName = () => {
        if (!candidateName.trim()) {
            alert('Please enter your name');
            return;
        }
        setIsNameSubmitted(true);
    };

    const beginInterview = async () => {
        try {
            const response = await fetch('/api/start-session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    interviewId: interview.id,
                    candidateName,
                }),
            });

            const data = await response.json();
            setSessionId(data.sessionId);
            setIsInterviewStarted(true);
            setShowIntroduction(true);
            
            // Ensure video stream is maintained if enabled
            if (isVideoEnabled && videoStream) {
                // Reconnect video stream
                setTimeout(() => {
                    if (videoRef.current && videoStream) {
                        videoRef.current.srcObject = videoStream;
                        videoRef.current.play().catch(err => console.error('Video play error:', err));
                    }
                }, 100);
            }
            
            // Play introduction first
            const introduction = `Hey ${candidateName}! I'm your AI recruiter. Welcome to your interview for the ${interview.job_title} position. I'm here to have a conversation with you about your experience and how you might fit this role. Don't worry, this is a friendly chat. When I ask you a question, just click the microphone button and speak your answer. We're ready to start whenever you are.`;
            
            // Speak introduction - user interaction allows autoplay
            setTimeout(() => {
                console.log('🔊 Speaking introduction...');
                speakQuestion(introduction, () => {
                    // This callback runs when introduction finishes speaking
                    console.log('✅ Introduction finished, starting first question...');
                    setTimeout(() => {
                        startFirstQuestion();
                    }, 500);
                });
            }, 500);
        } catch (error) {
            console.error('Error starting session:', error);
            alert('Failed to start interview. Please try again.');
        }
    };

    const startFirstQuestion = () => {
        // Use first question from the generated questions
        const questions = allQuestions.length > 0 ? allQuestions : (interview.questions || []);
        console.log('🎯 Starting questions:', {
            allQuestionsLength: allQuestions.length,
            interviewQuestionsLength: interview.questions?.length || 0,
            totalQuestions: questions.length,
            firstQuestion: questions[0]
        });
        
        let firstQuestion;
        if (questions.length > 0) {
            // First question without repeating name
            firstQuestion = questions[0];
        } else {
            firstQuestion = `Tell me about your background and what interests you about this ${interview.job_title} role?`;
        }
        
        console.log('🎤 First question:', firstQuestion);
        setCurrentQuestion(firstQuestion);
        setQuestionNumber(1);
        setShowIntroduction(false);
        setIntroductionPlayed(true);
        
        // Speak the first question
        setTimeout(() => {
            console.log('🔊 Speaking first question...');
            speakQuestion(firstQuestion);
        }, 500);
    };

    const startListening = () => {
        if (isProcessing) return;
        
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            alert('Speech recognition is not supported in your browser');
            return;
        }

        const SpeechRecognition =
            (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        const recognition = new SpeechRecognition();

        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
            setIsListening(true);
            setAiResponse('');
        };

        recognition.onresult = async (event: any) => {
            const answer = event.results[0][0].transcript;
            setTranscript(answer);
            setIsListening(false);
            await submitAnswer(answer);
        };

        recognition.onerror = () => {
            setIsListening(false);
        };

        recognition.onend = () => {
            setIsListening(false);
        };

        recognition.start();
    };

    const submitAnswer = async (answer: string) => {
        setIsProcessing(true);
        try {
            const response = await fetch('/api/submit-answer', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId,
                    questionNumber,
                    question: currentQuestion,
                    answer,
                    conversationHistory,
                    jobTitle: interview.job_title,
                    allQuestions,
                    interviewId: interview.id,
                }),
            });

            if (!response.ok) {
                throw new Error('Failed to submit answer');
            }

            const data = await response.json();

            if (data.candidateAskedQuestion && data.aiResponse) {
                setAiResponse(data.aiResponse);
                speakQuestion(data.aiResponse);
                setTranscript('');
                setIsProcessing(false);
                return;
            }

            setConversationHistory([...conversationHistory, { question: currentQuestion, answer }]);

            console.log('📊 Submit answer response:', {
                shouldContinue: data.shouldContinue,
                hasNextQuestion: !!data.nextQuestion,
                questionNumber,
                maxQuestions: 10,
                allQuestionsLength: allQuestions.length,
                nextQuestionText: data.nextQuestion
            });

            if (!data.shouldContinue || questionNumber >= 10) {
                // Auto-complete if reached max questions or AI says stop
                console.log('🏁 Ending interview - shouldContinue:', data.shouldContinue, 'questionNumber:', questionNumber);
                if (!showAnalysis) {
                    await endInterview();
                }
            } else if (data.nextQuestion) {
                console.log('➡️ Moving to next question:', data.nextQuestion);
                setCurrentQuestion(data.nextQuestion);
                setQuestionNumber(questionNumber + 1);
                setTranscript('');
                // Small delay before speaking to allow UI to update
                setTimeout(() => {
                    speakQuestion(data.nextQuestion);
                }, 300);
            } else {
                // No next question but should continue - this shouldn't happen
                console.error('❌ No next question returned but shouldContinue is true');
                alert('Error: No next question available. Please refresh the page.');
            }
        } catch (error) {
            console.error('Error submitting answer:', error);
            alert('Failed to submit answer. Please try again.');
        } finally {
            setIsProcessing(false);
        }
    };

    const speakQuestion = (text: string, onEnd?: () => void) => {
        if (!text || !text.trim()) {
            console.warn('⚠️ Empty text provided for speech');
            return;
        }
        
        if ('speechSynthesis' in window) {
            try {
                window.speechSynthesis.cancel();
                const utterance = new SpeechSynthesisUtterance(text);
                utterance.rate = 0.9;
                utterance.pitch = 1;
                utterance.volume = 1;
                utterance.lang = 'en-US';
                
                utterance.onerror = (event) => {
                    console.error('Speech synthesis error:', event);
                    if (onEnd) onEnd();
                };
                
                utterance.onstart = () => {
                    console.log('🎤 Speaking:', text.substring(0, 50) + '...');
                };
                
                utterance.onend = () => {
                    console.log('✅ Finished speaking');
                    if (onEnd) {
                        onEnd();
                    }
                };
                
                window.speechSynthesis.speak(utterance);
            } catch (error) {
                console.error('Error with speech synthesis:', error);
                if (onEnd) onEnd();
            }
        } else {
            console.warn('⚠️ Speech synthesis not supported in this browser');
            if (onEnd) onEnd();
        }
    };

    const toggleVideo = async () => {
        if (isVideoEnabled) {
            // Stop video
            if (videoStream) {
                videoStream.getTracks().forEach(track => track.stop());
                setVideoStream(null);
            }
            setIsVideoEnabled(false);
            // Clear video element
            if (videoRef.current) {
                videoRef.current.srcObject = null;
            }
        } else {
            // Start video
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ 
                    video: true, 
                    audio: false 
                });
                setVideoStream(stream);
                setIsVideoEnabled(true);
                // Ensure video element gets the stream
                setTimeout(() => {
                    if (videoRef.current && stream) {
                        videoRef.current.srcObject = stream;
                        videoRef.current.play().catch(err => 
                            console.error('Video play error after toggle:', err)
                        );
                    }
                }, 100);
            } catch (error) {
                console.error('Error accessing camera:', error);
                alert('Unable to access camera. Please check permissions.');
            }
        }
    };

    const endInterview = async () => {
        if (!confirm('Are you sure you want to end the interview? This will analyze all your responses.')) {
            return;
        }

        setIsProcessing(true);
        try {
            const response = await fetch('/api/analyze-interview', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId,
                    interviewId: interview.id,
                    jobTitle: interview.job_title,
                    jobDescription: interview.job_description,
                    conversationHistory,
                }),
            });

            if (!response.ok) {
                throw new Error('Failed to analyze interview');
            }

            const analysis = await response.json();
            setInterviewAnalysis(analysis);
            setIsCompleted(true);
            setEvaluation('completed');
            setShowAnalysis(true);

            // Stop video if enabled
            if (videoStream) {
                videoStream.getTracks().forEach(track => track.stop());
                setVideoStream(null);
                setIsVideoEnabled(false);
            }

            // Complete the session (analysis already stored by analyze-interview endpoint)
            await fetch('/api/complete-session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId,
                    evaluation: analysis, // Pass full analysis object
                    totalQuestions: questionNumber,
                }),
            });
        } catch (error) {
            console.error('Error ending interview:', error);
            alert('Failed to analyze interview. Please try again.');
        } finally {
            setIsProcessing(false);
        }
    };

    if (!interview) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin" />
            </div>
        );
    }

    if (isCompleted && showAnalysis && interviewAnalysis) {
        const rating = interviewAnalysis.rating || 0;
        const reasons = interviewAnalysis.reasons || [];
        
        return (
            <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
                <Card className="max-w-3xl w-full">
                    <CardHeader className="text-center">
                        <div className="flex items-center justify-center mb-4">
                            <div className="relative w-24 h-24">
                                <svg className="w-24 h-24 transform -rotate-90">
                                    <circle
                                        cx="48"
                                        cy="48"
                                        r="44"
                                        stroke="currentColor"
                                        strokeWidth="8"
                                        fill="none"
                                        className="text-gray-200 dark:text-gray-700"
                                    />
                                    <circle
                                        cx="48"
                                        cy="48"
                                        r="44"
                                        stroke="currentColor"
                                        strokeWidth="8"
                                        fill="none"
                                        strokeDasharray={`${(rating / 10) * 276.46} 276.46`}
                                        className={`${
                                            rating >= 7 ? 'text-green-500' :
                                            rating >= 5 ? 'text-yellow-500' :
                                            'text-red-500'
                                        }`}
                                    />
                                </svg>
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <span className="text-3xl font-bold">{rating.toFixed(1)}</span>
                                </div>
                            </div>
                        </div>
                        <CardTitle className="text-3xl">Interview Analysis</CardTitle>
                        <p className="text-muted-foreground mt-2">
                            Rating: <span className="font-bold text-2xl">{rating.toFixed(1)}</span> / 10
                        </p>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="text-center">
                            <p className="text-lg">
                                Thank you for completing the interview, <strong>{candidateName}</strong>!
                            </p>
                            <p className="text-muted-foreground mt-2">
                                Total questions answered: {questionNumber} / {allQuestions.length}
                            </p>
                        </div>

                        <div className="mt-6 p-6 bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-900/20 dark:to-blue-900/20 rounded-lg border-2 border-indigo-200 dark:border-indigo-800">
                            <h3 className="text-xl font-semibold mb-4 text-indigo-900 dark:text-indigo-100">
                                Analysis & Feedback
                            </h3>
                            <div className="space-y-3 text-left">
                                {reasons.map((reason: string, index: number) => (
                                    <div key={index} className="flex items-start gap-2">
                                        <span className="text-indigo-600 dark:text-indigo-400 mt-1">•</span>
                                        <p className="text-gray-700 dark:text-gray-300">{reason}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="mt-6 p-4 bg-muted rounded-lg">
                            <p className="text-sm text-muted-foreground text-center">
                                This evaluation is based on your responses and how they align with the job requirements.
                            </p>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (!isNameSubmitted) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
                <Card className="max-w-md w-full">
                    <CardHeader>
                        <CardTitle>Welcome to the Interview</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div>
                            <p className="text-sm text-muted-foreground mb-4">
                                Position: <span className="font-semibold">{interview.job_title}</span>
                            </p>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium">What's your name?</label>
                            <Input
                                placeholder="Enter your full name"
                                value={candidateName}
                                onChange={(e) => setCandidateName(e.target.value)}
                                onKeyPress={(e) => e.key === 'Enter' && submitName()}
                            />
                        </div>
                        <Button onClick={submitName} className="w-full" disabled={!candidateName.trim()}>
                            Continue
                        </Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (!isInterviewStarted) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
                <Card className="max-w-2xl w-full">
                    <CardHeader>
                        <CardTitle>Setup Interview</CardTitle>
                        <p className="text-sm text-muted-foreground mt-2">
                            Welcome, <strong>{candidateName}</strong>! Please set up your camera before we begin.
                        </p>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {/* Video Preview */}
                        <div className="relative w-full bg-black rounded-lg overflow-hidden" style={{ aspectRatio: '16/9' }}>
                            {isVideoEnabled ? (
                                <video
                                    ref={videoRef}
                                    autoPlay
                                    playsInline
                                    muted
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <div className="flex items-center justify-center h-full text-gray-400">
                                    <VideoOff className="w-16 h-16" />
                                </div>
                            )}
                        </div>

                        {/* Camera Toggle */}
                        <div className="flex justify-center">
                            <Button
                                onClick={toggleVideo}
                                variant={isVideoEnabled ? "default" : "outline"}
                                size="lg"
                            >
                                {isVideoEnabled ? (
                                    <>
                                        <VideoOff className="w-4 h-4 mr-2" />
                                        Turn Off Camera
                                    </>
                                ) : (
                                    <>
                                        <Video className="w-4 h-4 mr-2" />
                                        Turn On Camera
                                    </>
                                )}
                            </Button>
                        </div>

                        {/* Start Interview Button */}
                        <Button
                            onClick={beginInterview}
                            className="w-full"
                            size="lg"
                            disabled={isProcessing}
                        >
                            {isProcessing ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Starting...
                                </>
                            ) : (
                                'Start Interview'
                            )}
                        </Button>

                        <p className="text-xs text-center text-muted-foreground">
                            Camera is optional. You can start the interview with or without it.
                        </p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (isInterviewStarted && showIntroduction) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
                <div className="max-w-4xl mx-auto py-12">
                    <Card>
                        <CardHeader className="text-center">
                            <CardTitle className="text-2xl">Welcome to Your Interview!</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            {/* Video Preview */}
                            <div className="relative w-full bg-black rounded-lg overflow-hidden" style={{ aspectRatio: '16/9' }}>
                                {isVideoEnabled && videoStream ? (
                                    <video
                                        ref={videoRef}
                                        autoPlay
                                        playsInline
                                        muted
                                        className="w-full h-full object-cover"
                                        onLoadedMetadata={() => {
                                            if (videoRef.current) {
                                                videoRef.current.play().catch(err => 
                                                    console.error('Video autoplay error:', err)
                                                );
                                            }
                                        }}
                                    />
                                ) : (
                                    <div className="flex items-center justify-center h-full text-gray-400">
                                        <VideoOff className="w-16 h-16" />
                                    </div>
                                )}
                            </div>

                            <div className="text-center space-y-4">
                                <div className="p-6 bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-900/20 dark:to-blue-900/20 rounded-lg border-2 border-indigo-200 dark:border-indigo-800">
                                    <p className="text-lg text-gray-700 dark:text-gray-200">
                                        <strong>Hey {candidateName}!</strong> I'm your AI recruiter. Welcome to your interview for the <strong>{interview.job_title}</strong> position.
                                    </p>
                                    <div className="mt-4 space-y-2 text-left text-gray-600 dark:text-gray-300">
                                        <p>• I'm here to have a conversation with you about your experience</p>
                                        <p>• Don't worry, this is a friendly chat</p>
                                        <p>• When I ask you a question, click the microphone button and speak your answer</p>
                                        <p>• We're ready to start whenever you are!</p>
                                    </div>
                                </div>
                                <div className="flex items-center justify-center gap-2 text-muted-foreground">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span className="text-sm">Please wait... Introduction is playing</span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
            <div className="max-w-4xl mx-auto py-12">
                <Card>
                    <CardHeader>
                        <div className="flex justify-between items-center">
                            <CardTitle>Interview in Progress</CardTitle>
                            <span className="text-sm text-muted-foreground">
                                Question {questionNumber} / {Math.min(10, allQuestions.length)}
                            </span>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {/* Video Preview */}
                        <div className="relative w-full bg-black rounded-lg overflow-hidden" style={{ aspectRatio: '16/9' }}>
                            {isVideoEnabled && videoStream ? (
                                <video
                                    ref={videoRef}
                                    autoPlay
                                    playsInline
                                    muted
                                    className="w-full h-full object-cover"
                                    onLoadedMetadata={() => {
                                        if (videoRef.current) {
                                            videoRef.current.play().catch(err => 
                                                console.error('Video autoplay error:', err)
                                            );
                                        }
                                    }}
                                />
                            ) : (
                                <div className="flex items-center justify-center h-full text-gray-400">
                                    <VideoOff className="w-16 h-16" />
                                </div>
                            )}
                        </div>

                        {/* Controls */}
                        <div className="flex gap-3 justify-center">
                            <Button
                                onClick={toggleVideo}
                                variant={isVideoEnabled ? "default" : "outline"}
                                size="lg"
                            >
                                {isVideoEnabled ? (
                                    <>
                                        <VideoOff className="w-4 h-4 mr-2" />
                                        Turn Off Camera
                                    </>
                                ) : (
                                    <>
                                        <Video className="w-4 h-4 mr-2" />
                                        Turn On Camera
                                    </>
                                )}
                            </Button>
                            <Button
                                onClick={endInterview}
                                variant="destructive"
                                size="lg"
                                disabled={isProcessing || conversationHistory.length === 0}
                            >
                                {isProcessing ? (
                                    <>
                                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                        Analyzing...
                                    </>
                                ) : (
                                    <>
                                        <Square className="w-4 h-4 mr-2" />
                                        End Interview
                                    </>
                                )}
                            </Button>
                        </div>

                        <div className="p-6 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg">
                            <div className="flex items-start justify-between gap-4">
                                <p className="text-lg font-medium text-indigo-900 dark:text-indigo-100 flex-1">
                                    {currentQuestion || 'Preparing first question...'}
                                </p>
                                {currentQuestion && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => speakQuestion(currentQuestion)}
                                        title="Replay question"
                                    >
                                        🔊
                                    </Button>
                                )}
                            </div>
                        </div>

                        {aiResponse && (
                            <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border-2 border-blue-300">
                                <div className="flex items-start gap-2 mb-2">
                                    <MessageCircle className="w-5 h-5 text-blue-600 mt-1" />
                                    <div>
                                        <p className="text-sm font-semibold text-blue-900 dark:text-blue-100">
                                            AI Response:
                                        </p>
                                        <p className="text-blue-800 dark:text-blue-200 mt-1">
                                            {aiResponse}
                                        </p>
                                        <p className="text-xs text-blue-600 dark:text-blue-400 mt-2 italic">
                                            Now, let's continue with the interview question above.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="flex flex-col items-center gap-4">
                            <Button
                                size="lg"
                                onClick={startListening}
                                disabled={isListening || isProcessing}
                                className="w-full max-w-xs h-16"
                            >
                                {isListening ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin mr-2" />
                                        Listening...
                                    </>
                                ) : isProcessing ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin mr-2" />
                                        Processing...
                                    </>
                                ) : (
                                    <>
                                        <Mic className="w-5 h-5 mr-2" />
                                        Click to Answer
                                    </>
                                )}
                            </Button>

                            {transcript && !isProcessing && (
                                <div className="w-full p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                                    <p className="text-sm font-medium text-green-900 dark:text-green-100">
                                        Your response:
                                    </p>
                                    <p className="text-green-800 dark:text-green-200 mt-1">
                                        {transcript}
                                    </p>
                                </div>
                            )}
                        </div>

                        {conversationHistory.length > 0 && (
                            <div className="mt-8">
                                <h3 className="font-semibold mb-4">Conversation History</h3>
                                <div className="space-y-4 max-h-96 overflow-y-auto">
                                    {conversationHistory.map((item, index) => (
                                        <div key={index} className="border-l-2 border-indigo-500 pl-4">
                                            <p className="text-sm font-medium text-muted-foreground">
                                                Q{index + 1}: {item.question}
                                            </p>
                                            <p className="text-sm mt-1">A: {item.answer}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}