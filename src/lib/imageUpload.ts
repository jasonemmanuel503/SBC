import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const ALLOWED_DOC_TYPES = [...ALLOWED_IMAGE_TYPES, 'application/pdf'];
const MAX_UPLOAD_BYTES = 1024 * 1024; // 1 MB hard cap

/**
 * Resizes and compresses an image client-side so logos/photos stay under 1 MB.
 */
export async function resizeImageUnder1Mb(file: File, maxDimension = 800): Promise<Blob> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Only PNG, JPEG, or WebP images are supported.');
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to process image in this browser.');
  ctx.drawImage(bitmap, 0, 0, width, height);

  let quality = 0.86;
  let blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
  while (blob && blob.size > MAX_UPLOAD_BYTES && quality > 0.4) {
    quality -= 0.12;
    blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
  }
  if (!blob || blob.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image is still larger than 1 MB after resizing. Choose a smaller image.');
  }
  return blob;
}

export async function fileToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(blob);
  });
}

function sanitizeFileName(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
}

/**
 * Uploads a validated school asset to Supabase Storage when configured,
 * returning both storage path and display URL (public URL for logos, signed URL for private files).
 * Falls back cleanly to a local preview data URL before Supabase keys are added.
 */
export async function uploadSchoolAsset(params: {
  bucket: 'logos' | 'staff-photos' | 'staff-documents';
  schoolId: string;
  ownerId?: string;
  file: File;
}): Promise<{ path: string; previewUrl: string; storedRemotely: boolean }> {
  const { bucket, schoolId, ownerId, file } = params;
  const isImageBucket = bucket === 'logos' || bucket === 'staff-photos';

  if (isImageBucket && !ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Upload a PNG, JPEG, or WebP image.');
  }
  if (!isImageBucket && !ALLOWED_DOC_TYPES.includes(file.type)) {
    throw new Error('Upload a PDF, PNG, JPEG, or WebP document.');
  }

  const processed: Blob = isImageBucket ? await resizeImageUnder1Mb(file) : file;
  if (processed.size > MAX_UPLOAD_BYTES) {
    throw new Error('File must be smaller than 1 MB.');
  }

  const ext = isImageBucket ? 'webp' : sanitizeFileName(file.name).split('.').pop() || 'bin';
  const safeBase = sanitizeFileName(file.name.replace(/\.[^.]+$/, ''));
  const objectPath = ownerId
    ? `${schoolId}/${ownerId}/${Date.now()}-${safeBase}.${ext}`
    : `${schoolId}/${Date.now()}-${safeBase}.${ext}`;

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.storage.from(bucket).upload(objectPath, processed, {
      contentType: isImageBucket ? 'image/webp' : file.type,
      upsert: false,
    });
    if (error) {
      throw new Error(error.message || 'Storage upload failed.');
    }
    if (bucket === 'logos') {
      const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
      return { path: objectPath, previewUrl: data.publicUrl, storedRemotely: true };
    }
    const { data } = await supabase.storage.from(bucket).createSignedUrl(objectPath, 3600);
    return {
      path: objectPath,
      previewUrl: data?.signedUrl || (await fileToDataUrl(processed)),
      storedRemotely: true,
    };
  }

  return {
    path: `local://${objectPath}`,
    previewUrl: await fileToDataUrl(processed),
    storedRemotely: false,
  };
}
