-- =============================================================================
-- Migration 013: Progress Tracking Setup & Storage Policies
-- FitTrack Pro Database Schema
-- =============================================================================
-- Description: Provision the progress_photos bucket in Supabase storage and
--              configure RLS policies to allow authenticated uploads.
-- Run order: 13
-- =============================================================================

-- Ensure the progress_photos storage bucket is created
INSERT INTO storage.buckets (id, name, public)
VALUES ('progress_photos', 'progress_photos', true)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for storage objects in progress_photos bucket

CREATE POLICY "Allow authenticated users to upload progress photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'progress_photos' 
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Allow users to view own or public progress photos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'progress_photos' 
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (
        SELECT 1 FROM public.progress_photos p
        WHERE p.storage_path = storage.objects.name AND p.is_public = true
      )
    )
  );

CREATE POLICY "Allow users to delete own progress photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'progress_photos' 
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
