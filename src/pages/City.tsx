import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state';
import { PageHead, Chips, Modal, Avatar, Spinner } from '../components/common';
import { Icon } from '../components/Icon';
import { supabase } from '../lib/supabase';
import { uploadReportPhoto } from '../lib/db';
import { getLines, nextDeps, DAYS, pollOpen, hoodKey, hoodName, ROUTES_GJ, gjUrl, GJIRAFA, type Line, type Poll } from '../lib/city';
import { PollCard } from '../components/PollCard';
import { PhotoPick, phUpload, phRead, type Ph } from '../components/PhotoPick';
import { fmt, ago, iso, norm, shrink, store, toast, fmtTime } from '../lib/util';

const contactHref = (c: string) => /@/.test(c) ? `mailto:${c.trim()}` : /^[+\d\s()-]{6,}$/.test(c.trim()) ? `tel:${c.replace(/[^\d+]/g, '')}` : null;
const until = (d: string | null) => (d ? `deri më ${fmt(new Date(d + 'T00:00'))}` : '');

/* =============== PUNË =============== */
const KINDS = ['Me orar të plotë', 'Me orar të shkurtër', 'Praktikë', 'Sezonale', 'Tjetër'];
export function Jobs() {
  const { requireAuth } = useApp();
  const [l, setL] = useState<any[] | null>(null);
  const [k, setK] = useState('Të gjitha'), [q, setQ] = useState(''), [form, setForm] = useState(false), [open, setOpen] = useState<number | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabase.from('jobs').select('*').eq('status', 'published').or(`deadline.is.null,deadline.gte.${iso(new Date())}`).order('created_at', { ascending: false }).limit(200);
    setL(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const list = (l || []).filter(j => (k === 'Të gjitha' || j.kind === k) && (!q || norm(`${j.title} ${j.company} ${j.body}`).includes(norm(q.trim()))));
  return (
    <section className="page">
      <PageHead crumb="Punë" title="Punë në Ferizaj"><p>Vende pune nga bizneset e qytetit. Kontakto drejtpërdrejt punëdhënësin.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="pcta"><div><b>Po kërkon punëtorë?</b><p>Shpalle vendin e punës. Shfaqet pasi ta kontrollojë administratori.</p></div><button className="btn b-pri" type="button" onClick={() => requireAuth('Për të shpallur një vend pune duhet llogari.', () => setForm(true))}><Icon n="plus" />Shpall punë</button></div>
        <div className="tools" style={{ marginTop: 0 }}>
          <Chips list={['Të gjitha', ...KINDS]} cur={k} onPick={setK} label="Lloji i punës" />
          <div className="sbx"><Icon n="search" /><label className="sr" htmlFor="jq">Kërko punë</label><input id="jq" type="search" placeholder="Kërko punë, kompani…" value={q} onChange={e => setQ(e.target.value)} /></div>
        </div>
        {l === null ? <Spinner /> : <div className="plist">{list.length ? list.map(j => (
          <article key={j.id} className="job">
            {j.photo && <img className="jph" src={j.photo} alt="" loading="lazy" />}
            <div className="jh"><div><h3>{j.title}</h3><p className="jc">{j.company}</p></div><span className="tag" style={{ ['--c' as string]: '#1f2a44' }}>{j.kind}</span></div>
            <div className="meta">{j.salary && <span><Icon n="star" />{j.salary}</span>}{j.deadline && <span><Icon n="cal" />Afati {fmt(new Date(j.deadline + 'T00:00'))}</span>}<span><Icon n="clock" />{ago(j.created_at)}</span></div>
            {j.body && <p className={`jb${open === j.id ? ' open' : ''}`}>{j.body}</p>}
            <div className="rca">
              {j.body && j.body.length > 160 && <button className="lnk" type="button" onClick={() => setOpen(open === j.id ? null : j.id)}>{open === j.id ? 'Më pak' : 'Lexo më shumë'}</button>}
              {contactHref(j.contact) ? <a className="btn b-pri" href={contactHref(j.contact)!}><Icon n="send" />Apliko: {j.contact}</a> : <span className="cnote">Kontakti: {j.contact}</span>}
            </div>
          </article>
        )) : <p className="empty">{l.length ? 'Asnjë punë nuk përputhet me filtrat.' : 'Ende nuk ka vende pune të shpallura.'}</p>}</div>}
      </div>
      {form && <JobForm onClose={() => setForm(false)} />}
    </section>
  );
}
function JobForm({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState({ title: '', company: '', kind: KINDS[0], salary: '', body: '', contact: '', deadline: '' });
  const [ph, setPh] = useState<Ph>(null);
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const up = (o: Partial<typeof f>) => setF(s => ({ ...s, ...o }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.title.trim().length < 3 || f.company.trim().length < 2 || f.contact.trim().length < 3) return setErr('Plotëso pozitën, kompaninë dhe kontaktin.');
    setBusy(true);
    let photo: string | null = null;
    try { photo = await phUpload(ph); } catch { setBusy(false); return setErr('Fotoja nuk u ngarkua. Provo një foto tjetër.'); }
    const { error } = await supabase.from('jobs').insert({ photo, title: f.title.trim(), company: f.company.trim(), kind: f.kind, salary: f.salary.trim(), body: f.body.trim(), contact: f.contact.trim(), deadline: f.deadline || null, status: 'pending' });
    setBusy(false);
    if (error) return setErr('Nuk u dërgua. Provo përsëri.');
    onClose(); toast('Faleminderit! Vendi i punës shfaqet pasi ta miratojë administratori.');
  };
  return (
    <Modal className="mdl adlg" onClose={onClose} label="Shpall punë"><div className="db">
      <h2>Shpall një vend pune</h2>
      <form onSubmit={save} noValidate>
        <div className="f"><label htmlFor="jT">Pozita *</label><input id="jT" maxLength={140} placeholder="P.sh. Kamarier/e" value={f.title} onChange={e => up({ title: e.target.value })} /></div>
        <div className="g2"><div className="f"><label htmlFor="jC">Kompania *</label><input id="jC" maxLength={120} value={f.company} onChange={e => up({ company: e.target.value })} /></div>
          <div className="f"><label htmlFor="jK">Lloji</label><select id="jK" value={f.kind} onChange={e => up({ kind: e.target.value })}>{KINDS.map(x => <option key={x}>{x}</option>)}</select></div></div>
        <div className="g2"><div className="f"><label htmlFor="jS">Paga</label><input id="jS" maxLength={60} placeholder="P.sh. 450–550 €" value={f.salary} onChange={e => up({ salary: e.target.value })} /></div>
          <div className="f"><label htmlFor="jD">Afati</label><input id="jD" type="date" min={iso(new Date())} value={f.deadline} onChange={e => up({ deadline: e.target.value })} /></div></div>
        <div className="f"><label htmlFor="jB">Përshkrimi</label><textarea id="jB" maxLength={2000} placeholder="Detyrat, orari, kushtet…" value={f.body} onChange={e => up({ body: e.target.value })} /></div>
        <PhotoPick value={ph} onChange={setPh} label="Foto ose logo (opsionale)" hint="Logoja e kompanisë ose vendi i punës" />
        <div className="f"><label htmlFor="jCt">Kontakti për aplikim *</label><input id="jCt" maxLength={160} placeholder="Email ose telefon" value={f.contact} onChange={e => up({ contact: e.target.value })} /></div>
        <p className="err" role="alert">{err}</p>
        <button className="btn b-pri" type="submit" disabled={busy} style={{ width: '100%' }}>{busy ? 'Duke dërguar…' : 'Dërgo për miratim'}</button>
      </form>
    </div></Modal>
  );
}

/* =============== OFERTAT =============== */
export function Offers() {
  const { requireAuth } = useApp();
  const [l, setL] = useState<any[] | null>(null), [form, setForm] = useState(false);
  const [mine, setMine] = useState<number[]>(() => store.get('fd-coupons', []));
  useEffect(() => {
    supabase.from('offers').select('*').eq('status', 'published').or(`valid_until.is.null,valid_until.gte.${iso(new Date())}`).order('created_at', { ascending: false }).limit(100).then(({ data }) => setL(data || []));
  }, []);
  const take = (id: number) => { const n = mine.includes(id) ? mine : [...mine, id]; setMine(n); store.set('fd-coupons', n); };
  const sorted = (l || []).slice().sort((a, b) => (mine.includes(b.id) ? 1 : 0) - (mine.includes(a.id) ? 1 : 0));
  return (
    <section className="page">
      <PageHead crumb="Ofertat" title="Ofertat e javës"><p>Zbritje nga bizneset e Ferizajit. Merr kuponin dhe tregoje në arkë.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="pcta"><div><b>Ke biznes?</b><p>Shpall një ofertë për qytetarët. Shfaqet pasi ta kontrollojë administratori.</p></div><button className="btn b-pri" type="button" onClick={() => requireAuth('Për të shpallur ofertë duhet llogari.', () => setForm(true))}><Icon n="plus" />Shpall ofertë</button></div>
        {l === null ? <Spinner /> : <div className="ogrid">{sorted.length ? sorted.map(o => (
          <article key={o.id} className={`offer${o.photo ? ' ph' : ''}`} style={o.photo ? { ['--img' as string]: `url("${o.photo}")` } : undefined}>
            <div className="otop">{o.discount ? <span className="disc">{o.discount}</span> : <span className="disc" style={{ fontSize: 22 }}>Ofertë</span>}<small>{o.business}</small></div>
            <h3>{o.title}</h3>{o.body && <p>{o.body}</p>}
            <div className="meta">{o.valid_until && <span><Icon n="cal" />Vlen {until(o.valid_until)}</span>}</div>
            {mine.includes(o.id) ? <div className="coupon"><small>Kuponi yt</small><b>{o.code || 'Trego këtë ekran në arkë'}</b></div>
              : <button className="btn b-pri" type="button" onClick={() => take(o.id)} style={{ width: '100%' }}><Icon n="star" />Merr kuponin</button>}
          </article>
        )) : <p className="empty">Ende nuk ka oferta këtë javë.</p>}</div>}
      </div>
      {form && <OfferForm onClose={() => setForm(false)} />}
    </section>
  );
}
function OfferForm({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState({ business: '', title: '', body: '', discount: '', code: '', valid_until: '' });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [ph, setPh] = useState<{ blob: Blob; url: string } | null>(null);
  const pick = async (file?: File) => { if (!file) return; try { const blob = await shrink(file); setPh({ blob, url: URL.createObjectURL(blob) }); } catch { toast('Kjo foto nuk u lexua.'); } };
  const up = (o: Partial<typeof f>) => setF(s => ({ ...s, ...o }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.business.trim().length < 2 || f.title.trim().length < 3) return setErr('Plotëso biznesin dhe titullin e ofertës.');
    setBusy(true);
    let photo: string | null = null;
    if (ph) { try { photo = await uploadReportPhoto(ph.blob); } catch { setBusy(false); return setErr('Fotoja nuk u ngarkua. Provo një foto tjetër.'); } }
    const { error } = await supabase.from('offers').insert({ ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()])), valid_until: f.valid_until || null, photo, status: 'pending' });
    setBusy(false);
    if (error) return setErr('Nuk u dërgua. Provo përsëri.');
    onClose(); toast('Faleminderit! Oferta shfaqet pasi ta miratojë administratori.');
  };
  return (
    <Modal className="mdl adlg" onClose={onClose} label="Shpall ofertë"><div className="db">
      <h2>Shpall një ofertë</h2>
      <form onSubmit={save} noValidate>
        <div className="g2"><div className="f"><label htmlFor="oB">Biznesi *</label><input id="oB" maxLength={120} value={f.business} onChange={e => up({ business: e.target.value })} /></div>
          <div className="f"><label htmlFor="oD">Zbritja</label><input id="oD" maxLength={40} placeholder="P.sh. -20%" value={f.discount} onChange={e => up({ discount: e.target.value })} /></div></div>
        <div className="f"><label htmlFor="oT">Oferta *</label><input id="oT" maxLength={140} placeholder="P.sh. Pica e dytë falas çdo të martë" value={f.title} onChange={e => up({ title: e.target.value })} /></div>
        <div className="f"><label htmlFor="oX">Detajet</label><textarea id="oX" maxLength={600} value={f.body} onChange={e => up({ body: e.target.value })} /></div>
        <div className="f"><label>Foto e ofertës (del prapa ofertës)</label>
          {ph ? <div className="ophp" style={{ backgroundImage: `url("${ph.url}")` }}><button className="btn b-soft" type="button" onClick={() => setPh(null)}><Icon n="x" />Hiq foton</button></div>
            : <label className="drop"><input className="sr" type="file" accept="image/*" onChange={e => pick(e.target.files?.[0])} /><Icon n="photo" /><b>Shto foto</b><span>Produkti, pjata ose lokali</span></label>}
        </div>
        <div className="g2"><div className="f"><label htmlFor="oC">Kodi i kuponit</label><input id="oC" maxLength={40} placeholder="P.sh. FERIZAJ20" value={f.code} onChange={e => up({ code: e.target.value.toUpperCase() })} /></div>
          <div className="f"><label htmlFor="oV">Vlen deri</label><input id="oV" type="date" min={iso(new Date())} value={f.valid_until} onChange={e => up({ valid_until: e.target.value })} /></div></div>
        <p className="err" role="alert">{err}</p>
        <button className="btn b-pri" type="submit" disabled={busy} style={{ width: '100%' }}>{busy ? 'Duke dërguar…' : 'Dërgo për miratim'}</button>
      </form>
    </div></Modal>
  );
}

/* =============== SONDAZHET =============== */
export function Polls() {
  const [l, setL] = useState<Poll[] | null>(null);
  useEffect(() => { supabase.from('polls').select('*').order('created_at', { ascending: false }).limit(50).then(({ data }) => setL((data as Poll[]) || [])); }, []);
  const open = (l || []).filter(pollOpen), closed = (l || []).filter(p => !pollOpen(p));
  return (
    <section className="page">
      <PageHead crumb="Sondazhe" title="Sondazhet e qytetarëve"><p>Thuaj mendimin tënd për qytetin. Një votë për person, rezultatet edhe sipas lagjeve.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)', maxWidth: 860 }}>
        {l === null ? <Spinner /> : <>
          <div className="plist">{open.length ? open.map(p => <PollCard key={p.id} p={p} />) : <p className="empty">Nuk ka sondazh të hapur tani.</p>}</div>
          {closed.length > 0 && <><div className="sh" style={{ marginTop: 32 }}><h2>Sondazhet e mbyllura</h2></div><div className="plist">{closed.map(p => <PollCard key={p.id} p={p} />)}</div></>}
        </>}
      </div>
    </section>
  );
}

/* =============== TË HUMBURA DHE TË GJETURA =============== */
const LCATS = ['Dokumente', 'Çelësa', 'Kafshë', 'Telefon', 'Portofol', 'Tjetër'];
export function LostFound() {
  const { user, isAdmin, requireAuth, openLightbox } = useApp();
  const [l, setL] = useState<any[] | null>(null), [k, setK] = useState('Të gjitha'), [form, setForm] = useState(false);
  const load = useCallback(async () => {
    const { data } = await supabase.from('lost_found').select('*,profiles(username,full_name)').order('resolved').order('created_at', { ascending: false }).limit(200);
    setL(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const list = (l || []).filter(x => k === 'Të gjitha' || (k === 'Të humbura' ? x.kind === 'lost' : x.kind === 'found'));
  const resolve = async (x: any) => { const { error } = await supabase.from('lost_found').update({ resolved: !x.resolved }).eq('id', x.id); if (error) toast('Nuk u ruajt.'); else load(); };
  const del = async (x: any) => { if (!confirm('Ta fshij këtë postim?')) return; await supabase.from('lost_found').delete().eq('id', x.id); load(); };
  return (
    <section className="page">
      <PageHead crumb="Të humbura" title="Të humbura dhe të gjetura"><p>Dokumente, çelësa, kafshë shtëpiake… Posto atë që humbe ose gjete dhe ndihmo bashkëqytetarët.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="pcta"><div><b>Humbe apo gjete diçka?</b><p>Posto me foto dhe vendin ku ndodhi. Shfaqet menjëherë.</p></div><button className="btn b-pri" type="button" onClick={() => requireAuth('Për të postuar duhet llogari, që njerëzit të mund të të kontaktojnë.', () => setForm(true))}><Icon n="plus" />Posto</button></div>
        <Chips list={['Të gjitha', 'Të humbura', 'Të gjetura']} cur={k} onPick={setK} label="Filtro" />
        {l === null ? <Spinner /> : <div className="rgrid">{list.length ? list.map(x => (
          <article key={x.id} className="rc lf" style={x.resolved ? { opacity: .65 } : undefined}>
            <button className="rimg" type="button" onClick={() => x.photo && openLightbox([x.photo], 0)} aria-label="Shiko foton">
              {x.photo ? <img src={x.photo} alt="" loading="lazy" /> : <span className="ph0" style={{ ['--t' as string]: x.kind === 'lost' ? '#c8102e' : '#2f9e6e' }}><Icon n={x.category === 'Kafshë' ? 'heart' : x.category === 'Dokumente' ? 'doc' : 'search'} /></span>}
              <span className="st" style={{ ['--c' as string]: x.kind === 'lost' ? '#c8102e' : '#2f9e6e' }}>{x.resolved ? (x.kind === 'lost' ? 'U gjet' : 'U kthye') : x.kind === 'lost' ? 'E humbur' : 'E gjetur'}</span>
            </button>
            <div className="rcb">
              <small>{x.category} · {ago(x.created_at)}{x.profiles ? ` · nga ${x.profiles.full_name || '@' + x.profiles.username}` : ''}</small>
              <h3>{x.title}</h3>{x.body && <p>{x.body}</p>}{x.place && <p><Icon n="pin" className="i" style={{ width: 14, height: 14, verticalAlign: -2 }} /> {x.place}</p>}
              <div className="rca">
                {!x.resolved && x.contact && (contactHref(x.contact) ? <a className="lnk" href={contactHref(x.contact)!}><Icon n="chat" />{x.contact}</a> : <span className="cnote">{x.contact}</span>)}
                {!x.resolved && x.profiles && user?.id !== x.created_by && <a className="lnk" href={`#profili/${x.profiles.username}`}><Icon n="user" />Profili</a>}
                {(user?.id === x.created_by || isAdmin) && <><button className="lnk okb" type="button" onClick={() => resolve(x)}>{x.resolved ? 'Rihap' : '✓ U zgjidh'}</button><button className="lnk nob" type="button" onClick={() => del(x)}>Fshi</button></>}
              </div>
            </div>
          </article>
        )) : <p className="empty">Nuk ka postime këtu.</p>}</div>}
      </div>
      {form && <LostForm onClose={() => setForm(false)} onDone={load} />}
    </section>
  );
}
function LostForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ kind: 'lost', category: LCATS[0], title: '', body: '', place: '', contact: '' });
  const [ph, setPh] = useState<{ b: Blob; u: string } | null>(null);
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const up = (o: Partial<typeof f>) => setF(s => ({ ...s, ...o }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.title.trim().length < 3) return setErr('Shkruaj çfarë humbe ose gjete.');
    setBusy(true);
    try {
      const photo = ph ? await uploadReportPhoto(ph.b) : null;
      const { error } = await supabase.from('lost_found').insert({ ...f, title: f.title.trim(), body: f.body.trim(), place: f.place.trim(), contact: f.contact.trim(), photo });
      if (error) throw error;
      onClose(); onDone(); toast('Postimi u publikua.');
    } catch { setErr('Nuk u postua. Provo përsëri.'); } finally { setBusy(false); }
  };
  return (
    <Modal className="mdl adlg" onClose={onClose} label="Posto"><div className="db">
      <h2>Posto</h2>
      <div className="tabs" role="tablist"><button type="button" role="tab" aria-selected={f.kind === 'lost'} onClick={() => up({ kind: 'lost' })}>E humba</button><button type="button" role="tab" aria-selected={f.kind === 'found'} onClick={() => up({ kind: 'found' })}>E gjeta</button></div>
      <form onSubmit={save} noValidate>
        <div className="g2"><div className="f"><label htmlFor="lC">Kategoria</label><select id="lC" value={f.category} onChange={e => up({ category: e.target.value })}>{LCATS.map(x => <option key={x}>{x}</option>)}</select></div>
          <div className="f"><label htmlFor="lP">Ku?</label><input id="lP" maxLength={160} placeholder="P.sh. afër stacionit të trenit" value={f.place} onChange={e => up({ place: e.target.value })} /></div></div>
        <div className="f"><label htmlFor="lT">Çfarë? *</label><input id="lT" maxLength={140} placeholder={f.kind === 'lost' ? 'P.sh. Portofol i zi me letërnjoftim' : 'P.sh. Çelësa me varëse të kuqe'} value={f.title} onChange={e => up({ title: e.target.value })} /></div>
        <div className="f"><label htmlFor="lB">Detaje</label><textarea id="lB" maxLength={800} value={f.body} onChange={e => up({ body: e.target.value })} /></div>
        <div className="f"><label htmlFor="lK">Kontakti</label><input id="lK" maxLength={160} placeholder="Telefon ose email (opsional)" value={f.contact} onChange={e => up({ contact: e.target.value })} /></div>
        <label className="drop" style={{ marginBottom: 12 }}><input className="sr" type="file" accept="image/*" onChange={async e => { const fl = e.target.files?.[0]; if (fl) { const b = await shrink(fl); setPh({ b, u: URL.createObjectURL(b) }); } }} />
          {ph ? <img src={ph.u} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 12 }} /> : <span className="ic"><Icon n="cam" /></span>}<span><b>{ph ? 'Ndrysho foton' : 'Shto foto'}</b>{f.kind === 'found' ? 'Mos shfaq numra dokumentesh' : 'Ndihmon që ta njohin'}</span></label>
        <p className="err" role="alert">{err}</p>
        <button className="btn b-pri" type="submit" disabled={busy} style={{ width: '100%' }}>{busy ? 'Duke postuar…' : 'Posto'}</button>
      </form>
    </div></Modal>
  );
}

/* =============== TRANSPORTI =============== */
export function Transit() {
  const [l, setL] = useState<Line[] | null>(null);
  const [, tick] = useState(0);
  useEffect(() => { getLines().then(setL); const t = setInterval(() => tick(x => x + 1), 30000); return () => clearInterval(t); }, []);
  const now = new Date(), cm = now.getHours() * 60 + now.getMinutes();
  const grp = (m: 'bus' | 'train') => (l || []).filter(x => x.mode === m);
  const Block = ({ title, items }: { title: string; items: Line[] }) => items.length ? <>
    <div className="sh"><h2>{title}</h2></div>
    <div className="plist">{items.map(x => { const nx = nextDeps(x, 1)[0]; return (
      <article key={x.id} className="line">
        <div className="jh"><div><h3>{x.name}</h3><p className="jc">{x.stop}{x.stop ? ' · ' : ''}{DAYS[x.days]}</p></div>{nx ? <span className="nxt"><b>{nx.t}</b><small>{nx.in < 1 ? 'tani' : nx.in < 60 ? `për ${nx.in} min` : `për ${Math.floor(nx.in / 60)} orë ${nx.in % 60} min`}</small></span> : <span className="cnote">Jo më sot</span>}</div>
        <div className="times">{x.times.map(t => { const [h, m] = t.split(':').map(Number), past = h * 60 + m < cm; return <span key={t} className={`tt${past ? ' past' : ''}${nx?.t === t ? ' nx' : ''}`}>{t}</span>; })}</div>
        {x.note && <p className="cnote">{x.note}</p>}
      </article>); })}</div>
  </> : null;
  return (
    <section className="page">
      <PageHead crumb="Transporti" title="Autobusët dhe treni"><p>Zgjidh ku do të shkosh: oraret e sotme dhe biletat hapen te Gjirafa Travel, të përditësuara çdo ditë.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)', maxWidth: 900 }}>
        <div className="sh"><h2>Nga Ferizaji për në…</h2></div>
        <div className="gjr">{ROUTES_GJ.map(([n, s]) => <a key={s} href={gjUrl(s)} target="_blank" rel="noopener"><Icon n="dir" /><b>{n}</b><small>Oraret e sotme</small><Icon n="arrow" /></a>)}</div>
        <p className="cnote" style={{ marginTop: 10 }}>Oraret, çmimet dhe biletat online i ofron <a href={GJIRAFA} target="_blank" rel="noopener">Gjirafa Travel</a>. Për çdo linjë tjetër: <a href={GJIRAFA} target="_blank" rel="noopener">kërko te Gjirafa Travel</a>.</p>
        {l && l.length > 0 && <><Block title="Autobusët e qytetit" items={grp('bus')} /><Block title="Treni" items={grp('train')} /><p className="disc" style={{ marginTop: 20 }}>Oraret mund të ndryshojnë. Për udhëtime të rëndësishme verifiko te stacioni ose kompania e transportit.</p></>}
      </div>
    </section>
  );
}

/* =============== GRUPET E LAGJEVE =============== */
export function Hoods({ param }: { param: string }) {
  const { user, profile, authReady, requireAuth } = useApp();
  const [hoods, setHoods] = useState<{ k: string; n: number }[]>([]);
  const [posts, setPosts] = useState<any[] | null>(null);
  const [txt, setTxt] = useState(''), [newH, setNewH] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const cur = param || (profile?.neighborhood ? hoodKey(profile.neighborhood) : '');
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('profiles').select('neighborhood').neq('neighborhood', '').limit(1000);
      const m: Record<string, number> = {};
      (data || []).forEach((r: any) => { const k = hoodKey(r.neighborhood); if (k.length >= 2) m[k] = (m[k] || 0) + 1; });
      if (cur && !m[cur]) m[cur] = 0;
      setHoods(Object.entries(m).map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n));
    })();
  }, [cur]);
  const load = useCallback(async () => {
    if (!cur || !user) { setPosts([]); return; }
    const { data } = await supabase.from('hood_posts').select('id,body,photo,created_at,user_id,profiles(username,full_name,avatar_url)').eq('hood', cur).order('created_at', { ascending: false }).limit(150);
    setPosts(((data as any[]) || []).reverse());
  }, [cur, user]);
  useEffect(() => { setPosts(null); load(); }, [load]);
  useEffect(() => {
    if (!cur || !user) return;
    const ch = supabase.channel('hood-' + cur).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'hood_posts', filter: `hood=eq.${cur}` }, () => load()).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [cur, user, load]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [posts?.length]);
  const [ph, setPh] = useState<Ph>(null), [sending, setSending] = useState(false);
  const send = async () => {
    const body = txt.trim() || (ph ? '📷' : ''); if (!body || !cur || sending) return;
    setSending(true);
    let photo: string | null = null;
    try { photo = await phUpload(ph); } catch { setSending(false); return toast('Fotoja nuk u ngarkua.'); }
    const { error } = await supabase.from('hood_posts').insert({ hood: cur, body, photo });
    setSending(false);
    if (error) toast('Mesazhi nuk u dërgua.'); else { setTxt(''); setPh(null); load(); }
  };
  if (authReady && !user) return (
    <section className="page"><PageHead crumb="Lagjet" title="Grupet e lagjeve"><p>Bisedo me fqinjët e lagjes tënde: njoftime, ndihmë, organizime.</p></PageHead>
      <div className="w" style={{ paddingBottom: 64 }}><div className="notice"><Icon n="users" /><span>Grupet e lagjeve janë vetëm për qytetarët me llogari. <button className="lnk" type="button" onClick={() => requireAuth('', () => {})}>Hyr ose krijo llogari</button></span></div></div></section>
  );
  return (
    <section className="page">
      <PageHead crumb="Lagjet" title="Grupet e lagjeve"><p>Bisedo me fqinjët e lagjes tënde: njoftime, ndihmë, organizime. Shiko rregullat te <a href="/kushtet.html">Kushtet</a>.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(24px,5vw,56px)' }}>
        <div className={`chatw${cur ? ' open' : ''}`}>
          <div className="clist">
            <h2>Lagjet</h2>
            {!profile?.neighborhood && <p className="cnote" style={{ padding: '0 16px 10px' }}>Shto lagjen tënde te profili që grupi yt të dalë i pari.</p>}
            {hoods.map(h => <a key={h.k} className="citem" href={`#lagjet/${h.k}`} aria-current={cur === h.k ? 'page' : undefined}><span className="dic"><Icon n="home" /></span><span className="ci"><b>{hoodName(h.k)}</b><small>{h.n} {h.n === 1 ? 'banor' : 'banorë'} me llogari</small></span></a>)}
            <form style={{ display: 'flex', gap: 8, padding: 14 }} onSubmit={e => { e.preventDefault(); const k = hoodKey(newH); if (k.length >= 2) { setNewH(''); location.hash = 'lagjet/' + k; } }}>
              <label className="sr" htmlFor="nh">Hap grupin e një lagjeje</label><input id="nh" placeholder="Emri i lagjes…" value={newH} onChange={e => setNewH(e.target.value)} maxLength={60} /><button className="btn b-soft" type="submit">Hap</button>
            </form>
          </div>
          <div className="cpane">
            {cur ? <>
              <div className="chead"><a className="ib" href="#lagjet" aria-label="Kthehu te lagjet" style={{ display: 'grid' }}><Icon n="back" /></a><span className="dic"><Icon n="home" /></span><div><b>{hoodName(cur)}</b><small>Grupi i lagjes</small></div></div>
              <div className="cmsgs" aria-live="polite">
                {posts === null ? <Spinner /> : posts.length === 0 ? <div className="cempty"><p>Ende nuk ka mesazhe. Përshëndeti fqinjët!</p></div> : posts.map(p => (
                  <div key={p.id} className={`msg ${p.user_id === user?.id ? 'me' : 'them'}`}>
                    {p.user_id !== user?.id && <a href={`#profili/${p.profiles?.username}`} style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, color: 'inherit', textDecoration: 'none', marginBottom: 2 }}><Avatar name={p.profiles?.full_name || p.profiles?.username} url={p.profiles?.avatar_url} size={32} id={p.user_id} />{p.profiles?.full_name || '@' + p.profiles?.username}</a>}
                    {p.photo && <a href={p.photo} target="_blank" rel="noopener"><img className="mph" src={p.photo} alt="" loading="lazy" /></a>}
                    {p.body !== '📷' && p.body}<time>{fmt(new Date(p.created_at))}, {fmtTime(p.created_at)}</time>
                  </div>
                ))}
                <div ref={end} />
              </div>
              <form className="csend" onSubmit={e => { e.preventDefault(); send(); }}>
                {ph && <div className="cphp"><img src={ph.url} alt="" /><button className="ib" type="button" aria-label="Hiq foton" onClick={() => setPh(null)}><Icon n="x" /></button></div>}
                <label className="ib camb" htmlFor="hph" aria-label="Shto foto"><Icon n="photo" /></label><input id="hph" className="sr" type="file" accept="image/*" onChange={async e => { const p = await phRead(e.target.files?.[0]); e.target.value = ''; if (p) setPh(p); }} />
                <label className="sr" htmlFor="htxt">Shkruaj në grup</label>
                <textarea id="htxt" maxLength={1000} placeholder="Shkruaj fqinjëve…" value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
                <button className="btn b-pri" type="submit" disabled={sending || (!txt.trim() && !ph)} aria-label="Dërgo"><Icon n="send" /></button>
              </form>
            </> : <div className="cempty"><Icon n="home" /><p>Zgjidh lagjen tënde nga lista ose shkruaj emrin e saj.</p></div>}
          </div>
        </div>
      </div>
    </section>
  );
}
