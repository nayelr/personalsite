const { createHmac, timingSafeEqual } = require('node:crypto');
const SCRIPT = `
if redis.call('EXISTS', KEYS[2]) == 1 then return 1 end
local op = cjson.decode(ARGV[1])
local raw = redis.call('HGET', KEYS[1], op.id)
local task = raw and cjson.decode(raw) or nil
if op.type == 'add' then
  if not task then redis.call('HSET', KEYS[1], op.id, cjson.encode(op.task)) end
elseif op.type == 'done' then
  if task then task.done = op.done; redis.call('HSET', KEYS[1], op.id, cjson.encode(task)) end
elseif op.type == 'delete' then
  if task and (not op.onlyDone or task.done) then redis.call('HDEL', KEYS[1], op.id) end
end
redis.call('SET', KEYS[2], '1', 'EX', 604800)
return 1`;
async function redis(command) {
  const url = process.env.TDL_KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.TDL_KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('storage unavailable');
  const response = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(command), signal: AbortSignal.timeout(8000) });
  const data = await response.json();
  if (!response.ok || data.error) { console.error('TDL storage response', response.status, data.error || 'request failed'); throw new Error('storage unavailable'); }
  return data.result;
}
module.exports = async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET', 'POST'].includes(request.method)) { response.setHeader('Allow', 'GET, POST'); return response.status(405).json({error:'method not allowed'}); }
  const secret = process.env.TDL_SESSION_SECRET || process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!secret) return response.status(503).json({error:'sync is not configured yet'});
  const signature = value => createHmac('sha256', secret).update('tdl-session:' + value).digest('hex');
  let body;
  try { body = typeof request.body === 'string' ? JSON.parse(request.body) : request.body; } catch { return response.status(400).json({error:'invalid request'}); }
  const origin = request.headers.origin;
  if (request.method === 'POST' && origin && origin !== `https://${request.headers.host}` && origin !== `http://${request.headers.host}`) return response.status(403).json({error:'invalid origin'});
  if (request.method === 'POST' && body?.action === 'enter') {
    const expiry = String(Date.now() + 365 * 24 * 60 * 60 * 1000);
    response.setHeader('Set-Cookie', `tdl_session=${expiry}.${signature(expiry)}; HttpOnly; Secure; SameSite=Strict; Path=/api/tdl; Max-Age=31536000`);
    return response.status(200).json({ok:true});
  }
  const cookie = (request.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('tdl_session='))?.slice(12) || '';
  const [expiry, mac] = cookie.split('.');
  const expected = signature(expiry || '');
  if (!/^\d{13}$/.test(expiry || '') || Number(expiry) < Date.now() || !/^[a-f0-9]{64}$/.test(mac || '') || !timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return response.status(401).json({error:'entry required'});
  const key = 'tdl:personal:v1';
  try {
    if (request.method === 'POST') {
      let op;
      try { op = typeof request.body === 'string' ? JSON.parse(request.body) : request.body; } catch { return response.status(400).json({error:'invalid task'}); }
      if (!op || !/^[a-f0-9-]{36}$/.test(op.opId || '') || !/^[a-f0-9-]{36}$/.test(op.id || '') || !['add', 'done', 'delete'].includes(op.type)) return response.status(400).json({error:'invalid task'});
      const opId = op.opId;
      if (op.type === 'add') {
        if (!op.task || typeof op.task.text !== 'string' || !op.task.text.trim() || op.task.text.length > 500 || typeof op.task.done !== 'boolean' || !Number.isSafeInteger(op.task.createdAt)) return response.status(400).json({error:'invalid task'});
        op = { type:'add', id:op.id, task:{id:op.id, text:op.task.text.trim(), done:op.task.done, createdAt:op.task.createdAt} };
      } else if (op.type === 'done') {
        if (typeof op.done !== 'boolean') return response.status(400).json({error:'invalid task'});
        op = {type:'done', id:op.id, done:op.done};
      } else { op = {type:'delete', id:op.id, onlyDone:op.onlyDone === true}; }
      await redis(['EVAL', SCRIPT, 2, key, key + ':op:' + opId, JSON.stringify(op)]);
      return response.status(200).json({ok:true});
    }
    const stored = await redis(['HGETALL', key]);
    const values = Array.isArray(stored) ? stored.filter((_, i) => i % 2) : Object.values(stored || {});
    const tasks = values.map(t => typeof t === 'string' ? JSON.parse(t) : t).sort((a,b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    return response.status(200).json({tasks});
  } catch (error) { console.error('TDL sync failed', error.name, error.message); return response.status(503).json({error:'sync temporarily unavailable; your changes will retry'}); }
};