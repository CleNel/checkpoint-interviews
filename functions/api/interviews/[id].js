import { saveBannerImage, deleteStoredImage } from '../../_lib/banner.js';

export async function onRequest(context) {
  const { request, env, params } = context;
  const method = request.method.toUpperCase();
  const id = params.id;

  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Password',
  };

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (method === 'GET') {
    const interview = await env.DB.prepare(
      `SELECT id, title, slug, banner_url, published_date FROM interviews WHERE slug = ? AND published = 1`
    ).bind(id).first();

    if (!interview) return json({ error: 'Not found.' }, corsHeaders, 404);

    const segments = await env.DB.prepare(
      `SELECT speaker, text FROM segments WHERE interview_id = ? ORDER BY position ASC`
    ).bind(interview.id).all();

    return json({ ...interview, segments: segments.results }, corsHeaders);
  }

  if (method === 'PUT') {
    if (!isAuthed(request, env)) return unauthorized(corsHeaders);

    const body = await request.json();
    const { title, banner_url, published_date, segments } = body;

    if (!title || !banner_url || !published_date || !Array.isArray(segments)) {
      return json({ error: 'Missing required fields.' }, corsHeaders, 400);
    }

    const existing = await env.DB.prepare(
      `SELECT id, banner_url FROM interviews WHERE slug = ?`
    ).bind(id).first();

    if (!existing) return json({ error: 'Not found.' }, corsHeaders, 404);

    const storedBannerUrl = await saveBannerImage(env, banner_url, existing.banner_url);

    await env.DB.prepare(
      `UPDATE interviews SET title = ?, banner_url = ?, published_date = ? WHERE slug = ?`
    ).bind(title.trim(), storedBannerUrl, published_date, id).run();

    await env.DB.prepare(`DELETE FROM segments WHERE interview_id = ?`).bind(existing.id).run();

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      await env.DB.prepare(
        `INSERT INTO segments (interview_id, position, speaker, text) VALUES (?, ?, ?, ?)`
      ).bind(existing.id, i, seg.speaker, seg.text).run();
    }

    return json({ slug: id }, corsHeaders);
  }

  if (method === 'DELETE') {
    if (!isAuthed(request, env)) return unauthorized(corsHeaders);

    const existing = await env.DB.prepare(
      `SELECT id, banner_url FROM interviews WHERE slug = ?`
    ).bind(id).first();

    if (!existing) return json({ error: 'Not found.' }, corsHeaders, 404);

    await env.DB.prepare(`DELETE FROM segments WHERE interview_id = ?`).bind(existing.id).run();
    await env.DB.prepare(`DELETE FROM interviews WHERE id = ?`).bind(existing.id).run();
    await deleteStoredImage(env, existing.banner_url);

    return json({ deleted: true }, corsHeaders);
  }

  return json({ error: 'Method not allowed.' }, corsHeaders, 405);
}

function isAuthed(request, env) {
  const pw = request.headers.get('X-Admin-Password');
  return pw && pw === env.ADMIN_PASSWORD;
}

function unauthorized(headers) {
  return json({ error: 'Unauthorized.' }, headers, 401);
}

function json(data, headers = {}, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}
