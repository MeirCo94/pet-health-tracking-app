-- Optional dog photos, kept in a private storage bucket.
--
-- Each photo lives at <owner id>/<dog id> (no file extension), so replacing a photo overwrites the
-- same file and nothing is left behind. The bucket is private: the app shows a photo through a
-- short-lived signed link. Storage policies let a signed-in user touch only files in their own
-- folder, and anonymous visitors get nothing.
--
-- Photo files are not removed by deleting database rows. The app removes them through the Storage
-- API before it deletes a dog or the account (Supabase blocks deleting storage rows with SQL).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dog-photos',
  'dog-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy dog_photos_select_own on storage.objects
  for select to authenticated
  using (bucket_id = 'dog-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy dog_photos_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'dog-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy dog_photos_update_own on storage.objects
  for update to authenticated
  using (bucket_id = 'dog-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'dog-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy dog_photos_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'dog-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- A dog's photo path may only point inside its owner's own folder.
alter table public.dogs
  add constraint dogs_photo_in_owner_folder
  check (photo_path is null or (char_length(photo_path) <= 200 and photo_path like owner_id::text || '/%'));
