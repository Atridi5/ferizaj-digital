/* Hyrja me Google direkt nga faqja (Google Identity Services).
   Kështu Google shkruan «për të vazhduar te ferizaj.digital» në vend të adresës së Supabase. */
import { CONFIG } from './config';

let p: Promise<any> | null = null;
export const loadGIS = () => p || (p = new Promise((ok, no) => {
  const w = window as any;
  if (w.google?.accounts?.id) return ok(w.google);
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => (w.google?.accounts?.id ? ok(w.google) : no(new Error('gis')));
  s.onerror = () => { p = null; no(new Error('gis')); };
  document.head.appendChild(s);
  setTimeout(() => no(new Error('timeout')), 8000);
}));

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export async function makeNonce() {
  const raw = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('');
  const hashed = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)));
  return { raw, hashed };
}

/** Vizaton butonin zyrtar të Google në `el`. `onToken` merr ID token-in dhe nonce-in origjinal. */
export async function renderGoogle(el: HTMLElement, onToken: (token: string, nonce: string) => void, text: 'continue_with' | 'signup_with' = 'continue_with') {
  const g = await loadGIS();
  const n = await makeNonce();
  g.accounts.id.initialize({
    client_id: CONFIG.googleClientId,
    callback: (r: { credential?: string }) => { if (r?.credential) onToken(r.credential, n.raw); },
    nonce: n.hashed,
    ux_mode: 'popup',
    auto_select: false,
    itp_support: true,
    use_fedcm_for_button: true,
    context: text === 'signup_with' ? 'signup' : 'signin',
  });
  el.innerHTML = '';
  g.accounts.id.renderButton(el, { type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text, logo_alignment: 'center', width: Math.min(400, Math.max(220, Math.round((el.closest('.db') as HTMLElement | null)?.clientWidth || el.getBoundingClientRect().width || 320) - 8)), locale: 'sq' });
}
