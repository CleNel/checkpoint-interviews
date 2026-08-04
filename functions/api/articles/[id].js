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
    const article = await env.DB.prepare(
      `SELECT id, title, slug, banner_url, published_date, body, tags, word_count
       FROM articles WHERE slug = ? AND published = 1`
    ).bind(id).first();

    if (!article) return json({ error: 'Not found.' }, corsHeaders, 404);
    return json(article, corsHeaders);
  }

  if (method === 'PUT') {
    if (!isAuthed(request, env)) return unauthorized(corsHeaders);

    const body = await request.json();
    const { title, banner_url, published_date, body: articleBody, tags } = body;

    if (!title || !published_date || !articleBody) {
      return json({ error: 'Missing required fields.' }, corsHeaders, 400);
    }

    const existing = await env.DB.prepare(
      `SELECT id, banner_url FROM articles WHERE slug = ?`
    ).bind(id).first();

    if (!existing) return json({ error: 'Not found.' }, corsHeaders, 404);

    const wordCount = articleBody.trim().split(/\s+/).length;
    const tagsStr = Array.isArray(tags) ? tags.join(',') : (tags || '');
    const storedBannerUrl = await saveBannerImage(env, banner_url, existing.banner_url);

    await env.DB.prepare(
      `UPDATE articles SET title = ?, banner_url = ?, published_date = ?, body = ?, tags = ?, word_count = ? WHERE slug = ?`
    ).bind(title.trim(), storedBannerUrl, published_date, articleBody, tagsStr, wordCount, id).run();

    return json({ slug: id }, corsHeaders);
  }

  if (method === 'DELETE') {
    if (!isAuthed(request, env)) return unauthorized(corsHeaders);

    const existing = await env.DB.prepare(
      `SELECT id, banner_url FROM articles WHERE slug = ?`
    ).bind(id).first();

    if (!existing) return json({ error: 'Not found.' }, corsHeaders, 404);

    await env.DB.prepare(`DELETE FROM articles WHERE id = ?`).bind(existing.id).run();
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
