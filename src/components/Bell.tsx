import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state';
import { Icon } from './Icon';
import { supabase } from '../lib/supabase';
import { store, ago } from '../lib/util';

interface Item { id: string; ic: string; col: string; t: string; s: string; ts: number; href: string }

/** Zilja e njoftimeve: njoftimet e reja të qytetit, ngjarjet, statusi i raportimeve të mia, kërkesat e shoqërisë, mesazhet. */
export function Bell() {
  const { user, annRows, evRows, reports, unread, setDlg } = useApp();
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<number>(() => store.get('fd-bell-seen', Date.now() - 3 * 864e5));
  const [reqs, setReqs] = useState<{ id: number; name: string; ts: number }[]>([]);
  const [bc, setBc] = useState<any[]>([]);
  /* Njoftimet e dërguara nga administratori: ngarkohen dhe vijnë live. */
  useEffect(() => {
    supabase.from('broadcasts').select('id,title,body,url,created_at').gte('created_at', new Date(Date.now() - 30 * 864e5).toISOString()).order('created_at', { ascending: false }).limit(20)
      .then(({ data }) => setBc(data || []));
    const ch = supabase.channel('bell-broadcasts').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'broadcasts' }, (p: any) => setBc(x => [p.new, ...x.filter(y => y.id !== p.new.id)]))
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'broadcasts' }, (p: any) => setBc(x => x.filter(y => y.id !== p.old.id))).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) { setReqs([]); return; }
    supabase.from('friendships').select('id,created_at,requester,profiles!friendships_requester_fkey(full_name,username)').eq('addressee', user.id).eq('status', 'pending').limit(20)
      .then(({ data, error }) => {
        if (error) { supabase.from('friendships').select('id,created_at').eq('addressee', user.id).eq('status', 'pending').limit(20).then(({ data: d }) => setReqs((d || []).map((x: any) => ({ id: x.id, name: 'Dikush', ts: Date.parse(x.created_at) })))); return; }
        setReqs((data || []).map((x: any) => ({ id: x.id, name: x.profiles?.full_name || (x.profiles?.username ? '@' + x.profiles.username : 'Dikush'), ts: Date.parse(x.created_at) })));
      });
  }, [user, open]);

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    const wk = Date.now() - 10 * 864e5;
    bc.forEach(b => out.push({ id: 'b' + b.id, ic: 'bell', col: '#e11d48', t: b.title, s: b.body || 'Njoftim nga Ferizaj Digital', ts: Date.parse(b.created_at), href: (b.url || '#ballina').replace(/^\//, '') || '#ballina' }));
    annRows.forEach((a: any) => { const ts = Date.parse(a.created_at || a.starts); if (ts > wk) out.push({ id: 'a' + a.id, ic: 'mega', col: '#7c3aed', t: a.title, s: `Njoftim · ${a.category}`, ts, href: '#njoftime' }); });
    evRows.forEach((e: any) => { const ts = Date.parse(e.created_at || e.date); if (ts > wk) out.push({ id: 'e' + e.id, ic: 'cal', col: '#16a34a', t: e.title, s: `Ngjarje e re · ${e.date}${e.place ? ' · ' + e.place : ''}`, ts, href: '#ngjarje' }); });
    if (user) reports.filter(r => r.by === user.id && r.hist.length > 1).forEach(r => { const h = r.hist[r.hist.length - 1]; out.push({ id: 'r' + r.id + h.s, ic: 'check', col: h.s === 'E zgjidhur' ? '#2f9e6e' : '#d4a017', t: `${r.t}`, s: `Raportimi yt ${r.id} kaloi «${h.s}»`, ts: h.ts, href: '#raportimet' }); });
    reqs.forEach(q => out.push({ id: 'f' + q.id, ic: 'userplus', col: '#2563eb', t: `${q.name} të dërgoi kërkesë shoqërie`, s: 'Prano ose refuzo te Shokët', ts: q.ts, href: '#shoket' }));
    if (unread > 0) out.push({ id: 'm', ic: 'chat', col: '#0891b2', t: unread === 1 ? 'Ke 1 mesazh të ri' : `Ke ${unread} mesazhe të reja`, s: 'Hap mesazhet', ts: Date.now(), href: '#mesazhet' });
    return out.sort((a, b) => b.ts - a.ts).slice(0, 25);
  }, [annRows, evRows, reports, reqs, unread, user, bc]);

  const fresh = items.filter(i => i.ts > seen).length;
  useEffect(() => {
    if (!open) return;
    const c = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('click', c); document.addEventListener('keydown', k);
    const t = setTimeout(() => { const n = Date.now(); store.set('fd-bell-seen', n); setSeen(n); }, 1500);
    return () => { document.removeEventListener('click', c); document.removeEventListener('keydown', k); clearTimeout(t); };
  }, [open]);
  useEffect(() => { setOpen(false); }, [location.hash]); // eslint-disable-line

  return (
    <div className="bell" ref={box}>
      <button className="hib" type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={`Njoftimet${fresh ? `, ${fresh} të reja` : ''}`} onClick={() => setOpen(o => !o)}>
        <Icon n="bell" />{fresh > 0 && <span className="badge-n">{fresh > 9 ? '9+' : fresh}</span>}
      </button>
      {open && (
        <div className="bpanel" role="dialog" aria-label="Njoftimet">
          <div className="bph"><b>Njoftimet</b><button className="lnk" type="button" onClick={() => { setOpen(false); setDlg({ k: 'notify' }); }}><Icon n="gear" />Cilësimet</button></div>
          <div className="bpl">
            {items.length ? items.map(i => (
              <a key={i.id} className={`bpi${i.ts > seen ? ' new' : ''}`} href={i.href} onClick={() => setOpen(false)}>
                <span className="dic" style={{ ['--t' as string]: i.col }}><Icon n={i.ic} /></span>
                <span className="bpt"><b>{i.t}</b><small>{i.s}</small><small className="bpa">{ago(new Date(i.ts).toISOString())}</small></span>
              </a>
            )) : <p className="empty" style={{ padding: 18 }}>Ende nuk ka njoftime. Këtu shfaqen njoftimet e qytetit, ngjarjet e reja dhe statusi i raportimeve tua.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
