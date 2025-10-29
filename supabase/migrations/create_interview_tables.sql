/*
  # Create AI Interview Agent Schema

  1. New Tables
    - `interviews`
      - `id` (uuid, primary key)
      - `job_title` (text)
      - `job_description` (text)
      - `company_info` (text)
      - `interview_link` (text, unique)
      - `status` (text) - 'active', 'completed', 'archived'
      - `max_questions` (integer, default 25)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)
    
    - `interview_sessions`
      - `id` (uuid, primary key)
      - `interview_id` (uuid, foreign key)
      - `candidate_name` (text)
      - `started_at` (timestamp)
      - `completed_at` (timestamp)
      - `status` (text) - 'in_progress', 'completed', 'terminated'
      - `evaluation` (text) - 'good_fit', 'not_fit', 'incomplete'
      - `total_questions_asked` (integer)
      - `created_at` (timestamp)
    
    - `interview_conversations`
      - `id` (uuid, primary key)
      - `session_id` (uuid, foreign key)
      - `question_number` (integer)
      - `question` (text)
      - `answer` (text)
      - `ai_evaluation` (text)
      - `created_at` (timestamp)

  2. Security
    - Enable RLS on all tables
    - Add policies for public access to interview links
    - Add policies for creating interviews
*/

-- Create interviews table
CREATE TABLE IF NOT EXISTS interviews (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  job_title TEXT NOT NULL,
  job_description TEXT NOT NULL,
  company_info TEXT NOT NULL,
  interview_link TEXT UNIQUE NOT NULL,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  max_questions INTEGER DEFAULT 25,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create interview_sessions table
CREATE TABLE IF NOT EXISTS interview_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  interview_id UUID NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
  candidate_name TEXT DEFAULT '',
  started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  completed_at TIMESTAMP WITH TIME ZONE,
  status TEXT DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'terminated')),
  evaluation TEXT CHECK (evaluation IN ('good_fit', 'not_fit', 'incomplete')),
  total_questions_asked INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create interview_conversations table
CREATE TABLE IF NOT EXISTS interview_conversations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES interview_sessions(id) ON DELETE CASCADE,
  question_number INTEGER NOT NULL,
  question TEXT NOT NULL,
  answer TEXT DEFAULT '',
  ai_evaluation TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE interview_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE interview_conversations ENABLE ROW LEVEL SECURITY;

-- Policies for interviews (public can read active interviews by link)
CREATE POLICY "Anyone can read active interviews by link"
  ON interviews FOR SELECT
  USING (status = 'active');

CREATE POLICY "Anyone can create interviews"
  ON interviews FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can update interviews"
  ON interviews FOR UPDATE
  USING (true);

-- Policies for interview_sessions (public access for candidates)
CREATE POLICY "Anyone can read interview sessions"
  ON interview_sessions FOR SELECT
  USING (true);

CREATE POLICY "Anyone can create interview sessions"
  ON interview_sessions FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can update interview sessions"
  ON interview_sessions FOR UPDATE
  USING (true);

-- Policies for interview_conversations (public access)
CREATE POLICY "Anyone can read conversations"
  ON interview_conversations FOR SELECT
  USING (true);

CREATE POLICY "Anyone can create conversations"
  ON interview_conversations FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can update conversations"
  ON interview_conversations FOR UPDATE
  USING (true);