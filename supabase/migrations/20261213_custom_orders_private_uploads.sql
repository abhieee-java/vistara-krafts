-- Custom Orders v1: Private Customer Upload Storage Bucket & RLS Policies
-- Reuses existing custom_studio_pieces.spec_fields and orders.items JSONB.
-- Target Environment: Staging / Production Supabase (niamxrskqhjvzwxomxrx)

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'custom-order-uploads',
  'custom-order-uploads',
  false,
  5242880,
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Restrict customer upload reads to the owning authenticated user (or service_role via backend)
DROP POLICY IF EXISTS "custom_order_uploads_owner_select" ON storage.objects;
CREATE POLICY "custom_order_uploads_owner_select"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'custom-order-uploads'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Restrict customer upload writes to their own folder (<user_id>/<filename>)
DROP POLICY IF EXISTS "custom_order_uploads_owner_insert" ON storage.objects;
CREATE POLICY "custom_order_uploads_owner_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'custom-order-uploads'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow owners to remove/replace their own uncommitted uploads
DROP POLICY IF EXISTS "custom_order_uploads_owner_delete" ON storage.objects;
CREATE POLICY "custom_order_uploads_owner_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'custom-order-uploads'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
