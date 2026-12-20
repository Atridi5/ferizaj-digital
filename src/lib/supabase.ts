import { createClient } from '@supabase/supabase-js';
import { CONFIG } from './config';

/** Kthimi nga Google / email-i: lexohet dhe hiqet nga adresa para se të niset aplikacioni. */
export type AuthReturn = { access_token?: string; refresh_token?: string; type?: string; code?: string; error?: string; errorCode?: string };
export const AUTH_RETURN: AuthReturn | null = (() => {
  try {
    const hs = location.hash.slice(1), q = new URLSearchParams(location.search);
    const hp = new URLSearchParams(/(^|&)(access_token|error|error_description)=/.test(hs) ? hs : '');
    const r: AuthReturn = {
      access_token: hp.get('access_token') || undefined, refresh_token: hp.get('refresh_token') || undefined,
      type: hp.get('type') || q.get('type') || undefined, code: q.get('code') || undefined,
      error: hp.get('error_description') || q.get('error_description') || undefined,
      errorCode: hp.get('error_code') || q.get('error_code') || hp.get('error') || q.get('error') || undefined,
    };
    if (!r.access_token && !r.code && !r.error && !r.errorCode) return null;
    history.replaceState(null, '', location.pathname + '#ballina');
    return r;
  } catch { return null; }
})();

export const supabase = createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, {
  auth: {
    /* "implicit": linku nga Google ose nga email-i sjell vetë sesionin, ndaj punon edhe kur hapet
       në një shfletues tjetër (p.sh. linku i verifikimit nga aplikacioni Gmail). */
    flowType: 'implicit',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storageKey: 'fd-auth',
  },
  realtime: { params: { eventsPerSecond: 5 } },
});

export const publicUrl = (bucket: string, path: string) =>
  `${CONFIG.supabaseUrl}/storage/v1/object/public/${bucket}/${path}`;
