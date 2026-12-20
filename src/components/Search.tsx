import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, ROUTES } from '../state';
import { BIZ, GUIDES } from '../lib/data';
import { norm, fmt, day, flash, go } from '../lib/util';
import { supabase } from '../lib/supabase';
import { Icon } from './Icon';
import { Avatar } from './common';

interface Hit { k: string; t: string; s: string; h: string; go: () => void; av?: { name: string; url: string | null; id: string } }
export const openAt = (route: string, sel: string) => { go(route); setTimeout(() => flash(document.querySelector(sel)), 220); };

export function GlobalSearch() {
  const { reports, anns, evs, openReport, openBiz, setAssistantOpen } = useApp();
  const [q, setQ] = useState(''); const [open, setOpen] = useState(false); const [act, setAct] = useState(0);
  const [people, setPeople] = useState<Hit[]>([]);
  const box = useRef<HTMLDivElement>(null), inp = useRef<HTMLInputElement>(null);

  const idx = useMemo(() => ([
    ...Object.entries(ROUTES).filter(([k]) => !['admin', 'profili'].includes(k)).map(([k, v]) => ({ k: 'Faqe', t: v, s: 'Hap faqen', h: k, go: () => go(k) })),
    { k: 'Formular', t: 'Lajmëro një problem', s: 'Pin në hartë, Street View dhe foto', h: 'lajmero raporto problem grope gropa ndricim mbeturina uje rruge pin street view foto', go: () => go('lajmero') },
    ...reports.map(r => ({ k: 'Raportim', t: r.t, s: `${r.id} · ${r.s}`, h: `${r.c} ${r.l} ${r.d} ${r.id} raportim problem`, go: () => openReport(r.id) })),
    ...anns.map(a => ({ k: 'Njoftim', t: a.t, s: a.c, h: `${a.c} ${a.b} njoftim`, go: () => openAt('njoftime', `[data-a="${a.id}"]`) })),
    ...evs.map(e => ({ k: 'Ngjarje', t: e.t, s: `${fmt(day(e.d))} · ${e.p}`, h: `${e.c} ${e.p} ngjarje`, go: () => openAt('ngjarje', `[data-ev="${e.id}"]`) })),
    ...BIZ.map((b, i) => ({ k: 'Biznes', t: b.n, s: `${b.c} · ${b.a}`, h: `${b.c} ${b.a} ${b.d}`, go: () => openBiz(i) })),
    ...GUIDES.map(g => ({ k: 'Udhëzues', t: g.t, s: 'Shërbime', h: g.p.map(x => x.join(' ')).join(' '), go: () => { go('sherbime'); setTimeout(() => { const d = document.getElementById(g.id) as HTMLDetailsElement | null; if (d) d.open = true; flash(d); }, 220); } })),
    { k: 'Emergjenca', t: 'Numrat e emergjencës', s: '112 · 192 · 193 · 194', h: 'emergjenca policia zjarrfikes ambulanca ndihma e shpejte 112 192 193 194', go: () => openAt('sherbime', '#emc') },
  ] as Hit[]).map(x => ({ ...x, n: norm(`${x.t} ${x.h}`) })), [reports, anns, evs, openReport, openBiz]);

  const hits = useMemo(() => {
    const v = q.trim(); if (v.length < 2) return [];
    const tk = norm(v).split(/\s+/).filter(Boolean);
    return idx.filter(x => tk.every(t => x.n.includes(t))).sort((a, b) => (norm(b.t).includes(tk[0]) ? 1 : 0) - (norm(a.t).includes(tk[0]) ? 1 : 0)).slice(0, 7);
  }, [q, idx]);

  /* qytetarët (profilet) */
  useEffect(() => {
    const v = q.trim().replace(/[%_,()]/g, ''); if (v.length < 2) { setPeople([]); return; }
    const t = setTimeout(async () => {
      const { data } = await supabase.from('profiles').select('id,username,full_name,avatar_url').or(`username.ilike.%${v}%,full_name.ilike.%${v}%`).limit(4);
      setPeople((data || []).map((p: any) => ({ k: 'Qytetar', t: p.full_name || '@' + p.username, s: '@' + p.username, h: '', go: () => go('profili/' + p.username), av: { name: p.full_name || p.username, url: p.avatar_url, id: p.id } })));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const all = [...hits, ...people];
  useEffect(() => { setAct(0); }, [q]);
  useEffect(() => {
    const c = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); inp.current?.focus(); } };
    document.addEventListener('click', c); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('click', c); document.removeEventListener('keydown', k); };
  }, []);
  const pick = (h?: Hit) => { if (!h) return; setOpen(false); setQ(''); inp.current?.blur(); h.go(); };
  const ask = () => { const v = q.trim(); setOpen(false); setQ(''); setAssistantOpen(true); if (v) setTimeout(() => window.dispatchEvent(new CustomEvent('fd:ask', { detail: v })), 80); };

  return (
    <div className="gsrch" ref={box} role="search">
      <form onSubmit={e => { e.preventDefault(); if (all.length) pick(all[act] || all[0]); else if (q.trim().length > 2) ask(); }}>
        <Icon n="search" />
        <label className="sr" htmlFor="gq">Kërko në Ferizaj Digital</label>
        <input id="gq" ref={inp} type="search" value={q} autoComplete="off" placeholder="Kërko farmaci, ngjarje, rrugë, qytetarë…" aria-expanded={open && q.trim().length > 1} aria-controls="gres"
          onFocus={() => setOpen(true)} onChange={e => { setQ(e.target.value); setOpen(true); }}
          onKeyDown={e => {
            if (e.key === 'Escape') { setOpen(false); return; }
            if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && all.length) { e.preventDefault(); setAct(a => (a + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length); }
          }} />
        {!q && <kbd aria-hidden="true">/</kbd>}
      </form>
      {open && q.trim().length > 1 && (
        <div className="gres" id="gres" role="listbox" aria-label="Rezultatet">
          {all.length ? all.map((h, i) => (
            <button key={h.k + h.t + i} type="button" role="option" aria-selected={i === act} className={i === act ? 'act' : ''} onMouseEnter={() => setAct(i)} onClick={() => pick(h)}>
              {h.av ? <Avatar name={h.av.name} url={h.av.url} id={h.av.id} size={32} /> : <span className="t">{h.k}</span>}
              <span><b>{h.t}</b><small>{h.s}</small></span>
            </button>
          )) : <p className="nores">Asnjë rezultat për «{q.trim()}».</p>}
          <button type="button" className="ask" onClick={ask}><span className="t" style={{ background: 'var(--ink)', color: 'var(--bg)' }}>AI</span><span><b>Pyet asistentin: «{q.trim()}»</b><small>Asistenti i Ferizaj Digital të udhëzon për çdo gjë</small></span></button>
        </div>
      )}
    </div>
  );
}
