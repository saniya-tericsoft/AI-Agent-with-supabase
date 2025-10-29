-- Fix missing columns in interviews table
-- Run this in your Supabase SQL Editor

-- Add company_info column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'interviews' AND column_name = 'company_info'
  ) THEN
    ALTER TABLE interviews ADD COLUMN company_info TEXT DEFAULT '' NOT NULL;
    -- Update existing rows if any
    UPDATE interviews SET company_info = '' WHERE company_info IS NULL;
  END IF;
END $$;

-- Add questions column if it doesn't exist (from add_questions_column.sql migration)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'interviews' AND column_name = 'questions'
  ) THEN
    ALTER TABLE interviews ADD COLUMN questions JSONB DEFAULT '[]'::jsonb;
  END IF;
END $$;

-- Verify the columns were added
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'interviews'
ORDER BY ordinal_position;

