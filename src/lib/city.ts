import { supabase } from './supabase';
import { iso, norm } from './util';

/* ---------- lagjet ---------- */
export const hoodKey = (s: string) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
export const hoodName = (k: string) => k.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

/* ---------- moti dhe ajri (Open-Meteo, pa çelës) ---------- */
export interface Weather { t: number; feels: number; code: number; wind: number; days: { d: string; code: number; hi: number; lo: number }[]; aqi: number | null; pm25: number | null }
const LAT = 42.3706, LNG = 21.1553;
export async function getWeather(): Promise<Weather> {
  const [w, a] = await Promise.all([
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LNG}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Europe%2FBelgrade&forecast_days=5`).then(r => r.json()),
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${LAT}&longitude=${LNG}&current=european_aqi,pm2_5&timezone=Europe%2FBelgrade`).then(r => r.json()).catch(() => null),
  ]);
  return {
    t: Math.round(w.current.temperature_2m), feels: Math.round(w.current.apparent_temperature), code: w.current.weather_code, wind: Math.round(w.current.wind_speed_10m),
    days: (w.daily.time as string[]).map((d, i) => ({ d, code: w.daily.weather_code[i], hi: Math.round(w.daily.temperature_2m_max[i]), lo: Math.round(w.daily.temperature_2m_min[i]) })),
    aqi: a?.current?.european_aqi ?? null, pm25: a?.current?.pm2_5 ?? null,
  };
}
export const wLabel = (c: number): [string, string] =>
  c === 0 ? ['Kthjellët', '☀'] : c <= 2 ? ['Pjesërisht me re', '⛅'] : c === 3 ? ['Vranët', '☁'] : c <= 48 ? ['Mjegull', '🌫'] :
  c <= 57 ? ['Shi i imët', '🌦'] : c <= 67 ? ['Shi', '🌧'] : c <= 77 ? ['Borë', '❄'] : c <= 82 ? ['Rrebesh shiu', '🌧'] : c <= 86 ? ['Reshje bore', '❄'] : ['Stuhi', '⛈'];
export const aqiLabel = (v: number): [string, string, string] =>
  v <= 20 ? ['Shumë i mirë', '#2f9e6e', 'Ajër i pastër, kënaqu jashtë.'] : v <= 40 ? ['I mirë', '#5fae5a', 'Cilësi e mirë e ajrit.'] : v <= 60 ? ['Mesatar', '#d4a017', 'Personat e ndjeshëm të kufizojnë sforcimin jashtë.'] :
  v <= 80 ? ['I dobët', '#e07b28', 'Shmang sportin jashtë; mbaj dritaret mbyllur.'] : v <= 100 ? ['Shumë i dobët', '#c8102e', 'Qëndro brenda sa më shumë; fëmijët dhe të moshuarit të kenë kujdes.'] : ['Jashtëzakonisht i dobët', '#7a1f4b', 'Mos dil pa nevojë. Ajri është i rrezikshëm për shëndetin.'];

/* ---------- farmacia kujdestare ---------- */
export interface Duty { id: number; day: string; name: string; address: string; phone: string; hours: string; lat: number | null; lng: number | null }
export const dutyToday = async () => {
  const { data } = await supabase.from('pharmacy_duty').select('*').eq('day', iso(new Date())).order('id');
  return (data as Duty[]) || [];
};
export const dutyWeek = async () => {
  const a = new Date(), b = new Date(); b.setDate(b.getDate() + 7);
  const { data } = await supabase.from('pharmacy_duty').select('*').gte('day', iso(a)).lte('day', iso(b)).order('day').order('id');
  return (data as Duty[]) || [];
};

/* ---------- transporti ---------- */
export interface Line { id: number; mode: 'bus' | 'train'; name: string; stop: string; days: 'daily' | 'weekdays' | 'weekends'; times: string[]; note: string; sort: number }
export const DAYS: Record<string, string> = { daily: 'Çdo ditë', weekdays: 'E hënë – e premte', weekends: 'Fundjavë' };
const runsToday = (l: Line) => { const d = new Date().getDay(), we = d === 0 || d === 6; return l.days === 'daily' || (l.days === 'weekends' ? we : !we); };
const mins = (t: string) => { const m = t.match(/^(\d{1,2}):(\d{2})$/); return m ? +m[1] * 60 + +m[2] : -1; };
export const nextDeps = (l: Line, n = 3) => {
  if (!runsToday(l)) return [];
  const now = new Date(), c = now.getHours() * 60 + now.getMinutes();
  return l.times.map(t => t.trim()).filter(t => mins(t) >= c).sort((a, b) => mins(a) - mins(b)).slice(0, n).map(t => ({ t, in: mins(t) - c }));
};
export const getLines = async () => { const { data } = await supabase.from('transit_lines').select('*').order('sort').order('id'); return (data as Line[]) || []; };

/* ---------- sondazhet ---------- */
export interface Poll { id: number; question: string; options: string[]; ends_at: string | null; status: 'open' | 'closed'; created_at: string }
export const pollOpen = (p: Poll) => p.status === 'open' && (!p.ends_at || p.ends_at >= iso(new Date()));
export const pollResults = async (id: number) => {
  const { data } = await supabase.rpc('poll_results', { p_poll: id });
  return (data as { option: number; neighborhood: string; votes: number }[]) || [];
};

/* ---------- pikët qytetare ---------- */
export const BADGES = [
  { k: 'eye', t: 'Sy i qytetit', d: '3 raportime', ok: (s: Stats) => s.reports >= 3 },
  { k: 'mega', t: 'Zëri i lagjes', d: '3 postime të publikuara', ok: (s: Stats) => s.posts >= 3 },
  { k: 'heart', t: 'Vullnetar', d: 'u regjistrua në një aksion', ok: (s: Stats) => s.volunteer >= 1 },
  { k: 'chat', t: 'Bashkëbisedues', d: '10 komente', ok: (s: Stats) => s.comments >= 10 },
  { k: 'star', t: 'Qytetar i shquar', d: '100 pikë', ok: (s: Stats) => points(s) >= 100 },
];
export interface Stats { reports: number; posts: number; comments: number; volunteer: number }
export const points = (s: Stats) => s.reports * 5 + s.posts * 10 + s.comments * 2 + s.volunteer * 15;
export async function userStats(id: string): Promise<Stats> {
  const c = (q: any) => q.then((r: any) => r.count || 0);
  const [reports, a, e, comments, volunteer] = await Promise.all([
    c(supabase.from('reports').select('id', { count: 'exact', head: true }).eq('created_by', id).neq('verified', 'rej')),
    c(supabase.from('announcements').select('id', { count: 'exact', head: true }).eq('created_by', id).eq('status', 'published')),
    c(supabase.from('events').select('id', { count: 'exact', head: true }).eq('created_by', id).eq('status', 'published')),
    c(supabase.from('comments').select('id', { count: 'exact', head: true }).eq('user_id', id).eq('hidden', false)),
    c(supabase.from('event_signups').select('event_id', { count: 'exact', head: true }).eq('user_id', id)),
  ]);
  return { reports, posts: a + e, comments, volunteer };
}

/** Linjat ndërqytetase: oraret e sotme dhe biletat i ofron Gjirafa Travel (hapet faqja e tyre). */
export const GJIRAFA = 'https://travel.gjirafa.com/sq';
export const ROUTES_GJ: [string, string][] = [
  ['Prishtinë', 'ferizaj-to-prishtina'], ['Gjilan', 'ferizaj-to-gjilan'], ['Shtime', 'ferizaj-ne-shtime'], ['Prizren', 'ferizaj-ne-prizren'],
  ['Pejë', 'ferizaj-to-peja'], ['Tiranë', 'ferizaj-ne-tirane'], ['Durrës', 'ferizaj-to-durres'], ['Aeroporti i Tiranës', 'ferizaj-to-tirana-airport'], ['Aeroporti i Shkupit', 'ferizaj-ne-aeroporti-shkup'],
];
export const gjUrl = (slug: string) => `${GJIRAFA}/bus/${slug}`;
