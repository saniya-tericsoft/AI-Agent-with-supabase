/*
  # Fix evaluation column to store JSON analysis

  1. Changes
    - Change evaluation column from TEXT with CHECK constraint to JSONB
    - This allows storing detailed analysis from analyze-interview endpoint
    - Preserves backward compatibility
*/

-- Alter evaluation column to JSONB to store detailed analysis
DO $$
BEGIN
  -- First, drop the existing CHECK constraint if it exists
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'interview_sessions_evaluation_check'
  ) THEN
    ALTER TABLE interview_sessions DROP CONSTRAINT interview_sessions_evaluation_check;
  END IF;

  -- Change column type to JSONB
  ALTER TABLE interview_sessions 
    ALTER COLUMN evaluation TYPE JSONB 
    USING CASE 
      WHEN evaluation IS NULL THEN NULL
      WHEN evaluation::text IN ('good_fit', 'not_fit', 'incomplete') 
        THEN jsonb_build_object('status', evaluation::text)
      ELSE evaluation::jsonb
    END;

  -- Remove NOT NULL constraint if it exists (make it nullable for flexibility)
  ALTER TABLE interview_sessions 
    ALTER COLUMN evaluation DROP NOT NULL;
END $$;

