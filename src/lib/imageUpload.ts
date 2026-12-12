import { requireSupabase } from './supabase';

const MEDIA_BUCKET = 'homeboys-media';
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const MAX_PREVIEW_EDGE = 1100;
const PREVIEW_JPEG_QUALITY = 0.82;

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
};

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected image file.'));
      }
    };
    reader.onerror = () =>
      reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Selected file is not a valid image.'));
    img.src = src;
  });
}

export function validateImageFile(file: File): void {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPG, PNG, WebP, or AVIF).');
  }
  if (file.size <= 0) {
    throw new Error('Selected image file is empty.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image file must be 15 MB or smaller.');
  }
}

/**
 * Generates an instant client-side preview URL before uploading to Supabase Storage.
 */
export async function readImageFileAsDataUrl(file: File): Promise<string> {
  validateImageFile(file);
  const rawDataUrl = await readAsDataUrl(file);

  if (file.type === 'image/svg+xml' || rawDataUrl.length <= 220_000) {
    return rawDataUrl;
  }

  try {
    const img = await loadImageElement(rawDataUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return rawDataUrl;

    const scale = Math.min(1, MAX_PREVIEW_EDGE / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;

    ctx.drawImage(img, 0, 0, targetW, targetH);
    const compressed = canvas.toDataURL('image/jpeg', PREVIEW_JPEG_QUALITY);
    return compressed.length < rawDataUrl.length ? compressed : rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}

function resolveSafeExtension(file: File): string {
  const fromMime = MIME_TO_EXT[file.type.toLowerCase()];
  if (fromMime) return fromMime;
  const rawExt = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (/^[a-z0-9]{2,5}$/.test(rawExt)) return rawExt;
  return 'jpg';
}

function createUniqueSuffix(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID().slice(0, 12);
  }
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Uploads an image file to the public "homeboys-media" Supabase Storage bucket
 * under a clean, collision-resistant path and returns its public URL.
 */
export async function uploadMediaFile(
  file: File,
  folder: 'products' | 'looks',
): Promise<string> {
  validateImageFile(file);
  const client = requireSupabase();
  const ext = resolveSafeExtension(file);
  const path = `${folder}/${Date.now()}-${createUniqueSuffix()}.${ext}`;

  const { error: uploadError } = await client.storage
    .from(MEDIA_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || undefined,
    });

  if (uploadError) {
    throw new Error(`Image upload failed: ${uploadError.message}`);
  }

  const { data } = client.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  if (!data?.publicUrl) {
    throw new Error('Image uploaded, but no public URL was returned.');
  }

  return data.publicUrl;
}
