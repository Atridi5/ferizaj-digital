// Njoftimet në telefon (Web Push) për Ferizaj Digital.
// GET  → çelësi publik VAPID (krijohet vetë herën e parë dhe ruhet në app_secrets).
// POST → vetëm administratori: { title, body, url, target: { type: 'all' | 'topic' | 'report', topic?, report_id? } }
// Temat: uje (ujë & rrymë), qyteti (punime, komuna), ngjarje, oferta (oferta & punë); 'all' = të gjitha.
// Njoftimet për të gjithë ose sipas kategorisë ruhen edhe te tabela broadcasts, që të shfaqen te zilja.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const SB = Deno.env.get('SUPABASE_URL')!;
const SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(SB, SR, { auth: { persistSession: false } });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

let keys: { publicKey: string; privateKey: string } | null = null;
async function vapid() {
  if (keys) return keys;
  const { data } = await db.from('app_secrets').select('name,value').in('name', ['vapid_public', 'vapid_private']);
  const m = Object.fromEntries((data || []).map((r: any) => [r.name, r.value]));
  if (m.vapid_public && m.vapid_private) keys = { publicKey: m.vapid_public, privateKey: m.vapid_private };
  else {
    const k = webpush.generateVAPIDKeys();
    await db.from('app_secrets').upsert([{ name: 'vapid_public', value: k.publicKey }, { name: 'vapid_private', value: k.privateKey }], { onConflict: 'name', ignoreDuplicates: true });
    const { data: d2 } = await db.from('app_secrets').select('name,value').in('name', ['vapid_public', 'vapid_private']);
    const m2 = Object.fromEntries((d2 || []).map((r: any) => [r.name, r.value]));
    keys = { publicKey: m2.vapid_public, privateKey: m2.vapid_private };
  }
  webpush.setVapidDetails('mailto:atridahmeti57@gmail.com', keys.publicKey, keys.privateKey);
  return keys;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const k = await vapid();
    if (req.method === 'GET') return json({ publicKey: k.publicKey });
    if (req.method !== 'POST') return json({ error: 'method' }, 405);

    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = await db.auth.getUser(token);
    if (!u?.user) return json({ error: 'auth' }, 401);
    const { data: adm } = await db.from('admins').select('user_id').eq('user_id', u.user.id).maybeSingle();
    if (!adm) return json({ error: 'forbidden' }, 403);

    const b = await req.json().catch(() => ({}));
    const title = String(b.title || 'Ferizaj Digital').slice(0, 80);
    const body = String(b.body || '').slice(0, 200);
    const url = String(b.url || '/').slice(0, 200);
    const t = b.target || { type: 'all' };
    let q = db.from('push_subs').select('endpoint,p256dh,auth').limit(5000);
    if (t.type === 'report' && t.report_id) q = q.contains('report_ids', [Number(t.report_id)]);
    else if (t.type === 'topic' && t.topic) q = q.overlaps('topics', ['all', String(t.topic)]);
    else if (t.type === 'hood' && t.hood) q = q.eq('hood', String(t.hood));
    else q = q.not('topics', 'cs', '{none}');
    const { data: subs, error } = await q;
    if (error) return json({ error: 'db' }, 500);

    const payload = JSON.stringify({ title, body, url, tag: t.type === 'report' ? 'rep-' + t.report_id : 'fd-' + Date.now() });
    let sent = 0; const dead: string[] = [];
    const list = subs || [];
    for (let i = 0; i < list.length; i += 50) {
      const r = await Promise.allSettled(list.slice(i, i + 50).map(s => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 })));
      r.forEach((x, j) => { if (x.status === 'fulfilled') sent++; else if ([404, 410].includes((x.reason as any)?.statusCode)) dead.push(list[i + j].endpoint); });
    }
    if (dead.length) await db.from('push_subs').delete().in('endpoint', dead);
    if (t.type !== 'report') {
      const { error: be } = await db.from('broadcasts').insert({ title, body: body || null, url, topic: t.type === 'topic' ? String(t.topic) : 'all', sent, created_by: u.user.id });
      if (be) console.error('broadcasts', be.message);
    }
    return json({ sent, total: list.length, removed: dead.length });
  } catch (e) {
    console.error('njoftimet', String(e).slice(0, 300));
    return json({ error: 'server' }, 500);
  }
});
