import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state';
import { Modal, Avatar } from './common';
import { Icon, GoogleG } from './Icon';
import { Comments } from './Comments';
import { StreetView } from './StreetView';
import { supabase } from '../lib/supabase';
import { CONFIG } from '../lib/config';
import { BIZ, BC, bizPh, openNow, RS, STEPS, rcat, CAT, ECOL } from '../lib/data';
import { pushSupported, isStandalone, getPrefs, subscribe, unsubscribe, TOPICS, type PushPrefs } from '../lib/push';
import { hoodKey } from '../lib/city';
import { fmtDT, fmt, isEmail, toast, iso, RM, shrink } from '../lib/util';
import { PhotoPick, phUpload, type Ph } from './PhotoPick';
import { renderGoogle } from '../lib/gis';
import { store } from '../lib/util';

/* ---------- galeria me rrëshqitje ---------- */
function Gallery({ photos, alt, onOpen, sample, empty }: { photos: string[]; alt: string; onOpen: (i: number) => void; sample?: boolean; empty?: React.ReactNode }) {
  const g = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const step = (d: number) => g.current?.scrollTo({ left: g.current.scrollLeft + d * g.current.clientWidth, behavior: RM ? 'auto' : 'smooth' });
  return (
    <div className="gwrap">
      <div className="gal" ref={g} onScroll={e => { const el = e.currentTarget; setI(Math.round(el.scrollLeft / el.clientWidth)); }}>
        {photos.length ? photos.map((u, k) => (
          <button key={k} className="gi" type="button" onClick={() => onOpen(k)} aria-label={`Hap foton ${k + 1} në madhësi të plotë`}><img src={u} alt={`${alt} ${k + 1}`} /></button>
        )) : empty}
      </div>
      {sample && <span className="smpl glass">Ilustrim shembull</span>}
      {photos.length > 1 && (
        <div className="gnav">
          <button className="glass" type="button" onClick={() => step(-1)} aria-label="Foto e mëparshme"><Icon n="left" /></button>
          <span className="gcnt glass">{i + 1} / {photos.length}</span>
          <button className="glass" type="button" onClick={() => step(1)} aria-label="Foto tjetër"><Icon n="right" /></button>
        </div>
      )}
    </div>
  );
}

function ReportDialog({ id }: { id: string }) {
  const { reports, setDlg, openLightbox, focusRep, openSV } = useApp();
  const r = reports.find(x => x.id === id);
  if (!r) return null;
  const k = rcat(r.c);
  return (
    <Modal onClose={() => setDlg(null)} label={r.t}>
      <Gallery photos={r.photos} alt="Foto e raportimit" onOpen={i => openLightbox(r.photos, i)}
        empty={<div className="gph" style={{ ['--t' as string]: k.t }}><Icon n={k.i} /><span>Ky raportim nuk ka foto</span></div>} />
      <div className="db">
        <div className="dh"><span className="st" style={{ ['--c' as string]: RS[r.s] }}>{r.s}</span><small>{r.id}{r.v === 'pending' ? ' · Në verifikim' : ''}</small></div>
        <h2>{r.t}</h2>
        <p className="dmeta">{r.c} · {r.l} · {fmtDT(r.ts)}</p>
        {r.d && <p>{r.d}</p>}
        <ol className="tl" aria-label="Statusi i raportimit">
          {STEPS.map(s => { const h = r.hist.find(x => x.s === s); return <li key={s} className={h ? 'on' : ''} style={{ ['--c' as string]: RS[s] }}><b>{s}</b><small>{h ? fmtDT(h.ts) : 'Në pritje'}</small></li>; })}
        </ol>
        {r.lng != null && (
          <div className="dacts">
            <button className="btn b-pri" type="button" onClick={() => focusRep(r.id)}><Icon n="layers" />Shiko në hartën 3D</button>
            <button className="btn b-soft" type="button" onClick={() => openSV(r.lat!, r.lng!, r.t)}><Icon n="sv" />Street View</button>
          </div>
        )}
        <Comments type="report" id={r.dbid} />
      </div>
    </Modal>
  );
}

function BizDialog({ i }: { i: number }) {
  const { setDlg, openLightbox, openSV } = useApp();
  const b = BIZ[i]; const ph = bizPh(i); const o = openNow(b.h);
  return (
    <Modal onClose={() => setDlg(null)} label={b.n}>
      <Gallery photos={ph} alt={`Foto e ${b.n}`} onOpen={k => openLightbox(ph, k)} sample />
      <div className="db">
        <div className="dh"><span className="tag" style={{ ['--c' as string]: BC[b.c] }}>{b.c}</span>{b.p ? <span className="pb" style={{ marginLeft: 0 }}>Partner</span> : null}<small className={o ? 'op' : ''}>{o === null ? '' : o ? 'Hapur tani' : 'Mbyllur tani'}</small></div>
        <h2>{b.n}</h2><p>{b.d}</p>
        <ul className="binfo">
          <li><Icon n="pin" /><span><small>Zona</small><b>{b.a}</b></span></li>
          <li><Icon n="clock" /><span><small>Orari</small><b>{b.h === '0–24' ? '24 orë' : b.h}</b></span></li>
        </ul>
        {b.lat != null && (
          <div className="dacts">
            <a className="btn b-pri" href={`https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}`} target="_blank" rel="noopener"><Icon n="dir" />Si të shkoj</a>
            <button className="btn b-soft" type="button" onClick={() => openSV(b.lat!, b.lng!, b.n)}><Icon n="sv" />Street View</button>
          </div>
        )}
        <p className="smplnote" style={{ marginTop: 4 }}>Fotot dhe vendndodhjet e bizneseve janë shembull derisa bizneset të regjistrohen.</p>
      </div>
    </Modal>
  );
}

function Lightbox({ list, i0 }: { list: string[]; i0: number }) {
  const { setDlg } = useApp();
  const [i, setI] = useState(i0);
  const st = (d: number) => setI(x => (x + d + list.length) % list.length);
  return (
    <Modal className="lb" label="Foto në madhësi të plotë" onClose={() => setDlg(null)} closeBtn={false}>
      <div className="lbw" onClick={e => { if (e.target === e.currentTarget) setDlg(null); }} onKeyDown={e => { if (e.key === 'ArrowLeft') st(-1); else if (e.key === 'ArrowRight') st(1); }}>
        <img id="lbImg" src={list[i]} alt="Foto" />
        <button className="lbb" type="button" id="lbX" aria-label="Mbyll" onClick={() => setDlg(null)}><Icon n="x" /></button>
        {list.length > 1 && <><button className="lbb" type="button" id="lbP" aria-label="Foto e mëparshme" onClick={() => st(-1)}><Icon n="left" /></button><button className="lbb" type="button" id="lbN" aria-label="Foto tjetër" onClick={() => st(1)}><Icon n="right" /></button><span id="lbCnt">{i + 1} / {list.length}</span></>}
      </div>
    </Modal>
  );
}

function SvDialog({ lat, lng, title }: { lat: number; lng: number; title?: string }) {
  const { setDlg } = useApp();
  return (
    <Modal onClose={() => setDlg(null)} label="Street View">
      <div style={{ position: 'relative', height: 'min(70vh,560px)', background: '#0b1020' }}><StreetView lat={lat} lng={lng} /></div>
      <div className="db" style={{ paddingBlock: '16px 20px' }}><h2 style={{ fontSize: 22 }}>{title || 'Street View'}</h2><p className="dmeta">Lëviz me gisht ose me shigjetat në rrugë.</p></div>
    </Modal>
  );
}

function DetailDialog({ kind, id }: { kind: 'ann' | 'ev'; id: number }) {
  const { setDlg, annRows, evRows } = useApp();
  const x: any = (kind === 'ann' ? annRows : evRows).find(y => y.id === id);
  if (!x) return null;
  const col = kind === 'ann' ? CAT[x.category] : ECOL[x.category];
  const when = kind === 'ann' ? `${fmt(new Date(x.starts + 'T00:00'))}${x.ends && x.ends !== x.starts ? ' – ' + fmt(new Date(x.ends + 'T00:00')) : ''}` : fmt(new Date(x.date + 'T00:00'));
  return (
    <Modal className="mdl adlg" onClose={() => setDlg(null)} label={x.title}>
      <div className="db">
        <div className="dh"><span className="tag" style={{ ['--c' as string]: col || '#6b6a70' }}>{x.category}</span><small>{kind === 'ann' ? 'Njoftim' : 'Ngjarje'}</small></div>
        {x.photo && <img className="dphoto" src={x.photo} alt="" />}
        <h2>{x.title}</h2>
        <p className="dmeta">{when}{x.hours ? ' · ' + x.hours : ''}{x.place ? ' · ' + x.place : ''}{x.author_name ? ' · nga ' + x.author_name : ''}</p>
        {x.body && <p style={{ whiteSpace: 'pre-wrap' }}>{x.body}</p>}
        <Comments type={kind === 'ann' ? 'announcement' : 'event'} id={x.id} />
      </div>
    </Modal>
  );
}

/* ---------- postimi i qytetarëve ---------- */
function PostDialog({ kind: k0 }: { kind: 'ann' | 'ev' }) {
  const { setDlg, profile, user } = useApp();
  const [k, setK] = useState(k0);
  const [f, setF] = useState({ cat: '', t: '', b: '', d1: '', d2: '', place: '', h: '' });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [ph, setPh] = useState<Ph>(null);
  const cats = Object.keys(k === 'ann' ? CAT : ECOL);
  const up = (o: Partial<typeof f>) => setF(s => ({ ...s, ...o }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (f.t.trim().length < 4 || !f.d1) return setErr(k === 'ann' ? 'Plotëso titullin dhe datën e fillimit.' : 'Plotëso titullin dhe datën.');
    if (k === 'ann' && f.d2 && f.d2 < f.d1) return setErr('Data e mbarimit duhet të jetë pas fillimit.');
    const x: any = { category: f.cat || cats[0], title: f.t.trim(), body: f.b.trim(), hours: f.h.trim(), status: 'pending', author_name: (profile?.full_name || profile?.username || user?.email?.split('@')[0] || 'Qytetar').slice(0, 80) };
    if (k === 'ann') { x.starts = f.d1; x.ends = f.d2 || null; } else { x.date = f.d1; x.place = f.place.trim(); }
    setBusy(true);
    try { x.photo = await phUpload(ph); } catch { setBusy(false); return setErr('Fotoja nuk u ngarkua. Provo një foto tjetër.'); }
    const { error } = await supabase.from(k === 'ann' ? 'announcements' : 'events').insert(x);
    setBusy(false);
    if (error) return setErr('Postimi nuk u dërgua. Provo përsëri.');
    setDlg(null); toast('Faleminderit! Postimi u dërgua dhe shfaqet pasi ta miratojë administratori.');
  };
  return (
    <Modal className="mdl adlg" onClose={() => setDlg(null)} label="Shpall">
      <div className="db">
        <h2>{k === 'ann' ? 'Shpall njoftim' : 'Shpall ngjarje'}</h2>
        <p className="dmeta" style={{ marginTop: -6 }}>Postimi shfaqet në faqe pasi ta kontrollojë administratori.</p>
        <div className="tabs" role="tablist" aria-label="Lloji i postimit">
          <button type="button" role="tab" aria-selected={k === 'ann'} onClick={() => { setK('ann'); up({ cat: '' }); }}>Njoftim</button>
          <button type="button" role="tab" aria-selected={k === 'ev'} onClick={() => { setK('ev'); up({ cat: '' }); }}>Ngjarje</button>
        </div>
        <form onSubmit={submit} noValidate>
          <div className="g2">
            <div className="f"><label htmlFor="pCat">Kategoria</label><select id="pCat" value={f.cat || cats[0]} onChange={e => up({ cat: e.target.value })}>{cats.map(c => <option key={c}>{c}</option>)}</select></div>
            <div className="f"><label htmlFor="pD1">{k === 'ann' ? 'Fillon *' : 'Data *'}</label><input type="date" id="pD1" min={iso(new Date())} value={f.d1} onChange={e => up({ d1: e.target.value })} /></div>
          </div>
          <div className="f"><label htmlFor="pTitle">Titulli *</label><input id="pTitle" maxLength={140} value={f.t} onChange={e => up({ t: e.target.value })} /></div>
          <div className="f"><label htmlFor="pBody">Përshkrimi</label><textarea id="pBody" maxLength={600} value={f.b} onChange={e => up({ b: e.target.value })} /></div>
          <div className="g2">
            {k === 'ann'
              ? <div className="f"><label htmlFor="pD2">Mbaron</label><input type="date" id="pD2" value={f.d2} onChange={e => up({ d2: e.target.value })} /></div>
              : <div className="f"><label htmlFor="pPlace">Vendi</label><input id="pPlace" maxLength={120} placeholder="P.sh. Sheshi i qytetit" value={f.place} onChange={e => up({ place: e.target.value })} /></div>}
            <div className="f"><label htmlFor="pHours">Ora / orari</label><input id="pHours" maxLength={40} placeholder="P.sh. 19:30" value={f.h} onChange={e => up({ h: e.target.value })} /></div>
          </div>
          <PhotoPick value={ph} onChange={setPh} label="Foto (opsionale)" hint={k === 'ann' ? 'P.sh. vendi i punimeve ose posteri' : 'P.sh. posteri i ngjarjes'} />
          <p className="err" role="alert">{err}</p>
          <button className="btn b-pri" type="submit" disabled={busy} style={{ width: '100%', marginTop: 4 }}>{busy ? 'Duke dërguar…' : 'Dërgo për miratim'}</button>
        </form>
      </div>
    </Modal>
  );
}

/* ---------- hyrja / regjistrimi ---------- */
const RET = () => location.origin + location.pathname;
function AuthDialog({ why, mode: m0 }: { why?: string; mode?: 'in' | 'up' | 'recover' }) {
  const { setDlg } = useApp();
  const [mode, setMode] = useState<'in' | 'up' | 'recover'>(m0 || 'in');
  const [g, setG] = useState(false);
  const [f, setF] = useState({ name: '', email: '', pass: '' });
  const [terms, setTerms] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch(`${CONFIG.supabaseUrl}/auth/v1/settings`, { headers: { apikey: CONFIG.supabaseKey } })
      .then(r => r.json()).then(s => setG(!!s?.external?.google)).catch(() => {});
  }, []);
  const up = (o: Partial<typeof f>) => setF(s => ({ ...s, ...o }));
  const [gBusy, setGBusy] = useState(false);
  /* butoni zyrtar i Google (popup te ferizaj.digital); nëse nuk ngarkohet, mbetet butoni ynë me ridrejtim */
  const gEl = useRef<HTMLDivElement>(null), [gis, setGis] = useState(false);
  const modeRef = useRef(mode); modeRef.current = mode;
  useEffect(() => {
    if (!g || mode === 'recover' || !gEl.current) return;
    let dead = false;
    renderGoogle(gEl.current, async (token, nonce) => {
      setGBusy(true); setErr('');
      if (modeRef.current === 'up') store.set('fd-terms-pending', new Date().toISOString());
      const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token, nonce });
      setGBusy(false);
      if (error) { store.del('fd-terms-pending'); setErr('Hyrja me Google nuk u krye. Provo përsëri.'); return; }
      setDlg(null); toast('U kyçe me Google.');
    }, mode === 'up' ? 'signup_with' : 'continue_with').then(() => { if (!dead) setGis(true); }, () => { if (!dead) setGis(false); });
    return () => { dead = true; };
  }, [g, mode]); // eslint-disable-line
  const google = async () => {
    if (gBusy) return;
    if (mode === 'up' && !terms) return setErr('Për të krijuar llogari duhet të pranosh Kushtet dhe Politikën e privatësisë.');
    setGBusy(true); setErr('');
    if (mode === 'up') store.set('fd-terms-pending', new Date().toISOString());
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: RET(), queryParams: { prompt: 'select_account' } } });
    if (error) { setErr('Hyrja me Google nuk u hap. Provo përsëri.'); setGBusy(false); }
    else setTimeout(() => setGBusy(false), 8000);
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setMsg('');
    if (mode === 'recover') {
      if (f.pass.length < 8) return setErr('Fjalëkalimi duhet të ketë së paku 8 shenja.');
      setBusy(true); const { error } = await supabase.auth.updateUser({ password: f.pass }); setBusy(false);
      if (error) return setErr('Fjalëkalimi nuk u ndryshua. Kërko linkun përsëri.');
      toast('Fjalëkalimi u ndryshua.'); setDlg(null); return;
    }
    if (!isEmail(f.email.trim())) return setErr('Shkruaj një email të saktë.');
    if (mode === 'up' && f.name.trim().length < 2) return setErr('Shkruaj emrin dhe mbiemrin.');
    if (mode === 'up' && f.pass.length < 8) return setErr('Fjalëkalimi duhet të ketë së paku 8 shenja.');
    if (mode === 'up' && !terms) return setErr('Për të krijuar llogari duhet të pranosh Kushtet dhe Politikën e privatësisë.');
    if (!f.pass) return setErr('Shkruaj fjalëkalimin.');
    setBusy(true);
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.pass });
        if (error) return setErr(/confirm/i.test(error.message) ? 'Llogaria ende nuk është konfirmuar. Hape email-in që të dërguam dhe kliko linkun.' : 'Email-i ose fjalëkalimi nuk është i saktë.');
        setDlg(null); toast('U kyçe me sukses.');
      } else {
        const { data, error } = await supabase.auth.signUp({ email: f.email.trim(), password: f.pass, options: { data: { full_name: f.name.trim(), terms_accepted_at: new Date().toISOString() }, emailRedirectTo: RET() } });
        if (error) return setErr(/registered|exists/i.test(error.message) ? 'Ky email ka tashmë llogari. Zgjidh “Hyr”.' : /weak|password/i.test(error.message) ? 'Fjalëkalimi është shumë i dobët. Përdor shkronja dhe numra.' : /rate/i.test(error.message) ? 'Shumë kërkesa për momentin. Provo pas pak minutash.' : 'Llogaria nuk u krijua. Provo përsëri.');
        if (data.session) { setDlg(null); toast('Llogaria u krijua. Mirë se erdhe!'); }
        else if (data.user && data.user.identities && !data.user.identities.length) setErr('Ky email ka tashmë llogari. Zgjidh “Hyr”.');
        else setMsg(`Të dërguam një email te ${f.email.trim()}. Hape dhe kliko linkun për ta aktivizuar llogarinë.`);
      }
    } finally { setBusy(false); up({ pass: '' }); }
  };
  const forgot = async () => {
    setErr(''); setMsg('');
    if (!isEmail(f.email.trim())) return setErr('Shkruaj email-in tënd më sipër, pastaj kliko përsëri.');
    await supabase.auth.resetPasswordForEmail(f.email.trim(), { redirectTo: RET() });
    setMsg('Nëse ky email ka llogari, të dërguam linkun për fjalëkalim të ri.');
  };
  return (
    <Modal className="mdl adlg" onClose={() => setDlg(null)} label="Llogaria">
      <div className="db">
        {mode === 'recover' ? <h2>Vendos fjalëkalim të ri</h2> : <>
          <h2>{mode === 'up' ? 'Krijo llogari' : 'Hyr në llogari'}</h2>
          <p className="dmeta">{why || 'Me llogari mund të shpallësh njoftime e ngjarje, të komentosh, të shtosh shokë dhe të shkruash mesazhe. Problemet në rrugë i lajmëron edhe pa llogari.'}</p>
          {g && <>
            <div className="gisw" hidden={!gis}>
              <div ref={gEl} className="gis" />
              {mode === 'up' && !terms && <button className="gisblock" type="button" aria-label="Vazhdo me Google" onClick={() => setErr('Për të krijuar llogari me Google, prano më parë Kushtet dhe Politikën e privatësisë më poshtë.')} />}
              {gBusy && <div className="gisbusy">Duke hyrë…</div>}
            </div>
            {!gis && <button className="btn gbtn" type="button" onClick={google} disabled={gBusy}><GoogleG />{gBusy ? 'Duke hapur Google…' : 'Vazhdo me Google'}</button>}
            <div className="orl">ose me email</div></>}
          <div className="tabs" role="tablist" aria-label="Hyr ose regjistrohu">
            <button type="button" role="tab" aria-selected={mode === 'in'} onClick={() => { setMode('in'); setErr(''); setMsg(''); }}>Hyr</button>
            <button type="button" role="tab" aria-selected={mode === 'up'} onClick={() => { setMode('up'); setErr(''); setMsg(''); }}>Krijo llogari</button>
          </div>
        </>}
        <form onSubmit={submit} noValidate>
          {mode === 'up' && <div className="f"><label htmlFor="accName">Emri dhe mbiemri</label><input id="accName" autoComplete="name" maxLength={80} value={f.name} onChange={e => up({ name: e.target.value })} /></div>}
          {mode !== 'recover' && <div className="f"><label htmlFor="accEmail">Email</label><input id="accEmail" type="email" autoComplete="email" inputMode="email" value={f.email} onChange={e => up({ email: e.target.value })} /></div>}
          <div className="f"><label htmlFor="accPass">{mode === 'recover' ? 'Fjalëkalimi i ri (së paku 8 shenja)' : mode === 'up' ? 'Fjalëkalimi (së paku 8 shenja)' : 'Fjalëkalimi'}</label><div className="pwf"><input id="accPass" type={showPw ? 'text' : 'password'} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={f.pass} onChange={e => up({ pass: e.target.value })} /><button type="button" className="pweye" aria-label={showPw ? 'Fshih fjalëkalimin' : 'Shfaq fjalëkalimin'} aria-pressed={showPw} aria-controls="accPass" onClick={() => setShowPw(s => !s)}><Icon n={showPw ? 'eyeoff' : 'eye'} /></button></div></div>
          {mode === 'up' && <label className="terms"><input type="checkbox" checked={terms} onChange={e => { setTerms(e.target.checked); setErr(''); }} /><span>Kam lexuar dhe pranoj <a href="/kushtet.html" target="_blank" rel="noopener">Kushtet e përdorimit</a> dhe <a href="/privatesia.html" target="_blank" rel="noopener">Politikën e privatësisë</a>.</span></label>}
          <p className="err" role="alert">{err}</p><p className="okm" role="status">{msg}</p>
          <button className="btn b-pri" type="submit" disabled={busy} style={{ width: '100%', marginTop: 4 }}>{busy ? 'Një moment…' : mode === 'up' ? 'Krijo llogarinë' : mode === 'recover' ? 'Ruaj fjalëkalimin' : 'Hyr'}</button>
          {mode === 'in' && <p style={{ margin: '12px 0 0', textAlign: 'center' }}><button className="lnk" type="button" onClick={forgot}>Harrove fjalëkalimin?</button></p>}
        </form>
        {mode === 'in' && <p className="cnote" style={{ fontSize: 12.5 }}>Llogari e re? Zgjidh «Krijo llogari» dhe prano <a href="/kushtet.html" target="_blank" rel="noopener">Kushtet</a>.</p>}
      </div>
    </Modal>
  );
}

/* ---------- ndryshimi i profilit ---------- */
function EditProfile() {
  const { setDlg, profile, user, refreshProfile } = useApp();
  const [f, setF] = useState({ full_name: profile?.full_name || '', username: profile?.username || '', neighborhood: profile?.neighborhood || '', bio: profile?.bio || '' });
  const [av, setAv] = useState<string | null>(profile?.avatar_url || null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const up = (o: Partial<typeof f>) => setF(s => ({ ...s, ...o }));
  if (!profile || !user) return null;
  const pickAv = async (file?: File) => {
    if (!file) return;
    try {
      setBusy(true);
      const b = await shrink(file, 512, .85);
      const path = `${user.id}/avatar-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from('avatars').upload(path, b, { contentType: 'image/jpeg', upsert: true });
      if (error) throw error;
      setAv(supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl);
    } catch { toast('Fotoja nuk u ngarkua. Provo një foto tjetër.'); } finally { setBusy(false); }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    const un = f.username.trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,24}$/.test(un)) return setErr('Emri i përdoruesit: 3–24 shkronja latine, numra, pikë ose _.');
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ full_name: f.full_name.trim().slice(0, 80), username: un, neighborhood: f.neighborhood.trim().slice(0, 60), bio: f.bio.trim().slice(0, 300), avatar_url: av }).eq('id', user.id);
    setBusy(false);
    if (error) return setErr(/duplicate|unique/i.test(error.message) ? 'Ky emër përdoruesi është i zënë. Zgjidh një tjetër.' : 'Profili nuk u ruajt. Provo përsëri.');
    await refreshProfile(); setDlg(null); toast('Profili u ruajt.');
    if (location.hash.startsWith('#profili')) location.hash = 'profili/' + un;
  };
  return (
    <Modal className="mdl adlg" onClose={() => setDlg(null)} label="Ndrysho profilin">
      <div className="db">
        <h2>Ndrysho profilin</h2>
        <form onSubmit={save} noValidate>
          <div className="avedit">
            <Avatar name={f.full_name || f.username} url={av} size={120} id={user.id} />
            <div style={{ display: 'grid', gap: 8 }}>
              <label className="btn b-soft" style={{ cursor: 'pointer' }}><Icon n="cam" />Ndrysho foton<input className="sr" type="file" accept="image/*" onChange={e => pickAv(e.target.files?.[0])} /></label>
              {av && <button className="lnk nob" type="button" onClick={() => setAv(null)}>Hiq foton</button>}
            </div>
          </div>
          <div className="f"><label htmlFor="eName">Emri dhe mbiemri</label><input id="eName" maxLength={80} value={f.full_name} onChange={e => up({ full_name: e.target.value })} /></div>
          <div className="f"><label htmlFor="eUser">Emri i përdoruesit</label><input id="eUser" maxLength={24} value={f.username} onChange={e => up({ username: e.target.value.toLowerCase() })} /></div>
          <div className="f"><label htmlFor="eHood">Lagjja</label><input id="eHood" maxLength={60} placeholder="P.sh. Qendër, Dardania…" value={f.neighborhood} onChange={e => up({ neighborhood: e.target.value })} /></div>
          <div className="f"><label htmlFor="eBio">Rreth meje</label><textarea id="eBio" maxLength={300} value={f.bio} onChange={e => up({ bio: e.target.value })} /></div>
          <p className="err" role="alert">{err}</p>
          <button className="btn b-pri" type="submit" disabled={busy} style={{ width: '100%' }}>{busy ? 'Një moment…' : 'Ruaj profilin'}</button>
        </form>
      </div>
    </Modal>
  );
}

function RealBizDialog({ b }: { b: any }) {
  const { setDlg, openLightbox, openSV } = useApp();
  const ph: string[] = b.photos || [];
  const wa = (b.whatsapp || '').replace(/[^\d]/g, '').replace(/^0/, '383');
  return (
    <Modal onClose={() => setDlg(null)} label={b.name}>
      <Gallery photos={ph} alt={`Foto e ${b.name}`} onOpen={k => openLightbox(ph, k)} empty={<div className="gph" style={{ ['--t' as string]: BC[b.category] || '#3d3d42' }}><Icon n="shop" /><span>{b.name}</span></div>} />
      <div className="db">
        <div className="dh"><span className="tag" style={{ ['--c' as string]: BC[b.category] || '#3d3d42' }}>{b.category}</span>{b.partner && <span className="pb" style={{ marginLeft: 0 }}>Partner</span>}{b.hours && (() => { const o = openNow(b.hours); return o === null ? null : <small className={o ? 'op' : ''}>{o ? 'Hapur tani' : 'Mbyllur tani'}</small>; })()}</div>
        <h2>{b.name}</h2>{b.description && <p>{b.description}</p>}
        <ul className="binfo">
          {b.address && <li><Icon n="pin" /><span><small>Adresa</small><b>{b.address}</b></span></li>}
          {b.hours && <li><Icon n="clock" /><span><small>Orari</small><b>{b.hours}</b></span></li>}
        </ul>
        {b.menu && <div className="menu"><h3>Menuja dhe çmimet</h3><pre>{b.menu}</pre></div>}
        <div className="dacts">
          {b.phone && <a className="btn b-pri" href={`tel:${b.phone.replace(/[^\d+]/g, '')}`}><Icon n="phone" />Thirr</a>}
          {wa && <a className="btn b-soft" href={`https://wa.me/${wa}`} target="_blank" rel="noopener"><Icon n="send" />WhatsApp</a>}
          {b.lat != null && <a className="btn b-soft" href={`https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}`} target="_blank" rel="noopener"><Icon n="dir" />Si të shkoj</a>}
          {b.lat != null && <button className="btn b-soft" type="button" onClick={() => openSV(b.lat, b.lng, b.name)}><Icon n="sv" />Street View</button>}
        </div>
      </div>
    </Modal>
  );
}

/** Cilësimet e njoftimeve (si te aplikacionet): ndize/fike dhe zgjidh kategoritë. */
function NotifyDialog(_: { reportId?: number }) {
  const { setDlg } = useApp();
  const [p, setP] = useState<PushPrefs>(() => getPrefs());
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent), sup = pushSupported(), alone = isStandalone();
  const perm = sup ? Notification.permission : 'default';
  const save = async (next: PushPrefs) => {
    setErr(''); setBusy(true);
    try {
      if (next.on) { await subscribe(next.topics); toast('Cilësimet u ruajtën.'); }
      else { await unsubscribe(); toast('Njoftimet u fikën.'); }
      setP(getPrefs());
    } catch (e: any) {
      setErr(e?.message === 'denied' ? 'Leja për njoftime është e bllokuar në shfletues. Hape ikonën e drynit pranë adresës → Njoftimet → Lejo, pastaj provo përsëri.' : 'Nuk u ruajt. Provo përsëri pas pak.');
    } finally { setBusy(false); }
  };
  const tog = (t: string) => { const topics = p.topics.includes(t) ? p.topics.filter(x => x !== t) : [...p.topics, t]; const n = { ...p, topics }; setP(n); if (p.on) save(n); };
  return (
    <Modal className="mdl adlg" onClose={() => setDlg(null)} label="Cilësimet e njoftimeve"><div className="db">
      <h2>Cilësimet e njoftimeve</h2>
      {ios && !alone ? (
        <div className="notice"><Icon n="info" /><span>Në iPhone, njoftimet punojnë kur faqja shtohet në ekran: <b>Shpërndaj</b> → <b>Shto në ekranin bazë</b>, pastaj hape Ferizaj Digital nga ikona.</span></div>
      ) : !sup ? <div className="notice"><Icon n="info" /><span>Ky shfletues nuk i mbështet njoftimet. Provo me Chrome ose Safari të përditësuar.</span></div> : <>
        <label className="tgl big"><input type="checkbox" checked={p.on} disabled={busy} onChange={e => save({ ...p, on: e.target.checked })} /><span><b>Njoftimet në këtë pajisje</b><small>{p.on ? 'Aktive' : perm === 'denied' ? 'Të bllokuara në shfletues' : 'Të fikura'}</small></span></label>
        <div className={`ntop${p.on ? '' : ' off'}`}>
          {TOPICS.map(([k, l, d]) => <label key={k} className="tgl"><input type="checkbox" checked={p.topics.includes(k)} disabled={!p.on || busy} onChange={() => tog(k)} /><span><b>{l}</b><small>{d}</small></span></label>)}
        </div>
        <p className="err" role="alert">{err}</p>
      </>}
    </div></Modal>
  );
}

export function Dialogs() {
  const { dlgStack } = useApp();
  return <>{dlgStack.map((d, n) => {
    if (!d) return null;
    const key = d.k + n;
    switch (d.k) {
      case 'report': return <ReportDialog key={key} id={d.id} />;
      case 'biz': return <BizDialog key={key} i={d.i} />;
      case 'lb': return <Lightbox key={key} list={d.list} i0={d.i} />;
      case 'sv': return <SvDialog key={key} lat={d.lat} lng={d.lng} title={d.title} />;
      case 'detail': return <DetailDialog key={key} kind={d.kind} id={d.id} />;
      case 'post': return <PostDialog key={key} kind={d.kind} />;
      case 'auth': return <AuthDialog key={key} why={d.why} mode={d.mode} />;
      case 'editProfile': return <EditProfile key={key} />;
      case 'rbiz': return <RealBizDialog key={key} b={d.b} />;
      case 'notify': return <NotifyDialog key={key} reportId={d.reportId} />;
    }
    return null;
  })}</>;
}
