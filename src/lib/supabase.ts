import { createClient } from '@supabase/supabase-js';
import { CONFIG } from './config';

export const supabase = createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey, {
  auth: {
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'fd-auth',
  },
  realtime: { params: { eventsPerSecond: 5 } },
});

export const publicUrl = (bucket: string, path: string) =>
  `${CONFIG.supabaseUrl}/storage/v1/object/public/${bucket}/${path}`;
