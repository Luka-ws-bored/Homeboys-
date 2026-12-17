import { requireSupabase } from './supabase';

const MEDIA_BUCKET = 'homeboys-media';
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024;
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

const VIDEO_MIME_TO_EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
  'application/mp4': 'mp4',
};

const ALLOWED_VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v']);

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

export function validateVideoFile(file: File): void {
  const mime = file.type.toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const isVideoMime = mime.startsWith('video/') || mime in VIDEO_MIME_TO_EXT;
  const isAllowedExt = ALLOWED_VIDEO_EXTENSIONS.has(ext);
  if (!isVideoMime && !isAllowedExt) {
    throw new Error('Please choose a video file (MP4, WebM, or MOV).');
  }
  if (file.size <= 0) {
    throw new Error('Selected video file is empty.');
  }
  if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
    throw new Error('Video file must be 50 MB or smaller.');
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

function normalizeBaseMime(rawType: string): string {
  return rawType.split(';')[0].trim().toLowerCase();
}

function resolveSafeExtension(
  file: File,
  folder: 'products' | 'looks' | 'videos',
): string {
  const mime = normalizeBaseMime(file.type);
  if (folder === 'videos') {
    const fromVideoMime = VIDEO_MIME_TO_EXT[mime];
    if (fromVideoMime) return fromVideoMime;
    const rawExt = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (ALLOWED_VIDEO_EXTENSIONS.has(rawExt)) return rawExt;
    return 'mp4';
  }
  const fromMime = MIME_TO_EXT[mime];
  if (fromMime) return fromMime;
  const rawExt = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (/^[a-z0-9]{2,5}$/.test(rawExt)) return rawExt;
  return 'jpg';
}

function resolveContentType(
  file: File,
  folder: 'products' | 'looks' | 'videos',
  ext: string,
): string | undefined {
  const baseMime = normalizeBaseMime(file.type);
  if (folder === 'videos') {
    if (baseMime.startsWith('video/') || baseMime === 'application/mp4') {
      return baseMime;
    }
    if (ext === 'webm') return 'video/webm';
    if (ext === 'mov') return 'video/quicktime';
    if (ext === 'm4v') return 'video/x-m4v';
    return 'video/mp4';
  }
  if (baseMime) return baseMime;
  return undefined;
}

function formatStorageUploadError(
  error: { message?: string; statusCode?: string | number },
  folder: 'products' | 'looks' | 'videos',
  contentType: string | undefined,
): string {
  const label = folder === 'videos' ? 'Video upload' : 'Image upload';
  const rawMessage = error.message?.trim() || 'Unknown storage error.';
  const lower = rawMessage.toLowerCase();

  if (lower.includes('bucket not found') || lower.includes('does not exist')) {
    return `${label} failed: Supabase storage bucket "${MEDIA_BUCKET}" was not found. Run supabase/migrations/20261216000000_studio_videos.sql in the Supabase SQL Editor. (${rawMessage})`;
  }

  if (
    lower.includes('mime') ||
    lower.includes('not supported') ||
    lower.includes('invalid file type')
  ) {
    return `${label} failed: Bucket "${MEDIA_BUCKET}" rejected file type "${contentType ?? 'unknown'}". Run supabase/migrations/20261216000000_studio_videos.sql in the Supabase SQL Editor to allow video uploads. (${rawMessage})`;
  }

  if (
    lower.includes('maximum allowed size') ||
    lower.includes('exceeded') ||
    lower.includes('payload too large') ||
    String(error.statusCode ?? '') === '413'
  ) {
    return `${label} failed: File exceeds the "${MEDIA_BUCKET}" bucket size limit (50 MB). Run supabase/migrations/20261216000000_studio_videos.sql or compress the file under 50 MB. (${rawMessage})`;
  }

  if (
    lower.includes('row-level security') ||
    lower.includes('permission') ||
    lower.includes('unauthorized') ||
    lower.includes('jwt') ||
    String(error.statusCode ?? '') === '403' ||
    String(error.statusCode ?? '') === '401'
  ) {
    return `${label} failed: Storage RLS denied upload to "${MEDIA_BUCKET}". Ensure you are signed in to /admin and run the storage policies in supabase/migrations/20261216000000_studio_videos.sql. (${rawMessage})`;
  }

  return `${label} failed: ${rawMessage}`;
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
 * Uploads a product image, lookbook photo, or studio video file to the public
 * "homeboys-media" Supabase Storage bucket under a clean, collision-resistant path
 * and returns its public URL.
 */
export async function uploadMediaFile(
  file: File,
  folder: 'products' | 'looks' | 'videos',
): Promise<string> {
  if (folder === 'videos') {
    validateVideoFile(file);
  } else {
    validateImageFile(file);
  }

  const client = requireSupabase();
  const ext = resolveSafeExtension(file, folder);
  const contentType = resolveContentType(file, folder, ext);
  const path = `${folder}/${Date.now()}-${createUniqueSuffix()}.${ext}`;

  const { error: uploadError } = await client.storage
    .from(MEDIA_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType,
    });

  if (uploadError) {
    throw new Error(
      formatStorageUploadError(
        uploadError as { message?: string; statusCode?: string | number },
        folder,
        contentType,
      ),
    );
  }

  const { data } = client.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  if (!data?.publicUrl) {
    const label = folder === 'videos' ? 'Video uploaded' : 'Image uploaded';
    throw new Error(`${label}, but no public URL was returned.`);
  }

  return data.publicUrl;
}
