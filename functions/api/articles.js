import { saveBannerImage } from '../_lib/banner.js';

export async function onRequest(context) {
  const { request, env } = context;
  const method = request.method.toUpperCase();

  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Password',
  };

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (method === 'GET') {
    const rows = await env.DB.prepare(
      `SELECT id, title, slug, banner_url, published_date, tags, word_count
       FROM articles
       WHERE published = 1
       ORDER BY published_date DESC`
    ).all();
    return json(rows.results, corsHeaders);
  }

  if (method === 'POST') {
    if (!isAuthed(request, env)) return unauthorized(corsHeaders);

    const body = await request.json();
    const { title, banner_url, published_date, body: articleBody, tags } = body;

    if (!title || !published_date || !articleBody) {
      return json({ error: 'Missing required fields.' }, corsHeaders, 400);
    }

    const slug = toSlug(title);
    const id = slug;
    const wordCount = articleBody.trim().split(/\s+/).length;
    const tagsStr = Array.isArray(tags) ? tags.join(',') : (tags || '');
    const storedBannerUrl = await saveBannerImage(env, banner_url, '');

    await env.DB.prepare(
      `INSERT INTO articles (id, title, slug, banner_url, published_date, body, tags, word_count, published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).bind(id, title.trim(), slug, storedBannerUrl, published_date, articleBody, tagsStr, wordCount).run();

    return json({ slug }, corsHeaders, 201);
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

function toSlug(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    + '-' + Date.now().toString(36);
}
