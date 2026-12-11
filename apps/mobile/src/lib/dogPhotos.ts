import { checkPhotoSize, dogPhotoPath, photoMimeType, type Dog } from '@watchdog/shared';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

const BUCKET = 'dog-photos';
/** How long a photo link works. The app asks for a fresh one each time a dog is opened. */
const LINK_SECONDS = 60 * 60;

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64ToBytes(input: string): ArrayBuffer {
  const clean = input.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = BASE64_CHARS.indexOf(clean[i]!);
    const b = BASE64_CHARS.indexOf(clean[i + 1]!);
    const c = i + 2 < clean.length ? BASE64_CHARS.indexOf(clean[i + 2]!) : -1;
    const d = i + 3 < clean.length ? BASE64_CHARS.indexOf(clean[i + 3]!) : -1;
    out[o++] = (a << 2) | (b >> 4);
    if (c >= 0) out[o++] = ((b & 15) << 4) | (c >> 2);
    if (d >= 0) out[o++] = ((c & 3) << 6) | d;
  }
  return out.buffer;
}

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
    // Read the bytes straight from the picker: fetch() on a local file URI is unreliable in Expo Go.
    base64: true,
  });
  const asset = picked.canceled ? null : picked.assets[0];
  if (!asset) return false;

  let bytes: ArrayBuffer;
  try {
    if (!asset.base64) throw new Error('empty');
    bytes = base64ToBytes(asset.base64);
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
