/*
  # Add questions column to interviews table

  1. Changes
    - Add questions column to store AI-generated questions as JSON array
    - This allows the system to reuse generated questions for consistency
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'interviews' AND column_name = 'questions'
  ) THEN
    ALTER TABLE interviews ADD COLUMN questions JSONB DEFAULT '[]'::jsonb;
  END IF;
END $$;