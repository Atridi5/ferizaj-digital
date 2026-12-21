import { useCallback, useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { supabase } from '../lib/supabase';
import { TOPICS } from '../lib/push';
import { DAYS, hoodKey, pollResults, type Line, type Poll, type Duty } from '../lib/city';
import { fmt, fmtDT, iso, toast, ago } from '../lib/util';

/** Dërgon njoftim në telefon (vetëm administratori). */
export async function sendPush(title: string, body: string, url: string, target: { type: 'all' | 'topic' | 'report'; topic?: string; report_id?: number }) {
  const { data, error } = await supabase.functions.invoke('njoftimet', { body: { title, body, url, target } });
  if (error) throw error;
  return data as { sent: number; total: number };
}

const PST: Record<string, string> = { pending: 'Në pritje', published: 'Publikuar', rejected: 'Refuzuar' };

/* ---------- farmacitë kujdestare ---------- */
export function DutyAdmin() {
  const [l, setL] = useState<Duty[]>([]);
  const [f, setF] = useState({ day: iso(new Date()), name: '', address: '', phone: '', hours: '24 orë' });
  const load = useCallback(async () => { const a = new Date(); a.setDate(a.getDate() - 1); const { data } = await supabase.from('pharmacy_duty').select('*').gte('day', iso(a)).order('day').limit(200); setL((data as Duty[]) || []); }, []);
  useEffect(() => { load(); }, [load]);
  const up = (o: any) => setF(s => ({ ...s, ...o }));
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); if (!f.name.trim() || !f.day) return toast('Plotëso datën dhe emrin e farmacisë.');
    const { error } = await supabase.from('pharmacy_duty').insert({ ...f, name: f.name.trim() });
    if (error) return toast('Nuk u ruajt.');
    const d = new Date(f.day + 'T00:00'); d.setDate(d.getDate() + 1); up({ day: iso(d), name: '', address: '', phone: '' }); load(); toast('U shtua. Data kaloi në ditën tjetër.');
  };
  return <div>
    <form className="fc aform" onSubmit={add} noValidate>
      <h3>Shto farmacinë kujdestare</h3>
      <div className="g2"><div className="f"><label>Data</label><input type="date" value={f.day} onChange={e => up({ day: e.target.value })} /></div><div className="f"><label>Farmacia *</label><input maxLength={120} value={f.name} onChange={e => up({ name: e.target.value })} /></div></div>
      <div className="g2"><div className="f"><label>Adresa</label><input maxLength={160} value={f.address} onChange={e => up({ address: e.target.value })} /></div><div className="f"><label>Telefoni</label><input maxLength={40} value={f.phone} onChange={e => up({ phone: e.target.value })} /></div></div>
      <div className="f"><label>Orari</label><input maxLength={60} value={f.hours} onChange={e => up({ hours: e.target.value })} /></div>
      <button className="btn b-pri" type="submit">Shto</button>
    </form>
    <div className="alist2" style={{ marginTop: 16 }}>{l.length ? l.map(x => (
      <article key={x.id} className="ar" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}><div className="arb"><div className="arh"><b>{x.name}</b><span className="tag" style={{ ['--c' as string]: x.day === iso(new Date()) ? '#2f9e6e' : '#6b6a70' }}>{x.day === iso(new Date()) ? 'Sot' : fmt(new Date(x.day + 'T00:00'))}</span></div><small>{[x.address, x.phone, x.hours].filter(Boolean).join(' · ')}</small></div>
        <div className="arc"><button className="lnk nob" type="button" onClick={async () => { await supabase.from('pharmacy_duty').delete().eq('id', x.id); load(); }}>Fshi</button></div></article>
    )) : <p className="empty">Asnjë farmaci kujdestare e shënuar për ditët në vijim.</p>}</div>
  </div>;
}

/* ---------- transporti ---------- */
export function TransitAdmin() {
  const blank = { id: 0, mode: 'bus', name: '', stop: '', days: 'daily', times: '', note: '', sort: 0 };
  const [l, setL] = useState<Line[]>([]), [f, setF] = useState<any>(blank);
  const load = useCallback(async () => { const { data } = await supabase.from('transit_lines').select('*').order('sort').order('id'); setL((data as Line[]) || []); }, []);
  useEffect(() => { load(); }, [load]);
  const up = (o: any) => setF((s: any) => ({ ...s, ...o }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const times = String(f.times).split(/[\s,;]+/).map((t: string) => t.trim().replace('.', ':')).filter((t: string) => /^\d{1,2}:\d{2}$/.test(t)).map((t: string) => t.padStart(5, '0'));
    if (!f.name.trim() || !times.length) return toast('Plotëso linjën dhe së paku një orë nisjeje (p.sh. 06:30, 07:15).');
    const row = { mode: f.mode, name: f.name.trim(), stop: f.stop.trim(), days: f.days, times: [...new Set(times)].sort(), note: f.note.trim(), sort: Number(f.sort) || 0 };
    const { error } = f.id ? await supabase.from('transit_lines').update(row).eq('id', f.id) : await supabase.from('transit_lines').insert(row);
    if (error) return toast('Nuk u ruajt.');
    setF(blank); load(); toast('U ruajt.');
  };
  return <div>
    <form className="fc aform" onSubmit={save} noValidate>
      <h3>{f.id ? 'Ndrysho linjën' : 'Shto linjë'}</h3>
      <div className="g2"><div className="f"><label>Lloji</label><select value={f.mode} onChange={e => up({ mode: e.target.value })}><option value="bus">Autobus</option><option value="train">Tren</option></select></div><div className="f"><label>Linja *</label><input placeholder="P.sh. Ferizaj – Prishtinë" value={f.name} onChange={e => up({ name: e.target.value })} /></div></div>
      <div className="g2"><div className="f"><label>Nisja nga</label><input placeholder="P.sh. Stacioni i autobusëve" value={f.stop} onChange={e => up({ stop: e.target.value })} /></div><div className="f"><label>Ditët</label><select value={f.days} onChange={e => up({ days: e.target.value })}>{Object.entries(DAYS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div></div>
      <div className="f"><label>Oraret e nisjes *</label><textarea placeholder="06:30, 07:15, 08:00…" value={Array.isArray(f.times) ? f.times.join(', ') : f.times} onChange={e => up({ times: e.target.value })} /></div>
      <div className="g2"><div className="f"><label>Shënim</label><input maxLength={200} value={f.note} onChange={e => up({ note: e.target.value })} /></div><div className="f"><label>Renditja</label><input type="number" value={f.sort} onChange={e => up({ sort: e.target.value })} /></div></div>
      <div className="acts" style={{ justifyContent: 'flex-start' }}><button className="btn b-pri" type="submit">Ruaj</button>{f.id ? <button className="btn b-soft" type="button" onClick={() => setF(blank)}>Anulo</button> : null}</div>
    </form>
    <div className="alist2" style={{ marginTop: 16 }}>{l.map(x => (
      <article key={x.id} className="ar" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}><div className="arb"><div className="arh"><b>{x.name}</b><span className="tag" style={{ ['--c' as string]: x.mode === 'train' ? '#1f2a44' : '#0891b2' }}>{x.mode === 'train' ? 'Tren' : 'Autobus'}</span></div><small>{x.stop} · {DAYS[x.days]} · {x.times.length} nisje: {x.times.slice(0, 8).join(', ')}{x.times.length > 8 ? '…' : ''}</small></div>
        <div className="arc"><button className="lnk" type="button" onClick={() => setF({ ...x, times: x.times.join(', ') })}>Ndrysho</button><button className="lnk nob" type="button" onClick={async () => { if (confirm('Ta fshij linjën?')) { await supabase.from('transit_lines').delete().eq('id', x.id); load(); } }}>Fshi</button></div></article>
    ))}</div>
  </div>;
}

/* ---------- punët, ofertat, bizneset: miratimi + detajet e plota ---------- */
const FIELDS: Record<string, [string, string][]> = {
  businesses: [['name', 'Emri'], ['category', 'Kategoria'], ['description', 'Përshkrimi'], ['address', 'Adresa'], ['phone', 'Telefoni'], ['whatsapp', 'WhatsApp'], ['hours', 'Orari'], ['menu', 'Menuja dhe çmimet']],
  offers: [['business', 'Biznesi'], ['title', 'Oferta'], ['discount', 'Zbritja'], ['body', 'Detajet'], ['code', 'Kodi i kuponit'], ['valid_until', 'Vlen deri']],
  jobs: [['title', 'Pozita'], ['company', 'Kompania'], ['kind', 'Lloji'], ['salary', 'Paga'], ['body', 'Përshkrimi'], ['contact', 'Kontakti për aplikim'], ['deadline', 'Afati']],
};
let usersCache: Promise<any[]> | null = null;
const usersOnce = () => (usersCache ||= Promise.resolve(supabase.rpc('admin_users')).then(({ data }) => (data as any[]) || []));

function ModDetail({ x, table, onClose, set, del }: { x: any; table: string; onClose: () => void; set: (id: number, o: any) => void; del: (id: number) => void }) {
  const [who, setWho] = useState<any>(null);
  useEffect(() => { if (x.created_by) usersOnce().then(l => setWho(l.find(u => u.id === x.created_by) || null)); }, [x.created_by]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  const photos: string[] = table === 'businesses' ? (x.photos || []) : x.photo ? [x.photo] : [];
  const tel = (v: string) => v.replace(/[^\d+]/g, '');
  return (
    <div className="udet" role="dialog" aria-label="Detajet" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="udc">
        <button className="ib uclose" type="button" aria-label="Mbyll" onClick={onClose}><Icon n="x" /></button>
        <div className="udh" style={{ paddingRight: 40 }}><div><h3>{x.name || x.title}</h3><div className="ubs"><span className={`pst ${x.status}`}>{PST[x.status] || x.status}</span>{x.partner && <i className="ub adm">Partner</i>}</div></div></div>
        {photos.length > 0 && <div className="mdph">{photos.map((u, i) => <a key={i} href={u} target="_blank" rel="noopener"><img src={u} alt={`Foto ${i + 1}`} /></a>)}</div>}
        <dl className="udl">
          {FIELDS[table].filter(([k]) => x[k]).map(([k, l]) => <div key={k}><dt>{l}</dt><dd>{k === 'menu' ? <pre className="menu">{x[k]}</pre> : (k === 'phone' || k === 'whatsapp') ? <a href={k === 'phone' ? `tel:${tel(x[k])}` : `https://wa.me/${tel(x[k]).replace(/^0/, '383').replace(/^\+/, '')}`} target="_blank" rel="noopener">{x[k]}</a> : (k === 'valid_until' || k === 'deadline') ? fmt(x[k]) : String(x[k])}</dd></div>)}
          {x.lat && x.lng && <div><dt>Vendndodhja</dt><dd><a href={`https://www.openstreetmap.org/?mlat=${x.lat}&mlon=${x.lng}#map=18/${x.lat}/${x.lng}`} target="_blank" rel="noopener">Shiko në hartë</a></dd></div>}
          <div><dt>Dërguar</dt><dd>{fmtDT(x.created_at)} ({ago(x.created_at)})</dd></div>
          <div><dt>Nga</dt><dd>{who ? <>{who.full_name || who.username || '—'}<br /><a href={`mailto:${who.email}`}>{who.email}</a>{who.username && <> · <a href={`#profili/${who.username}`}>profili</a></>}</> : x.created_by ? '…' : '—'}</dd></div>
          <div><dt>ID</dt><dd className="mono">{table}/{x.id}</dd></div>
        </dl>
        <div className="uac">
          {x.status !== 'published' && <button className="btn b-pri" type="button" onClick={() => set(x.id, { status: 'published' })}><Icon n="check" />Mirato</button>}
          {x.status !== 'rejected' && <button className="btn b-soft" type="button" onClick={() => set(x.id, { status: 'rejected' })}><Icon n="x" />{x.status === 'published' ? 'Hiqe nga faqja' : 'Refuzo'}</button>}
          {table === 'businesses' && x.status === 'published' && <button className="btn b-soft" type="button" onClick={() => set(x.id, { partner: !x.partner })}><Icon n="star" />{x.partner ? 'Hiq «Partner»' : 'Bëje «Partner»'}</button>}
          <button className="btn b-soft danger" type="button" onClick={() => { del(x.id); }}>Fshi</button>
        </div>
      </div>
    </div>
  );
}

export function ModerateAdmin({ table, kind }: { table: 'jobs' | 'offers' | 'businesses'; kind: string }) {
  const [l, setL] = useState<any[] | null>(null), [sel, setSel] = useState<number | null>(null);
  const load = useCallback(async () => { const { data } = await supabase.from(table).select('*').order('created_at', { ascending: false }).limit(300); setL((data || []).sort((a: any, b: any) => (b.status === 'pending' ? 1 : 0) - (a.status === 'pending' ? 1 : 0))); }, [table]);
  useEffect(() => { load(); }, [load]);
  const set = async (id: number, o: any) => { const { error } = await supabase.from(table).update(o).eq('id', id); if (error) toast('Nuk u ruajt.'); else { toast('U ruajt.'); load(); } };
  const del = async (id: number) => { if (!confirm('Ta fshij përgjithmonë?')) return; await supabase.from(table).delete().eq('id', id); setSel(null); load(); };
  if (!l) return <p className="cnote">Duke u ngarkuar…</p>;
  const cover = (x: any) => (table === 'businesses' ? x.photos?.[0] : x.photo) || null;
  const cur = sel != null ? l.find(x => x.id === sel) : null;
  return <>
    <div className="alist2">{l.length ? l.map(x => (
      <article key={x.id} className="ar" style={{ gridTemplateColumns: cover(x) ? 'auto minmax(0,1fr) auto' : 'minmax(0,1fr) auto' }}>
        {cover(x) && <button type="button" className="arimg" onClick={() => setSel(x.id)} aria-label="Shiko detajet"><img src={cover(x)} alt="" /></button>}
        <div className="arb">
          <div className="arh"><b>{x.title || x.name}</b>{x.status !== 'published' && <span className={`pst ${x.status}`}>{PST[x.status]}</span>}{x.partner && <span className="pb" style={{ marginLeft: 0 }}>Partner</span>}</div>
          <small>{table === 'jobs' ? `${x.company} · ${x.kind}${x.salary ? ' · ' + x.salary : ''}` : table === 'offers' ? `${x.business}${x.discount ? ' · ' + x.discount : ''}${x.valid_until ? ' · deri ' + x.valid_until : ''}` : `${x.category || ''}${x.address ? ' · ' + x.address : ''}`}</small>
          <small>{ago(x.created_at)}{table === 'businesses' && x.photos?.length ? ` · ${x.photos.length} foto` : ''}</small>
        </div>
        <div className="arc">
          <button className="btn b-soft" style={{ minHeight: 38, padding: '0 14px' }} type="button" onClick={() => setSel(x.id)}><Icon n="eye" />Detajet</button>
          {x.status !== 'published' && <button className="btn b-pri" style={{ minHeight: 38, padding: '0 14px' }} type="button" onClick={() => set(x.id, { status: 'published' })}>Mirato</button>}
        </div>
      </article>
    )) : <p className="empty">Ende nuk ka {kind}.</p>}</div>
    {cur && <ModDetail x={cur} table={table} onClose={() => setSel(null)} set={set} del={del} />}
  </>;
}

/* ---------- sondazhet ---------- */
export function PollsAdmin() {
  const [l, setL] = useState<(Poll & { tot?: number })[]>([]);
  const [q, setQ] = useState(''), [opts, setOpts] = useState('Po\nJo'), [end, setEnd] = useState('');
  const load = useCallback(async () => {
    const { data } = await supabase.from('polls').select('*').order('created_at', { ascending: false }).limit(50);
    const ps = (data as Poll[]) || [];
    setL(await Promise.all(ps.map(async p => ({ ...p, tot: (await pollResults(p.id)).reduce((a, r) => a + Number(r.votes), 0) }))));
  }, []);
  useEffect(() => { load(); }, [load]);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const o = opts.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 8);
    if (q.trim().length < 5 || o.length < 2) return toast('Shkruaj pyetjen dhe së paku dy përgjigje (një për rresht).');
    const { error } = await supabase.from('polls').insert({ question: q.trim(), options: o, ends_at: end || null });
    if (error) return toast('Nuk u ruajt.');
    setQ(''); setOpts('Po\nJo'); setEnd(''); load(); toast('Sondazhi u hap.');
  };
  return <div>
    <form className="fc aform" onSubmit={add} noValidate>
      <h3>Hap sondazh të ri</h3>
      <div className="f"><label>Pyetja *</label><input maxLength={200} placeholder="P.sh. Ku duhet ndërtuar parku i ri?" value={q} onChange={e => setQ(e.target.value)} /></div>
      <div className="g2"><div className="f"><label>Përgjigjet * (një për rresht, deri në 8)</label><textarea value={opts} onChange={e => setOpts(e.target.value)} /></div><div className="f"><label>Mbyllet më</label><input type="date" min={iso(new Date())} value={end} onChange={e => setEnd(e.target.value)} /></div></div>
      <button className="btn b-pri" type="submit">Hap sondazhin</button>
    </form>
    <div className="alist2" style={{ marginTop: 16 }}>{l.map(p => (
      <article key={p.id} className="ar" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}><div className="arb"><div className="arh"><b>{p.question}</b><span className={`pst ${p.status === 'open' ? 'published' : 'rejected'}`}>{p.status === 'open' ? 'Hapur' : 'Mbyllur'}</span></div><small>{p.options.join(' · ')} · {p.tot} vota{p.ends_at ? ' · deri ' + p.ends_at : ''}</small></div>
        <div className="arc"><button className="lnk" type="button" onClick={async () => { await supabase.from('polls').update({ status: p.status === 'open' ? 'closed' : 'open' }).eq('id', p.id); load(); }}>{p.status === 'open' ? 'Mbylle' : 'Rihape'}</button><button className="lnk nob" type="button" onClick={async () => { if (confirm('Ta fshij sondazhin me gjithë votat?')) { await supabase.from('polls').delete().eq('id', p.id); load(); } }}>Fshi</button></div></article>
    ))}</div>
  </div>;
}

/* ---------- të humburat ---------- */
export function LostAdmin() {
  const [l, setL] = useState<any[]>([]);
  const load = useCallback(async () => { const { data } = await supabase.from('lost_found').select('*,profiles(username,full_name)').order('created_at', { ascending: false }).limit(200); setL(data || []); }, []);
  useEffect(() => { load(); }, [load]);
  return <div className="alist2">{l.length ? l.map(x => (
    <article key={x.id} className="ar" style={{ gridTemplateColumns: x.photo ? 'auto minmax(0,1fr) auto' : 'minmax(0,1fr) auto' }}>
      {x.photo && <img src={x.photo} alt="" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 14 }} />}
      <div className="arb"><div className="arh"><b>{x.title}</b><span className="tag" style={{ ['--c' as string]: x.kind === 'lost' ? '#c8102e' : '#2f9e6e' }}>{x.kind === 'lost' ? 'E humbur' : 'E gjetur'}</span>{x.resolved && <span className="pst published">Zgjidhur</span>}</div><small>{x.category} · {x.place} · nga {x.profiles?.full_name || '@' + x.profiles?.username} · {ago(x.created_at)}</small>{x.body && <small>{x.body}</small>}</div>
      <div className="arc"><button className="lnk nob" type="button" onClick={async () => { if (confirm('Ta fshij postimin?')) { await supabase.from('lost_found').delete().eq('id', x.id); load(); } }}>Fshi</button></div>
    </article>
  )) : <p className="empty">Ende nuk ka postime.</p>}</div>;
}

/* ---------- njoftimet në telefon ---------- */
export function PushAdmin() {
  const [f, setF] = useState({ title: '', body: '', url: '#njoftime', topic: 'all' });
  const [busy, setBusy] = useState(false), [res, setRes] = useState('');
  const [sent, setSent] = useState<any[]>([]);
  const loadSent = () => supabase.from('broadcasts').select('*').order('created_at', { ascending: false }).limit(30).then(({ data }) => setSent(data || []));
  useEffect(() => { loadSent(); }, []);
  const up = (o: any) => setF(s => ({ ...s, ...o }));
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title.trim()) return toast('Shkruaj titullin.');
    setBusy(true); setRes('');
    try { const r = await sendPush(f.title.trim(), f.body.trim(), '/' + (f.url.startsWith('#') ? f.url : '#' + f.url.replace(/^\/?#?/, '')), f.topic === 'all' ? { type: 'all' } : { type: 'topic', topic: f.topic }); setRes(`U dërgua te ${r.sent} nga ${r.total} pajisje dhe u shfaq te zilja.`); up({ title: '', body: '' }); loadSent(); }
    catch { setRes('Njoftimi nuk u dërgua. Provo përsëri.'); } finally { setBusy(false); }
  };
  return <form className="fc aform" onSubmit={send} noValidate style={{ maxWidth: 640 }}>
    <h3><Icon n="bell" /> Dërgo njoftim</h3>
    <p className="cnote">Shkon te qytetarët që kanë lejuar njoftimet dhe e kanë të ndezur këtë kategori te cilësimet. Përdore për gjëra të rëndësishme, jo më shumë se një-dy herë në ditë.</p>
    <div className="f"><label>Titulli *</label><input maxLength={80} placeholder="P.sh. Nesër s'ka ujë në qendër" value={f.title} onChange={e => up({ title: e.target.value })} /></div>
    <div className="f"><label>Teksti</label><textarea maxLength={200} placeholder="P.sh. 09:00–14:00, për shkak të punimeve në rrjet." value={f.body} onChange={e => up({ body: e.target.value })} /></div>
    <div className="g2">
      <div className="f"><label>Kategoria</label><select value={f.topic} onChange={e => up({ topic: e.target.value })}><option value="all">Të gjithëve</option>{TOPICS.filter(t => t[0] !== 'raportet').map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      {<div className="f"><label>Hap faqen</label><select value={f.url} onChange={e => up({ url: e.target.value })}><option value="#njoftime">Njoftime</option><option value="#ngjarje">Ngjarje</option><option value="#sondazhe">Sondazhe</option><option value="#oferta">Ofertat</option><option value="#ballina">Ballina</option></select></div>}</div>
    <p className="okm" role="status">{res}</p>
    <button className="btn b-pri" type="submit" disabled={busy}>{busy ? 'Duke dërguar…' : 'Dërgo njoftimin'}</button>
    <h3 style={{ marginTop: 26 }}><Icon n="clock" /> Të dërguara</h3>
    {sent.length ? <div className="plist">{sent.map(b => <article key={b.id} className="pa"><div className="pah"><span className="vb v-ok">{b.topic === 'all' ? 'Të gjithëve' : (TOPICS.find(t => t[0] === b.topic)?.[1] || b.topic)}</span><b>{b.title}</b><small>{fmtDT(b.created_at)} · {b.sent} pajisje</small></div>{b.body && <p>{b.body}</p>}<div className="pact"><button className="lnk" type="button" onClick={async () => { if (!confirm('Ta heq këtë njoftim nga zilja?')) return; await supabase.from('broadcasts').delete().eq('id', b.id); loadSent(); }}>Hiqe nga zilja</button></div></article>)}</div> : <p className="empty">Ende nuk është dërguar asnjë njoftim.</p>}
  </form>;
}
