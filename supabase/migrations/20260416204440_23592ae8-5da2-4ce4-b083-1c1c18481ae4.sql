
DROP POLICY IF EXISTS "Public reads brand logos" ON storage.objects;
CREATE POLICY "Users list own brand logos" ON storage.objects FOR SELECT
  USING (bucket_id = 'brand-logos' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Admin lists all brand logos" ON storage.objects FOR SELECT
  USING (bucket_id = 'brand-logos' AND public.has_role(auth.uid(), 'admin'));
