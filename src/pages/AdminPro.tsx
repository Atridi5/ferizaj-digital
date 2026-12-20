import { useEffect, useMemo, useState } from 'react';
import { Avatar, Spinner } from '../components/common';
import { Icon } from '../components/Icon';
import { supabase } from '../lib/supabase';
import { fmtDT, ago, norm, toast } from '../lib/util';
import type { Report } from '../lib/types';

/* ---------- grafikë të vegjël (SVG) ---------- */
const days30 = () => { const out: string[] = []; const d = new Date(); d.setHours(12, 0, 0, 0); for (let i = 29; i >= 0; i--) { const x = new Date(d.getTime() - i * 864e5); out.push(x.toISOString().slice(0, 10)); } return out; };
function Bars({ data, color = '#141416', h = 120 }: { data: { k: string; n: number }[]; color?: string; h?: number }) {
  const max = Math.max(1, ...data.map(d => d.n)), w = 100 / data.length;
  return (
    <svg className="chart" viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" role="img" aria-label={`Gjithsej ${data.reduce((a, b) => a + b.n, 0)}`}>
      {[.25, .5, .75].map(f => <line key={f} x1="0" x2="100" y1={h - f * (h - 8)} y2={h - f * (h - 8)} stroke="currentColor" strokeOpacity=".08" strokeWidth=".4" vectorEffect="non-scaling-stroke" />)}
      {data.map((d, i) => { const bh = d.n ? Math.max(2, (d.n / max) * (h - 8)) : 0; return <rect key={d.k} x={i * w + w * .18} y={h - bh} width={w * .64} height={bh} rx="1" fill={color}><title>{`${d.k}: ${d.n}`}</title></rect>; })}
    </svg>
  );
}
function HBars({ rows }: { rows: [string, number, string][] }) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  return <div className="hbars">{rows.map(([l, n, c]) => <div key={l}><span>{l}</span><i><b style={{ width: `${(n / max) * 100}%`, background: c }} /></i><em>{n}</em></div>)}</div>;
}

/* ---------- Përmbledhja ---------- */
export function AdminOverview({ reps, pendingPosts, pendingMod, comments, sponsorsNew, newsletter, go }: {
  reps: Report[]; pendingPosts: number; pendingMod: number; comments: any[]; sponsorsNew: number; newsletter: number; go: (t: string) => void;
}) {
  const [st, setSt] = useState<any>(null);
  useEffect(() => { supabase.rpc('admin_stats').then(({ data }) => setSt(data || {})); }, []);
  const live = reps.filter(r => r.v !== 'rej');
  const solved = live.filter(r => r.s === 'E zgjidhur').length;
  const pend = reps.filter(r => r.v === 'pending').length;
  const wk = Date.now() - 7 * 864e5;
  const D = days30();
  const ser = (arr: any[] | undefined) => { const m = new Map((arr || []).map((x: any) => [String(x.d), Number(x.n)])); return D.map(k => ({ k, n: m.get(k) || 0 })); };
  const byCat = useMemo(() => { const m = new Map<string, number>(); live.forEach(r => m.set(r.c, (m.get(r.c) || 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7); }, [live]);
  const COLS = ['#141416', '#b08d57', '#2563eb', '#16a34a', '#ea580c', '#7c3aed', '#0891b2'];
  const kpi: [string, string, string | number, string, string?][] = [
    ['users', '#2563eb', st ? st.users : '…', 'Përdorues', st ? `+${st.users7} këtë javë` : ''],
    ['eye', '#0891b2', st ? st.active7 : '…', 'Aktivë (7 ditë)', st ? `${st.google} me Google` : ''],
    ['photo', '#f59e0b', live.length, 'Raportime', `+${reps.filter(r => r.ts > wk).length} këtë javë`],
    ['check', '#16a34a', live.length ? Math.round((solved / live.length) * 100) + '%' : '–', 'Të zgjidhura', `${solved} nga ${live.length}`],
    ['bell', '#7c3aed', st ? st.push : '…', 'Pajisje me njoftime', `${newsletter} abonentë buletini`],
    ['chat', '#ea580c', comments.length, 'Komente', `+${comments.filter(c => Date.parse(c.created_at) > wk).length} këtë javë`],
  ];
  const todo: [string, number, string, string][] = [
    ['Raportime për verifikim', pend, 'r', 'photo'], ['Njoftime e ngjarje në pritje', pendingPosts, 'a', 'mega'],
    ['Punë, oferta e biznese në pritje', pendingMod, 'j', 'shop'], ['Kërkesa të reja sponsorësh', sponsorsNew, 's', 'star'],
  ];
  const feed = useMemo(() => [
    ...reps.slice(0, 8).map(r => ({ ts: r.ts, ic: 'photo', t: `Raportim i ri: ${r.t}`, s: `${r.id} · ${r.l}`, k: 'r' })),
    ...comments.slice(0, 8).map(c => ({ ts: Date.parse(c.created_at), ic: 'chat', t: `${c.profiles?.full_name || '@' + (c.profiles?.username || '')} komentoi`, s: String(c.body).slice(0, 70), k: 'c' })),
  ].sort((a, b) => b.ts - a.ts).slice(0, 8), [reps, comments]);
  return (
    <div className="ov">
      <div className="kpis">{kpi.map(([ic, c, v, l, d]) => <div key={l} className="kp"><span className="dic" style={{ ['--t' as string]: c }}><Icon n={ic} /></span><b>{v}</b><span>{l}</span>{d && <small>{d}</small>}</div>)}</div>
      <div className="ovg">
        <div className="card2"><div className="c2h"><b>Raportimet · 30 ditët e fundit</b><small>{st ? ser(st.reports).reduce((a, b) => a + b.n, 0) : '…'} gjithsej</small></div>{st ? <Bars data={ser(st.reports)} color="#f59e0b" /> : <Spinner />}<div className="c2x"><span>{D[0].slice(5)}</span><span>sot</span></div></div>
        <div className="card2"><div className="c2h"><b>Regjistrimet · 30 ditët e fundit</b><small>{st ? ser(st.signups).reduce((a, b) => a + b.n, 0) : '…'} të reja</small></div>{st ? <Bars data={ser(st.signups)} color="#2563eb" /> : <Spinner />}<div className="c2x"><span>{D[0].slice(5)}</span><span>sot</span></div></div>
        <div className="card2"><div className="c2h"><b>Raportimet sipas kategorisë</b></div>{byCat.length ? <HBars rows={byCat.map(([k, n], i) => [k, n, COLS[i % COLS.length]])} /> : <p className="empty">Ende nuk ka raportime.</p>}</div>
        <div className="card2"><div className="c2h"><b>Statusi i raportimeve</b></div><HBars rows={[['E pranuar', live.filter(r => r.s === 'E pranuar').length, '#5a6fd8'], ['Në proces', live.filter(r => r.s === 'Në proces').length, '#d4a017'], ['E zgjidhur', solved, '#2f9e6e'], ['Refuzuar', reps.length - live.length, '#c0392b']]} /></div>
        <div className="card2"><div className="c2h"><b>Kërkon vëmendjen tënde</b></div><div className="todo">{todo.map(([l, n, k, ic]) => <button key={l} type="button" className={n ? 'hot' : ''} onClick={() => go(k)}><Icon n={ic} /><span>{l}</span><b>{n}</b></button>)}</div></div>
        <div className="card2"><div className="c2h"><b>Aktiviteti i fundit</b></div><div className="feed">{feed.length ? feed.map((f, i) => <button key={i} type="button" onClick={() => go(f.k)}><Icon n={f.ic} /><span><b>{f.t}</b><small>{f.s}</small></span><em>{ago(new Date(f.ts).toISOString())}</em></button>) : <p className="empty">Ende pa aktivitet.</p>}</div></div>
      </div>
    </div>
  );
}

/* ---------- Përdoruesit ---------- */
interface U { id: string; email: string; provider: string; created_at: string; last_sign_in_at: string | null; confirmed: boolean; terms_at: string | null; username: string | null; full_name: string | null; avatar_url: string | null; neighborhood: string | null; bio: string | null; is_admin: boolean; blocked: boolean; reports: number; posts: number; comments: number; hood_msgs: number; push_devices: number }
const pts = (u: U) => u.reports * 5 + u.posts * 10 + u.comments * 2;

export function AdminUsers({ me }: { me: string }) {
  const [list, setList] = useState<U[] | null>(null), [q, setQ] = useState(''), [f, setF] = useState('all'), [sel, setSel] = useState<U | null>(null), [sort, setSort] = useState<'new' | 'active' | 'points'>('new');
  const load = async () => { const { data, error } = await supabase.rpc('admin_users'); if (error) { toast('Përdoruesit nuk u ngarkuan.'); setList([]); return; } setList((data as U[]) || []); };
  useEffect(() => { load(); }, []);
  useEffect(() => { if (sel && list) setSel(list.find(x => x.id === sel.id) || null); }, [list]); // eslint-disable-line
  if (!list) return <Spinner />;
  const FL: [string, string, (u: U) => boolean][] = [['all', 'Të gjithë', () => true], ['new', 'Të rinj (7 ditë)', u => Date.parse(u.created_at) > Date.now() - 7 * 864e5], ['google', 'Google', u => u.provider === 'google'], ['email', 'Email', u => u.provider === 'email'], ['unconf', 'Pa konfirmuar', u => !u.confirmed], ['admin', 'Administratorë', u => u.is_admin], ['blocked', 'Të bllokuar', u => u.blocked]];
  const fl = FL.find(x => x[0] === f)![2];
  const rows = list.filter(u => fl(u) && (!q || norm(`${u.full_name} ${u.username} ${u.email} ${u.neighborhood}`).includes(norm(q.trim()))))
    .sort((a, b) => sort === 'points' ? pts(b) - pts(a) : sort === 'active' ? (Date.parse(b.last_sign_in_at || '0') - Date.parse(a.last_sign_in_at || '0')) : Date.parse(b.created_at) - Date.parse(a.created_at));
  const nm = (u: U) => u.full_name || (u.username ? '@' + u.username : u.email);
  const setAdmin = async (u: U, on: boolean) => {
    if (!confirm(on ? `Ta bëj ${nm(u)} administrator? Do të ketë qasje të plotë në këtë panel.` : `T'ia heq ${nm(u)} të drejtat e administratorit?`)) return;
    const { error } = await supabase.rpc('admin_set_admin', { p_user: u.id, p_on: on }); if (error) return toast('Nuk u ruajt.'); toast(on ? 'U bë administrator.' : 'Iu hoqën të drejtat.'); load();
  };
  const setBlock = async (u: U, on: boolean) => {
    if (on) { const reason = prompt(`Arsyeja e bllokimit të ${nm(u)} (opsionale):`, ''); if (reason === null) return; const { error } = await supabase.from('blocked_users').insert({ user_id: u.id, reason: reason.trim() || null }); if (error) return toast('Nuk u bllokua.'); toast('Përdoruesi u bllokua: nuk mund të postojë, komentojë ose shkruajë.'); }
    else { const { error } = await supabase.from('blocked_users').delete().eq('user_id', u.id); if (error) return toast('Nuk u zhbllokua.'); toast('Përdoruesi u zhbllokua.'); }
    load();
  };
  return (
    <div className="usr">
      <div className="tools" style={{ marginTop: 0 }}>
        <div className="sbx"><Icon n="search" /><label className="sr" htmlFor="uq">Kërko përdorues</label><input id="uq" type="search" placeholder="Kërko emrin, email-in, lagjen…" value={q} onChange={e => setQ(e.target.value)} /></div>
        <select aria-label="Rendit" value={sort} onChange={e => setSort(e.target.value as any)}><option value="new">Më të rinjtë</option><option value="active">Hyrja e fundit</option><option value="points">Më aktivët (pikë)</option></select>
      </div>
      <div className="chips" role="group" aria-label="Filtro përdoruesit">{FL.map(([k, l, fn]) => <button key={k} type="button" className="chip" aria-pressed={f === k} onClick={() => setF(k)}>{l} <em>{list.filter(fn).length}</em></button>)}</div>
      <div className="utbl" role="table" aria-label="Përdoruesit">
        <div className="uth" role="row"><span>Përdoruesi</span><span>Hyrja</span><span>Regjistruar</span><span>Hyri së fundi</span><span>Aktiviteti</span><span /></div>
        {rows.length ? rows.map(u => (
          <button key={u.id} type="button" className={`utr${sel?.id === u.id ? ' on' : ''}`} role="row" onClick={() => setSel(u)}>
            <span className="uu"><Avatar name={nm(u)} url={u.avatar_url} size={40} id={u.id} /><span><b>{nm(u)}{u.is_admin && <i className="ub adm">Admin</i>}{u.blocked && <i className="ub blk">I bllokuar</i>}</b><small>{u.email}</small></span></span>
            <span><i className={`ub ${u.provider}`}>{u.provider === 'google' ? 'Google' : 'Email'}</i>{!u.confirmed && <i className="ub unc">Pa konfirmuar</i>}</span>
            <span>{fmtDT(u.created_at)}</span>
            <span>{u.last_sign_in_at ? ago(u.last_sign_in_at) : '–'}</span>
            <span className="uact"><em title="Raportime">{u.reports}</em><em title="Postime">{u.posts}</em><em title="Komente">{u.comments}</em><b>{pts(u)} pikë</b></span>
            <span><Icon n="arrow" /></span>
          </button>
        )) : <p className="empty">Asnjë përdorues këtu.</p>}
      </div>

      {sel && (
        <div className="udet" role="dialog" aria-label={`Detajet e ${nm(sel)}`}>
          <div className="udc">
            <button className="ib uclose" type="button" aria-label="Mbyll" onClick={() => setSel(null)}><Icon n="x" /></button>
            <div className="udh"><Avatar name={nm(sel)} url={sel.avatar_url} size={56} id={sel.id} /><div><h3>{nm(sel)}</h3><small>{sel.username ? '@' + sel.username : ''}{sel.neighborhood ? ` · ${sel.neighborhood}` : ''}</small>
              <div className="ubs">{sel.is_admin && <i className="ub adm">Administrator</i>}{sel.blocked && <i className="ub blk">I bllokuar</i>}<i className={`ub ${sel.provider}`}>{sel.provider === 'google' ? 'Google' : 'Email'}</i>{sel.confirmed ? <i className="ub ok">Email i konfirmuar</i> : <i className="ub unc">Pa konfirmuar</i>}</div></div></div>
            {sel.bio && <p className="ubio">«{sel.bio}»</p>}
            <dl className="udl">
              <div><dt>Email</dt><dd>{sel.email}</dd></div>
              <div><dt>Regjistruar</dt><dd>{fmtDT(sel.created_at)}</dd></div>
              <div><dt>Hyri së fundi</dt><dd>{sel.last_sign_in_at ? fmtDT(sel.last_sign_in_at) : 'Asnjëherë'}</dd></div>
              <div><dt>Pranoi kushtet</dt><dd>{sel.terms_at ? fmtDT(sel.terms_at) : 'Jo ende'}</dd></div>
              <div><dt>Njoftime në telefon</dt><dd>{sel.push_devices ? `${sel.push_devices} pajisje` : 'Jo'}</dd></div>
              <div><dt>ID</dt><dd className="mono">{sel.id}</dd></div>
            </dl>
            <div className="ust"><div><b>{sel.reports}</b><span>Raportime</span></div><div><b>{sel.posts}</b><span>Postime</span></div><div><b>{sel.comments}</b><span>Komente</span></div><div><b>{sel.hood_msgs}</b><span>Në lagje</span></div><div><b>{pts(sel)}</b><span>Pikë</span></div></div>
            <div className="uac">
              {sel.username && <a className="btn b-soft" href={`#profili/${sel.username}`}><Icon n="user" />Hap profilin</a>}
              <a className="btn b-soft" href={`mailto:${sel.email}`}><Icon n="send" />Shkruaj email</a>
              {sel.id !== me && (sel.is_admin ? <button className="btn b-soft" type="button" onClick={() => setAdmin(sel, false)}><Icon n="shield" />Hiq administratorin</button> : <button className="btn b-soft" type="button" onClick={() => setAdmin(sel, true)}><Icon n="shield" />Bëje administrator</button>)}
              {sel.id !== me && (sel.blocked ? <button className="btn b-soft" type="button" onClick={() => setBlock(sel, false)}><Icon n="check" />Zhblloko</button> : <button className="btn b-soft danger" type="button" onClick={() => setBlock(sel, true)}><Icon n="x" />Blloko</button>)}
            </div>
            {sel.blocked && <p className="cnote">Përdoruesi i bllokuar mund të lexojë faqen, por nuk mund të postojë, komentojë, shkruajë mesazhe ose të ndryshojë profilin.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
