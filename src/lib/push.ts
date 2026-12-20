import { supabase } from './supabase';
import { store } from './util';

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
export interface PushPrefs { on: boolean; all: boolean; hood: string }
export const getPrefs = (): PushPrefs => store.get('fd-push', { on: false, all: true, hood: '' });

let pk: string | null = null;
const key = async () => {
  if (pk) return pk;
  const { data, error } = await supabase.functions.invoke('njoftimet', { method: 'GET' });
  if (error || !data?.publicKey) throw error || new Error('key');
  return (pk = data.publicKey as string);
};
const b64 = (s: string) => { const p = '='.repeat((4 - (s.length % 4)) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };

/** Aktivizon njoftimet (kërkon leje) dhe e ruan abonimin. report: shton një raportim që ndiqet. */
export async function subscribe(p: { all: boolean; hood: string }, report?: number) {
  if (!pushSupported()) throw new Error('unsupported');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('denied');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(await key()) });
  const j = sub.toJSON();
  const { error } = await supabase.rpc('push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys!.p256dh, p_auth: j.keys!.auth, p_hood: p.hood || '', p_topics: p.all ? ['all'] : ['none'], p_add_report: report ?? null });
  if (error) throw error;
  store.set('fd-push', { on: true, all: p.all, hood: p.hood });
}
export async function unsubscribe() {
  try {
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (sub) { await supabase.rpc('push_unsubscribe', { p_endpoint: sub.endpoint }); await sub.unsubscribe(); }
  } finally { store.set('fd-push', { on: false, all: true, hood: '' }); }
}
/** Pas një raportimi: ndiqe statusin e tij nëse njoftimet janë aktive. */
export async function followReport(id: number) { const p = getPrefs(); return subscribe({ all: p.on ? p.all : false, hood: p.on ? p.hood : '' }, id); }

/* instalimi si aplikacion */
let deferred: any = null;
addEventListener('beforeinstallprompt', (e: any) => { e.preventDefault(); deferred = e; dispatchEvent(new Event('fd:installable')); });
export const canInstall = () => !!deferred;
export async function install() { if (!deferred) return false; deferred.prompt(); const r = await deferred.userChoice; deferred = null; return r?.outcome === 'accepted'; }
