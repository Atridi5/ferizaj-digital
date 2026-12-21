import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../state';
import { PageHead, Chips, Spinner, Modal } from '../components/common';
import { Icon } from '../components/Icon';
import { AnnItem, EvCard, ReportCard, BizCard, annSort } from '../components/cards';
import { CAT, RCAT, RS, STEPS, BIZ, BC, openNow } from '../lib/data';
import { supabase } from '../lib/supabase';
import { uploadReportPhoto } from '../lib/db';
import { LocPick, type LL } from '../components/LocPick';
import { norm, shrink, toast } from '../lib/util';

export function Reports() {
  const { reports, loaded } = useApp();
  const [s, setS] = useState('Të gjitha'), [c, setC] = useState(''), [q, setQ] = useState('');
  const cnt = useMemo(() => { const o: Record<string, number> = {}; STEPS.forEach(x => { o[x] = 0; }); reports.forEach(r => { o[r.s] = (o[r.s] || 0) + 1; }); return o; }, [reports]);
  const l = reports.filter(r => (s === 'Të gjitha' || r.s === s) && (!c || r.c === c) && (!q || norm(`${r.t} ${r.d} ${r.l} ${r.c} ${r.id}`).includes(norm(q.trim()))));
  return (
    <section className="page">
      <PageHead crumb="Raportimet" title="Raportimet e qytetarëve"><p>Çdo problem i raportuar me foto, vendndodhje dhe status. Hape një raportim për të parë fotot dhe për të komentuar.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="sbar">{STEPS.map(x => <div key={x} className="sb" style={{ ['--c' as string]: RS[x] }}><span className="st">{x}</span><b>{cnt[x]}</b><i><u style={{ width: `${(cnt[x] / Math.max(reports.length, 1) * 100).toFixed(1)}%` }} /></i></div>)}</div>
        <HoodRank />
        <div className="tools">
          <Chips list={['Të gjitha', ...STEPS]} cur={s} onPick={setS} label="Filtro sipas statusit" />
          <label className="sr" htmlFor="rfCat">Kategoria</label>
          <select id="rfCat" value={c} onChange={e => setC(e.target.value)}><option value="">Të gjitha kategoritë</option>{RCAT.map(x => <option key={x.k}>{x.k}</option>)}</select>
          <div className="sbx"><Icon n="search" /><label className="sr" htmlFor="rq">Kërko raportim</label><input id="rq" type="search" placeholder="Kërko raportim…" autoComplete="off" value={q} onChange={e => setQ(e.target.value)} /></div>
        </div>
        <p className="rcount" aria-live="polite">{l.length === 1 ? '1 raportim' : `${l.length} raportime`}</p>
        {!loaded ? <Spinner /> : <div className="rgrid">{l.length ? l.map(r => <ReportCard key={r.id} r={r} />) : <p className="empty">{reports.length ? 'Asnjë raportim nuk përputhet me filtrat.' : 'Ende nuk ka raportime. Bëhu i pari që lajmëron një problem.'}</p>}</div>}
        <div style={{ marginTop: 24 }}><a className="btn b-pri" href="#lajmero"><Icon n="plus" />Lajmëro një problem</a></div>
      </div>
    </section>
  );
}

function HoodRank() {
  const { reports } = useApp();
  const now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const rows = useMemo(() => {
    const o: Record<string, { done: number; open: number }> = {};
    reports.forEach(r => {
      const h = r.hood || ''; if (!h) return;
      const x = (o[h] ||= { done: 0, open: 0 });
      const fixed = r.hist.find(y => y.s === 'E zgjidhur');
      if (r.s === 'E zgjidhur' && fixed && fixed.ts >= m0) x.done++; else if (r.s !== 'E zgjidhur') x.open++;
    });
    return Object.entries(o).filter(([, v]) => v.done || v.open).sort((a, b) => b[1].done - a[1].done || a[1].open - b[1].open).slice(0, 6);
  }, [reports, m0]);
  if (!rows.length) return null;
  const MON = ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'];
  return (
    <div className="rank"><h2>Renditja e lagjeve · {MON[now.getMonth()]}</h2><p className="cnote">Problemet e zgjidhura këtë muaj dhe ato që presin ende.</p>
      <ol>{rows.map(([h, v], i) => <li key={h}><span className="rn">{i + 1}</span><b>{h}</b><span className="rv"><em>{v.done}</em> të zgjidhura</span><span className="ro">{v.open} në pritje</span></li>)}</ol>
    </div>
  );
}

export function Announcements() {
  const { anns, loaded, openPost } = useApp();
  const [c, setC] = useState('Të gjitha');
  const l = annSort(anns).filter(a => c === 'Të gjitha' || a.c === c);
  return (
    <section className="page">
      <PageHead crumb="Njoftime" title="Njoftime"><p>Ndërprerje të ujit dhe rrymës, punime në rrugë dhe vendime që prekin jetën e përditshme në qytet.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="pcta"><div><b>Ke një njoftim për qytetin?</b><p>Shpalle me llogarinë tënde. Shfaqet pasi ta kontrollojë administratori.</p></div><button className="btn b-pri" type="button" onClick={() => openPost('ann')}><Icon n="plus" />Shpall njoftim</button></div>
        <Chips list={['Të gjitha', ...Object.keys(CAT)]} cur={c} onPick={setC} label="Filtro njoftimet" />
        {!loaded ? <Spinner /> : <div className="alist two">{l.length ? l.map(a => <AnnItem key={a.id} a={a} />) : <p className="empty">{anns.length ? 'Nuk ka njoftime në këtë kategori.' : 'Ende nuk ka njoftime.'}</p>}</div>}
      </div>
    </section>
  );
}

export function Events() {
  const { evs, loaded, openPost } = useApp();
  const [c, setC] = useState('Të gjitha');
  const l = evs.filter(e => c === 'Të gjitha' || e.c === c);
  return (
    <section className="page">
      <PageHead crumb="Ngjarje" title="Ngjarje në qytet"><p>Koncerte, sport, panaire dhe aktivitete për të gjitha moshat. Ruaji ato që të interesojnë dhe komento.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="pcta"><div><b>Organizon një ngjarje?</b><p>Shpalle me llogarinë tënde. Shfaqet pasi ta kontrollojë administratori.</p></div><button className="btn b-pri" type="button" onClick={() => openPost('ev')}><Icon n="plus" />Shpall ngjarje</button></div>
        <Chips list={['Të gjitha', ...new Set(evs.map(e => e.c))]} cur={c} onPick={setC} label="Filtro ngjarjet" />
        {!loaded ? <Spinner /> : <div className="egrid">{l.length ? l.map(e => <EvCard key={e.id} e={e} />) : <p className="empty">Ende nuk ka ngjarje të planifikuara.</p>}</div>}
      </div>
    </section>
  );
}

export function Businesses() {
  const { requireAuth, setDlg } = useApp();
  const [c, setC] = useState('Të gjitha'), [q, setQ] = useState(''), [form, setForm] = useState(false);
  const [real, setReal] = useState<any[]>([]);
  useEffect(() => { supabase.from('businesses').select('*').eq('status', 'published').order('partner', { ascending: false }).order('created_at', { ascending: false }).limit(300).then(({ data }) => setReal(data || [])); }, []);
  const match = (n: string, cat: string, a: string, d: string) => (c === 'Të gjitha' || cat === c) && (!q || norm(`${n} ${cat} ${a} ${d}`).includes(norm(q.trim())));
  const rl = real.filter(b => match(b.name, b.category, b.address, b.description));
  const cats = ['Të gjitha', ...new Set(real.map(b => b.category).filter(Boolean))];
  return (
    <section className="page">
      <PageHead crumb="Bizneset" title="Udhëzuesi i bizneseve"><p>Gjej shpejt restorante, farmaci, mjeshtër dhe servise në Ferizaj. Partnerët shfaqen të parët.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="pcta"><div><b>Ke biznes në Ferizaj?</b><p>Regjistroje falas me foto, orar, menu dhe numër telefoni. Shfaqet pasi ta kontrollojë administratori.</p></div><button className="btn b-pri" type="button" onClick={() => requireAuth('Për të regjistruar biznesin duhet llogari.', () => setForm(true))}><Icon n="shop" />Regjistro biznesin</button></div>
        <div className="tools" style={{ marginTop: 0 }}>
          <div className="sbx" style={{ maxWidth: 480 }}><Icon n="search" /><label className="sr" htmlFor="bq">Kërko biznes</label><input id="bq" type="search" placeholder="Kërko sipas emrit ose shërbimit" autoComplete="off" value={q} onChange={e => setQ(e.target.value)} /></div>
          <span className="rcount" aria-live="polite" style={{ margin: 0 }}>{rl.length === 1 ? '1 biznes' : `${rl.length} biznese`}</span>
        </div>
        {cats.length > 2 && <Chips list={cats} cur={c} onPick={setC} label="Kategoritë e bizneseve" />}
        {rl.length > 0 && <div className="biz" style={{ marginBottom: 24 }}>{rl.map(b => <RealBizCard key={b.id} b={b} onOpen={() => setDlg({ k: 'rbiz', b })} />)}</div>}
        {!rl.length && <p className="empty">{real.length ? 'Nuk u gjet asnjë biznes. Provo një fjalë tjetër.' : 'Ende nuk ka biznese të regjistruara. Bëhu i pari: regjistroje biznesin tënd falas.'}</p>}
        <div className="join"><div><h3>Do më shumë klientë?</h3><p>Me paketat e sponsorizimit, biznesi yt del në krye, me shenjën «Partner» dhe në ballinë.</p></div><a className="btn b-pri" href="#sponsore">Shiko paketat</a></div>
      </div>
      {form && <BizForm onClose={() => setForm(false)} />}
    </section>
  );
}

function RealBizCard({ b, onOpen }: { b: any; onOpen: () => void }) {
  const o = b.hours ? openNow(b.hours) : null;
  return (
    <article className={`bc${b.partner ? ' p' : ''}`}>
      <button className="bimg" type="button" onClick={onOpen} aria-label={`Hap ${b.name}`}>{b.photos?.[0] ? <img src={b.photos[0]} alt="" loading="lazy" /> : <span className="ph0" style={{ ['--t' as string]: BC[b.category] || '#3d3d42' }}><Icon n="shop" /></span>}</button>
      <div className="bh"><span className="av" style={{ ['--c' as string]: BC[b.category] || '#3d3d42' }}>{b.name.split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase()}</span><div><h3>{b.name}</h3><small>{b.category}</small></div>{b.partner && <span className="pb">Partner</span>}</div>
      {b.description && <p>{b.description}</p>}
      <div className="meta">{b.address && <span><Icon n="pin" />{b.address}</span>}{b.hours && <span><Icon n="clock" />{b.hours}</span>}{o !== null && <span className={o ? 'op' : ''}>{o ? 'Hapur tani' : 'Mbyllur tani'}</span>}</div>
      <div className="rca"><button className="lnk" type="button" onClick={onOpen}><Icon n="eye" />Foto dhe detaje</button>{b.phone && <a className="lnk" href={`tel:${b.phone.replace(/[^\d+]/g, '')}`}><Icon n="phone" />Thirr</a>}{b.lat != null && <a className="lnk" href={`https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}`} target="_blank" rel="noopener"><Icon n="dir" />Si të shkoj</a>}</div>
    </article>
  );
}

const BCATS = ['Restorante', 'Kafene', 'Farmaci', 'Shëndetësi', 'Mjeshtër', 'Servise', 'Dyqane', 'Ushqim', 'Sport', 'Tjetër'];
function BizForm({ onClose }: { onClose: () => void }) {
  const [f, setF] = useState({ name: '', category: BCATS[0], description: '', address: '', phone: '', whatsapp: '', hours: '', menu: '' });
  const [ph, setPh] = useState<{ b: Blob; u: string }[]>([]);
  const [loc, setLoc] = useState<LL>(null);
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const up = (o: Partial<typeof f>) => setF(s => ({ ...s, ...o }));
  const add = async (fs: FileList) => { for (const fl of [...fs].slice(0, 4 - ph.length)) { try { const b = await shrink(fl); setPh(p => (p.length >= 4 ? p : [...p, { b, u: URL.createObjectURL(b) }])); } catch { /* */ } } };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.name.trim().length < 2 || (!f.phone.trim() && !f.whatsapp.trim())) return setErr('Plotëso emrin e biznesit dhe së paku një numër telefoni.');
    setBusy(true);
    try {
      const photos: string[] = []; for (const p of ph) photos.push(await uploadReportPhoto(p.b));
      const { error } = await supabase.from('businesses').insert({ ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()])), photos, lat: loc?.lat ?? null, lng: loc?.lng ?? null, status: 'pending', partner: false });
      if (error) throw error;
      onClose(); toast('Faleminderit! Biznesi shfaqet pasi ta miratojë administratori.');
    } catch { setErr('Nuk u dërgua. Provo përsëri.'); } finally { setBusy(false); }
  };
  return (
    <Modal className="mdl adlg" onClose={onClose} label="Regjistro biznesin"><div className="db">
      <h2>Regjistro biznesin tënd</h2><p className="dmeta" style={{ marginTop: -6 }}>Falas. Shfaqet pasi ta kontrollojë administratori.</p>
      <form onSubmit={save} noValidate>
        <div className="g2"><div className="f"><label htmlFor="bN">Emri i biznesit *</label><input id="bN" maxLength={120} value={f.name} onChange={e => up({ name: e.target.value })} /></div>
          <div className="f"><label htmlFor="bC">Kategoria</label><select id="bC" value={f.category} onChange={e => up({ category: e.target.value })}>{BCATS.map(x => <option key={x}>{x}</option>)}</select></div></div>
        <div className="f"><label htmlFor="bD">Përshkrimi</label><textarea id="bD" maxLength={600} placeholder="Çfarë ofron, çfarë të veçon…" value={f.description} onChange={e => up({ description: e.target.value })} /></div>
        <div className="g2"><div className="f"><label htmlFor="bA">Adresa</label><input id="bA" maxLength={160} value={f.address} onChange={e => up({ address: e.target.value })} /></div>
          <div className="f"><label htmlFor="bH">Orari</label><input id="bH" maxLength={60} placeholder="P.sh. 08:00–22:00" value={f.hours} onChange={e => up({ hours: e.target.value })} /></div></div>
        <div className="g2"><div className="f"><label htmlFor="bP">Telefoni *</label><input id="bP" type="tel" maxLength={40} placeholder="+383 4x xxx xxx" value={f.phone} onChange={e => up({ phone: e.target.value })} /></div>
          <div className="f"><label htmlFor="bW">WhatsApp</label><input id="bW" type="tel" maxLength={40} placeholder="+383 4x xxx xxx" value={f.whatsapp} onChange={e => up({ whatsapp: e.target.value })} /></div></div>
        <LocPick value={loc} onChange={setLoc} address={f.address} onAddress={a => up({ address: a })} />
        <div className="f"><label htmlFor="bM">Menuja ose shërbimet me çmime</label><textarea id="bM" maxLength={2000} placeholder={'P.sh.\nPica Margarita – 4,00 €\nKafe makiato – 0,80 €'} value={f.menu} onChange={e => up({ menu: e.target.value })} /></div>
        {ph.length < 4 && <label className="drop" style={{ marginBottom: 10 }}><input className="sr" type="file" accept="image/*" multiple onChange={e => { if (e.target.files) add(e.target.files); e.target.value = ''; }} /><span className="ic"><Icon n="cam" /></span><span><b>Shto foto ({ph.length}/4)</b>Fasada, brendësia, produktet</span></label>}
        <div className="thumbs">{ph.map((p, i) => <div className="th" key={p.u}><img src={p.u} alt="" /><button type="button" aria-label="Hiq foton" onClick={() => setPh(x => x.filter((_, k) => k !== i))}><Icon n="x" /></button></div>)}</div>
        <p className="err" role="alert">{err}</p>
        <button className="btn b-pri" type="submit" disabled={busy} style={{ width: '100%' }}>{busy ? 'Duke dërguar…' : 'Dërgo për miratim'}</button>
      </form>
    </div></Modal>
  );
}
