export async function onRequest(context) {
  const { request, env, params } = context;

  if (request.method.toUpperCase() !== 'GET') {
    return new Response('Method not allowed.', { status: 405 });
  }

  const row = await env.DB.prepare(
    `SELECT mime, data FROM images WHERE id = ?`
  ).bind(params.id).first();

  if (!row) return new Response('Not found.', { status: 404 });

  return new Response(toUint8Array(row.data), {
    headers: {
      'Content-Type': row.mime,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}

// D1's BLOB columns come back as an ArrayBuffer in production but as a
// plain number array under local Miniflare, so normalize either shape.
function toUint8Array(data) {
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (Array.isArray(data)) return Uint8Array.from(data);
  return data;
}
