import { supabase } from './supabase';
import type { Report, AnnRow, EvRow, Ann, Ev } from './types';
import { offD } from './util';

export const fromRow = (x: any): Report => {
  const c = Array.isArray(x.report_contacts) ? x.report_contacts[0] : x.report_contacts;
  const ts = Date.parse(x.created_at) || Date.now();
  return {
    id: 'FD-' + x.id, dbid: x.id, c: x.category, t: x.title, d: x.description || '', l: x.location || '',
    s: x.status || 'E pranuar', lat: x.lat ?? null, lng: x.lng ?? null, ts, photos: x.photos || [],
    hist: x.history && x.history.length ? x.history : [{ s: x.status || 'E pranuar', ts }],
    v: x.verified || 'pending', name: c?.name || '', tel: c?.phone || '', hood: x.neighborhood || '', by: x.created_by || null,
  };
};
export const isPub = (x: { status?: string }) => !x.status || x.status === 'published';
export const toAnn = (x: AnnRow): Ann => ({ id: x.id, c: x.category, d: offD(x.starts), e: offD(x.ends || x.starts), t: x.title, b: x.body || '', h: x.hours || '', by: x.author_name, ph: x.photo });
export const toEv = (x: EvRow): Ev => ({ id: x.id, c: x.category, d: offD(x.date), t: x.title, p: x.place || '', h: x.hours || '', b: x.body || '', by: x.author_name, ph: x.photo });

export async function loadPublic() {
  const [r, a, e] = await Promise.all([
    supabase.from('reports').select('*').neq('verified', 'rej').order('created_at', { ascending: false }).limit(500),
    supabase.from('announcements').select('*').eq('status', 'published').order('starts', { ascending: false }).limit(300),
    supabase.from('events').select('*').eq('status', 'published').order('date', { ascending: true }).limit(300),
  ]);
  if (r.error || a.error || e.error) throw r.error || a.error || e.error;
  return { reports: (r.data || []).map(fromRow), annRows: (a.data || []) as AnnRow[], evRows: (e.data || []) as EvRow[] };
}

export async function uploadReportPhoto(b: Blob) {
  const d = new Date();
  const path = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage.from('report-photos').upload(path, b, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return supabase.storage.from('report-photos').getPublicUrl(path).data.publicUrl;
}
