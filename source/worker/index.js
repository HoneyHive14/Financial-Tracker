function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

const updateOwner = (request) => request.headers.get('X-Tracker-Owner');

async function dataRequest(request, env) {
  const owner = request.headers.get('oai-authenticated-user-id');
  if (!owner) return json({ error: 'Sign in to open your tracker.' }, 401);
  if (request.method === 'GET') {
    const row = await env.DB.prepare('SELECT revision, records FROM tracker WHERE owner = ?').bind(owner).first();
    return json({ owner, revision: row?.revision ?? 0, data: row ? JSON.parse(row.records) : null });
  }
  if (request.method !== 'PUT') return json({ error: 'Method unavailable.' }, 405);
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    return json({ error: 'Open the tracker directly to save changes.' }, 403);
  }
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) {
    return json({ error: 'Expected JSON data.' }, 415);
  }
  if (updateOwner(request) !== owner) return json({ error: 'Switch back to the account that owns these edits.' }, 403);
  const body = await request.text();
  if (body.length > 350000) return json({ error: 'The tracker reached its storage limit.' }, 413);
  let update;
  try { update = JSON.parse(body); }
  catch { return json({ error: 'The update could not be read.' }, 400); }
  if (!update || !Number.isSafeInteger(update.revision) || update.revision < 0 || !validTracker(update.data)) {
    return json({ error: TRACKER_LIMIT_MESSAGE }, 400);
  }
  if (update.data.schedules === undefined && update.revision > 0) {
    const row = await env.DB.prepare('SELECT revision, records FROM tracker WHERE owner = ?').bind(owner).first();
    const existing = row ? JSON.parse(row.records) : null;
    if (existing?.schedules?.length || existing?.expenses.some((expense) => expense.scheduleId)) {
      return json({ error: 'Reconnect and reload Finance Tracker to update this copy before saving.' }, 428);
    }
  }
  const data = { ...cleanTracker(update.data), updatedAt: new Date().toISOString() };
  const records = JSON.stringify(data);
  const result = update.revision === 0
    ? await env.DB.prepare('INSERT OR IGNORE INTO tracker (owner, revision, records) VALUES (?, 1, ?)')
      .bind(owner, records).run()
    : await env.DB.prepare('UPDATE tracker SET records = ?, revision = revision + 1 WHERE owner = ? AND revision = ?')
      .bind(records, owner, update.revision).run();
  if (!result.meta.changes) {
    return json({ error: 'This tracker changed on another device. Reload to get the latest records, then try your edit again.' }, 409);
  }
  return json({ owner, revision: update.revision + 1, data });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/tracker') {
      try { return await dataRequest(request, env); }
      catch (error) {
        console.error('Tracker storage error', error.message);
        return json({ error: 'Your tracker could not connect to storage. Try again in a moment.' }, 503);
      }
    }
    const asset = Object.hasOwn(assets, path) ? assets[path] : null;
    if (!asset) return new Response('Page unavailable', { status: 404 });
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
    return new Response(request.method === 'HEAD' ? null : asset[2] ? Uint8Array.from(atob(asset[1]), (byte) => byte.charCodeAt(0)) : asset[1], {
      headers: {
        'Content-Type': asset[0],
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'X-Tracker-Asset': '1',
        'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'",
      },
    });
  },
};
