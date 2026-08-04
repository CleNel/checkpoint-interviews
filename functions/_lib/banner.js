import { PhotonImage, SamplingFilter, crop, resize } from '@cf-wasm/photon/workerd';

const TARGET_W = 1600;
const TARGET_H = 700;
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const IMAGE_PREFIX = '/api/images/';

// Fetches an externally-hosted banner_url, crops/resizes it to the site's
// banner aspect ratio, re-encodes it as jpeg, and stores it in D1. Returns
// the new self-hosted URL, or the original URL untouched if anything about
// that pipeline fails (so a slow/odd source image never blocks publishing).
export async function saveBannerImage(env, bannerUrl, previousUrl) {
  const trimmed = (bannerUrl || '').trim();

  if (!trimmed) {
    await deleteStoredImage(env, previousUrl);
    return '';
  }

  if (trimmed.startsWith(IMAGE_PREFIX)) return trimmed;

  let optimized;
  try {
    optimized = await fetchAndOptimize(trimmed);
  } catch (err) {
    console.error('Banner optimization failed, storing original URL instead:', err);
    return trimmed;
  }

  const id = crypto.randomUUID();
  const blob = optimized.bytes.buffer.slice(
    optimized.bytes.byteOffset,
    optimized.bytes.byteOffset + optimized.bytes.byteLength
  );
  await env.DB.prepare(
    `INSERT INTO images (id, mime, data, created_at) VALUES (?, ?, ?, ?)`
  ).bind(id, optimized.mime, blob, new Date().toISOString()).run();

  await deleteStoredImage(env, previousUrl);

  return IMAGE_PREFIX + id;
}

export async function deleteStoredImage(env, url) {
  if (url && url.startsWith(IMAGE_PREFIX)) {
    const id = url.slice(IMAGE_PREFIX.length);
    await env.DB.prepare(`DELETE FROM images WHERE id = ?`).bind(id).run();
  }
}

async function fetchAndOptimize(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.startsWith('image/')) {
    throw new Error(`URL did not return an image (got ${contentType || 'unknown content-type'})`);
  }

  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX_SOURCE_BYTES) throw new Error('Source image too large to process');

  const input = PhotonImage.new_from_byteslice(new Uint8Array(buf));
  let cropped;
  let resized;
  try {
    cropped = cropToAspect(input, TARGET_W / TARGET_H);
    resized = resize(cropped, TARGET_W, TARGET_H, SamplingFilter.Lanczos3);
    const bytes = resized.get_bytes_jpeg(82);
    return { bytes, mime: 'image/jpeg' };
  } finally {
    input.free();
    if (cropped) cropped.free();
    if (resized) resized.free();
  }
}

function cropToAspect(image, targetAspect) {
  const w = image.get_width();
  const h = image.get_height();
  const currentAspect = w / h;

  let cropW = w;
  let cropH = h;
  let x0 = 0;
  let y0 = 0;

  if (currentAspect > targetAspect) {
    cropW = Math.round(h * targetAspect);
    x0 = Math.round((w - cropW) / 2);
  } else if (currentAspect < targetAspect) {
    cropH = Math.round(w / targetAspect);
    y0 = Math.round((h - cropH) / 2);
  }

  return crop(image, x0, y0, x0 + cropW, y0 + cropH);
}
