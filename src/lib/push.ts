import { supabase } from './supabase';
import { store } from './util';

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
/** Kategoritë e njoftimeve (si te cilësimet e aplikacioneve). */
export const TOPICS: [string, string, string][] = [
  ['uje', 'Ujë & rrymë', 'Ndërprerjet e ujit dhe të rrymës'],
  ['qyteti', 'Punime & komuna', 'Punime në rrugë, vendime, mjedis, arsim'],
  ['ngjarje', 'Ngjarje', 'Koncerte, sport, panaire, vullnetarizëm'],
  ['oferta', 'Oferta & punë', 'Zbritjet e javës dhe vendet e punës'],
  ['raportet', 'Raportimet e mia', 'Kur ndryshon statusi i problemit që lajmërove'],
];
export const ALL_TOPICS = TOPICS.map(t => t[0]);
export interface PushPrefs { on: boolean; topics: string[] }
export const getPrefs = (): PushPrefs => {
  const p = store.get<any>('fd-push', { on: false, topics: ALL_TOPICS });
  return { on: !!p.on, topics: Array.isArray(p.topics) ? p.topics : ALL_TOPICS };
};
/** Kategoria e njoftimit për një njoftim/ngjarje të qytetit. */
export const topicOf = (kind: 'ann' | 'ev', cat: string) => (kind === 'ev' ? 'ngjarje' : cat === 'Ujë & rrymë' ? 'uje' : 'qyteti');

let pk: string | null = null;
const key = async () => {
  if (pk) return pk;
  const { data, error } = await supabase.functions.invoke('njoftimet', { method: 'GET' });
  if (error || !data?.publicKey) throw error || new Error('key');
  return (pk = data.publicKey as string);
};
const b64 = (s: string) => { const p = '='.repeat((4 - (s.length % 4)) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };

/** Aktivizon njoftimet (kërkon leje) dhe e ruan abonimin. report: shton një raportim që ndiqet. */
export async function subscribe(topics: string[], report?: number) {
  if (!pushSupported()) throw new Error('unsupported');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('denied');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(await key()) });
  const j = sub.toJSON();
  const tp = topics.filter(t => t !== 'raportet');
  const { error } = await supabase.rpc('push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys!.p256dh, p_auth: j.keys!.auth, p_hood: '', p_topics: tp.length ? tp : ['none'], p_add_report: report ?? null });
  if (error) throw error;
  store.set('fd-push', { on: true, topics });
}
export async function unsubscribe() {
  try {
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub) { await supabase.rpc('push_unsubscribe', { p_endpoint: sub.endpoint }); await sub.unsubscribe(); }
  } finally { store.set('fd-push', { on: false, topics: getPrefs().topics }); }
}
/** Pas një raportimi: ndiqe statusin e tij nëse njoftimet janë aktive. */
export async function followReport(id: number) {
  const p = getPrefs();
  if (!p.on || !p.topics.includes('raportet') || !pushSupported() || Notification.permission !== 'granted') return false;
  await subscribe(p.topics, id); return true;
}

/* instalimi si aplikacion */
let deferred: any = null;
addEventListener('beforeinstallprompt', (e: any) => { e.preventDefault(); deferred = e; dispatchEvent(new Event('fd:installable')); });
export const canInstall = () => !!deferred;
export async function install() { if (!deferred) return false; deferred.prompt(); const r = await deferred.userChoice; deferred = null; return r?.outcome === 'accepted'; }
