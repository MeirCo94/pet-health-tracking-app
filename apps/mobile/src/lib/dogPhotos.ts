import { checkPhotoSize, dogPhotoPath, photoMimeType, type Dog } from '@watchdog/shared';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

const BUCKET = 'dog-photos';
/** How long a photo link works. The app asks for a fresh one each time a dog is opened. */
const LINK_SECONDS = 60 * 60;

/**
 * Lets the owner pick a square photo and stores it as this dog's photo, replacing any earlier one.
 * Returns false when the owner cancelled. Throws with a plain message if it could not be saved.
 */
export async function chooseAndUploadPhoto(dog: Pick<Dog, 'id' | 'ownerId'>): Promise<boolean> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
  });
  const asset = picked.canceled ? null : picked.assets[0];
  if (!asset) return false;

  let bytes: ArrayBuffer;
  try {
    bytes = await (await fetch(asset.uri)).arrayBuffer();
  } catch {
    throw new Error('That photo could not be read. Choose another.');
  }
  const tooBig = checkPhotoSize(bytes.byteLength);
  if (tooBig) throw new Error(tooBig);

  const path = dogPhotoPath(dog.ownerId, dog.id);
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: photoMimeType(asset.mimeType), upsert: true });
  if (uploadError) throw new Error(uploadError.message);

  // Setting the path (even to the same value) also marks the dog as changed, so the new photo is fetched.
  const { error } = await supabase.from('dogs').update({ photo_path: path }).eq('id', dog.id);
  if (error) throw new Error(error.message);
  return true;
}

/** Removes the dog's photo file and clears its path. */
export async function removePhoto(dog: Pick<Dog, 'id' | 'photoPath'>): Promise<void> {
  if (dog.photoPath) await removePhotoFiles([dog.photoPath]);
  const { error } = await supabase.from('dogs').update({ photo_path: null }).eq('id', dog.id);
  if (error) throw new Error(error.message);
}

/** Deletes photo files from storage. Used before deleting a dog or an account, so no photo is left behind. */
export async function removePhotoFiles(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) throw new Error(error.message);
}

/**
 * A temporary link to show a dog's photo, or null when there is no photo or it cannot be loaded.
 * `version` should change whenever the photo does (the dog's updatedAt).
 */
export function usePhotoUrl(photoPath: string | null, version: string): string | null {
  const [loaded, setLoaded] = useState<{ key: string; url: string | null } | null>(null);
  const key = `${photoPath}|${version}`;

  useEffect(() => {
    if (!photoPath) return;
    let cancelled = false;
    void supabase.storage
      .from(BUCKET)
      .createSignedUrl(photoPath, LINK_SECONDS)
      .then(({ data }) => {
        if (!cancelled) setLoaded({ key, url: data?.signedUrl ?? null });
      });
    return () => {
      cancelled = true;
    };
  }, [photoPath, key]);

  return photoPath && loaded?.key === key ? loaded.url : null;
}
