import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase, AUTH_RETURN } from './lib/supabase';
import { loadPublic, toAnn, toEv, isPub } from './lib/db';
import type { Report, AnnRow, EvRow, Ann, Ev, Profile } from './lib/types';
import { store, toast } from './lib/util';

/* ---------- rruga (hash router: #faqja/parametri) ---------- */
export const ROUTES: Record<string, string> = {
  ballina: 'Ballina', harta: 'Harta 3D', lajmero: 'Lajmëro problem', raportimet: 'Raportimet', njoftime: 'Njoftime',
  ngjarje: 'Ngjarje', bizneset: 'Bizneset', sherbime: 'Shërbime', sponsore: 'Sponsorët', admin: 'Paneli i administratorit',
  profili: 'Profili', shoket: 'Shokët', mesazhet: 'Mesazhet',
  pune: 'Punë', oferta: 'Ofertat', sondazhe: 'Sondazhe', humbura: 'Të humbura', transporti: 'Transporti', lagjet: 'Lagjet',
};
const parse = () => {
  const h = decodeURIComponent(location.hash.slice(1));
  const [r, ...rest] = h.split('/');
  return { route: ROUTES[r] ? r : 'ballina', param: rest.join('/') };
};
export function useRoute() {
  const [rt, setRt] = useState(parse);
  useEffect(() => { const f = () => setRt(parse()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return rt;
}

/* ---------- gjendja e përbashkët ---------- */
type Dlg =
  | { k: 'report'; id: string }
  | { k: 'biz'; i: number }
  | { k: 'lb'; list: string[]; i: number }
  | { k: 'auth'; why?: string; mode?: 'in' | 'up' | 'recover' }
  | { k: 'post'; kind: 'ann' | 'ev' }
  | { k: 'detail'; kind: 'ann' | 'ev'; id: number }
  | { k: 'editProfile' }
  | { k: 'sv'; lat: number; lng: number; title?: string }
  | { k: 'rbiz'; b: any }
  | { k: 'notify'; reportId?: number }
  | null;

interface Ctx {
  user: User | null; profile: Profile | null; isAdmin: boolean; authReady: boolean;
  refreshProfile: () => Promise<void>;
  reports: Report[]; setReports: (f: (r: Report[]) => Report[]) => void;
  annRows: AnnRow[]; evRows: EvRow[]; setAnnRows: (r: AnnRow[]) => void; setEvRows: (r: EvRow[]) => void;
  anns: Ann[]; evs: Ev[]; loaded: boolean; reload: () => Promise<void>;
  dlg: Dlg; setDlg: (d: Dlg) => void; dlgStack: Dlg[]; clearDlgs: () => void;
  openReport: (id: string) => void; openBiz: (i: number) => void; openLightbox: (list: string[], i: number) => void;
  requireAuth: (why: string, after: () => void, back?: { route: string; post?: string }) => void;
  openPost: (kind: 'ann' | 'ev') => void; openDetail: (kind: 'ann' | 'ev', id: number) => void;
  openSV: (lat: number, lng: number, title?: string) => void;
  focusRep: (id: string) => void; pendingFocus: React.MutableRefObject<string | null>;
  pendingPin: React.MutableRefObject<{ lng: number; lat: number } | null>;
  saved: Set<string>; toggleSave: (id: string) => void;
  unread: number; refreshUnread: () => void;
  assistantOpen: boolean; setAssistantOpen: (b: boolean) => void;
}
const C = createContext<Ctx>(null as any);
export const useApp = () => useContext(C);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [reports, setReportsS] = useState<Report[]>([]);
  const [annRows, setAnnRows] = useState<AnnRow[]>([]);
  const [evRows, setEvRows] = useState<EvRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [dlgStack, setStack] = useState<Dlg[]>([]);
  const [saved, setSaved] = useState(() => new Set<string>(store.get('fd-saved', [])));
  const [unread, setUnread] = useState(0);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const afterAuth = useRef<null | (() => void)>(null);
  const pendingFocus = useRef<string | null>(null);
  const pendingPin = useRef<{ lng: number; lat: number } | null>(null);

  const dlg = dlgStack.length ? dlgStack[dlgStack.length - 1] : null;
  /** setDlg(x) hap dritaren x mbi të tjerat; setDlg(null) mbyll vetëm të sipërmen. */
  const setDlg = useCallback((d: Dlg) => setStack(s => (d ? [...s.filter(x => x?.k !== d.k), d] : s.slice(0, -1))), []);

  const setReports = useCallback((f: (r: Report[]) => Report[]) => setReportsS(r => f(r)), []);

  const reload = useCallback(async () => {
    try { const d = await loadPublic(); setReportsS(d.reports); setAnnRows(d.annRows); setEvRows(d.evRows); }
    catch { toast('Të dhënat nuk u ngarkuan. Kontrollo internetin dhe rifresko faqen.'); }
    finally { setLoaded(true); }
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data: { user: u } } = await supabase.auth.getUser();
    if (!u) { setProfile(null); setIsAdmin(false); return; }
    const [p, a] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', u.id).maybeSingle(),
      supabase.from('admins').select('user_id').eq('user_id', u.id).maybeSingle(),
    ]);
    setProfile((p.data as Profile) || null); setIsAdmin(!!a.data);
  }, []);

  const refreshUnread = useCallback(async () => {
    const { data: { user: u } } = await supabase.auth.getUser();
    if (!u) { setUnread(0); return; }
    const { count } = await supabase.from('messages').select('id', { count: 'exact', head: true }).eq('recipient', u.id).is('read_at', null);
    setUnread(count || 0);
  }, []);

  /* hyrja: sesioni, kthimi nga Google / email-i, linku i fjalëkalimit */
  useEffect(() => {
    let back: { route?: string; post?: string } = store.get('fd-auth-back', {});
    const ret = AUTH_RETURN;
    const goBack = () => { if (back.route && ROUTES[back.route] && location.hash.slice(1) !== back.route) location.hash = back.route; };
    (async () => {
      if (ret?.access_token && ret.refresh_token) {
        const { error } = await supabase.auth.setSession({ access_token: ret.access_token, refresh_token: ret.refresh_token });
        if (error) toast('Hyrja nuk u krye. Provo përsëri.');
        else if (ret.type === 'recovery') setStack(s => [...s, { k: 'auth', mode: 'recover' }]);
        else if (ret.type === 'signup' || ret.type === 'email') toast('Llogaria u konfirmua. Mirë se erdhe!');
        else if (ret.type === 'email_change') toast('Email-i u ndryshua.');
      } else if (ret?.code) {
        const { error } = await supabase.auth.exchangeCodeForSession(ret.code);
        if (error) {
          toast('Email-i u konfirmua. Tani hyr me email dhe fjalëkalim.');
          setStack(s => [...s, { k: 'auth', mode: 'in' }]);
        }
      } else if (ret?.error || ret?.errorCode) {
        const ex = /expired|otp_expired|invalid/i.test(`${ret.errorCode} ${ret.error}`);
        toast(ex ? 'Linku ka skaduar ose është përdorur. Hyr, ose kërko një link të ri.' : 'Hyrja nuk u krye: ' + (ret.error || ret.errorCode));
        setStack(s => [...s, { k: 'auth', mode: 'in' }]);
      }
      const { data } = await supabase.auth.getSession();
      setUser(data.session?.user ?? null); setAuthReady(true);
      if (ret) goBack();
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((evt, session) => {
      setUser(session?.user ?? null);
      if (evt === 'SIGNED_IN') {
        const fn = afterAuth.current; afterAuth.current = null;
        if (back.route || back.post) {
          const b = back; back = {}; store.del('fd-auth-back');
          if (b.route && ROUTES[b.route]) location.hash = b.route;
          if (b.post === 'ann' || b.post === 'ev') setTimeout(() => setStack(s => [...s, { k: 'post', kind: b.post as 'ann' | 'ev' }]), 300);
        }
        if (fn) setTimeout(fn, 50);
      }
      if (evt === 'SIGNED_OUT') { setProfile(null); setIsAdmin(false); setUnread(0); }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => { refreshProfile(); refreshUnread(); }, [user?.id, refreshProfile, refreshUnread]);
  useEffect(() => { reload(); }, [reload]);

  /* mesazhet e reja në kohë reale */
  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel('inbox-' + user.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient=eq.${user.id}` }, payload => {
        setUnread(n => n + 1);
        window.dispatchEvent(new CustomEvent('fd:message', { detail: payload.new }));
        if (!location.hash.startsWith('#mesazhet')) toast('Ke një mesazh të ri.');
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `recipient=eq.${user.id}` }, () => refreshUnread())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id, refreshUnread]);

  const anns = useMemo(() => annRows.filter(isPub).map(toAnn).filter(a => a.e >= -30), [annRows]);
  const evs = useMemo(() => evRows.filter(isPub).map(toEv).filter(e => e.d >= -1).sort((a, b) => a.d - b.d), [evRows]);

  const requireAuth = useCallback((why: string, after: () => void, back?: { route: string; post?: string }) => {
    if (user) { after(); return; }
    afterAuth.current = after;
    store.set('fd-auth-back', back || { route: parse().route });
    setStack(s => [...s, { k: 'auth', why }]);
  }, [user]);

  const value: Ctx = {
    user, profile, isAdmin, authReady, refreshProfile,
    reports, setReports, annRows, evRows, setAnnRows, setEvRows, anns, evs, loaded, reload,
    dlg, setDlg, dlgStack, clearDlgs: () => setStack(s => s.filter(d => d?.k === 'auth')),
    openReport: id => setDlg({ k: 'report', id }),
    openBiz: i => setDlg({ k: 'biz', i }),
    openLightbox: (list, i) => setDlg({ k: 'lb', list, i }),
    requireAuth,
    openPost: kind => requireAuth(
      kind === 'ann' ? 'Për të shpallur një njoftim duhet llogari. Hyr me Google ose me email, ose krijo llogari falas.' : 'Për të shpallur një ngjarje duhet llogari. Hyr me Google ose me email, ose krijo llogari falas.',
      () => setDlg({ k: 'post', kind }), { route: parse().route, post: kind }),
    openDetail: (kind, id) => setDlg({ k: 'detail', kind, id }),
    openSV: (lat, lng, title) => setDlg({ k: 'sv', lat, lng, title }),
    focusRep: id => { pendingFocus.current = id; setStack([]); location.hash = 'harta'; window.dispatchEvent(new Event('fd:focus')); },
    pendingFocus, pendingPin,
    saved, toggleSave: id => setSaved(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); store.set('fd-saved', [...n]); toast(n.has(id) ? 'Ngjarja u ruajt në këtë pajisje' : 'Ngjarja u hoq nga të ruajturat'); return n; }),
    unread, refreshUnread, assistantOpen, setAssistantOpen,
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}
