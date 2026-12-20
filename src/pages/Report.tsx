import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state';
import { PageHead } from '../components/common';
import { Icon } from '../components/Icon';
import { Thumb } from '../components/cards';
import { StreetView } from '../components/StreetView';
import { CONFIG } from '../lib/config';
import { makeMap, prep3D, setSat, loadML, inBounds } from '../lib/maps';
import { photon, nomSearch, lookupGeo, reverse, longestLine, gbox, showSel, type Place } from '../lib/geo';
import { RCAT } from '../lib/data';
import { supabase } from '../lib/supabase';
import { fromRow, uploadReportPhoto } from '../lib/db';
import { followReport } from '../lib/push';
import { RM, toast, rel, shrink, distKm, isIOS, inFrame } from '../lib/util';

const PIN_SVG = '<svg viewBox="0 0 34 44" aria-hidden="true"><path d="M17 42s14-13.4 14-24.5A14 14 0 0 0 3 17.5C3 28.6 17 42 17 42z" fill="#141416" stroke="#fff" stroke-width="3"/><circle cx="17" cy="17" r="5.5" fill="#b08d57"/></svg>';

export default function Report() {
  const { reports, setReports, openReport, focusRep, pendingPin, setDlg } = useApp();
  const mapEl = useRef<HTMLDivElement>(null), map = useRef<any>(null), mk = useRef<any>(null), top = useRef<HTMLDivElement>(null);
  const [mapSt, setMapSt] = useState<'load' | 'ok' | 'fail'>('load');
  const [tab, setTab] = useState<'map' | 'sv'>('map');
  const [sat, setSatS] = useState(true);
  const [pin, setPinS] = useState<{ lng: number; lat: number; acc?: number } | null>(null);
  const [loc, setLoc] = useState(''); const autoLoc = useRef(true); const hood = useRef('');
  const [follow, setFollow] = useState(false);
  const [ac, setAc] = useState<{ open: boolean; hits: Place[]; act: number; msg?: string }>({ open: false, hits: [], act: 0 });
  const [cat, setCat] = useState(RCAT[0].k);
  const [desc, setDesc] = useState('');
  const [photos, setPhotos] = useState<{ b: Blob; u: string }[]>([]);
  const [name, setName] = useState(''); const [tel, setTel] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [gps, setGps] = useState<{ busy: boolean; help?: [string, string] }>({ busy: false });
  const [done, setDone] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  /* pini */
  const setPin = async (lng: number, lat: number, src: string, acc?: number) => {
    setPinS({ lng, lat, acc });
    const m = map.current;
    if (m) {
      const ml = await loadML();
      if (!mk.current) {
        const el = document.createElement('div'); el.style.cssText = 'width:34px;height:44px;cursor:grab;filter:drop-shadow(0 4px 6px rgb(0 0 0/.35))'; el.innerHTML = PIN_SVG;
        mk.current = new ml.Marker({ element: el, draggable: true, anchor: 'bottom' }).setLngLat([lng, lat]).addTo(m);
        mk.current.on('dragend', () => { const q = mk.current.getLngLat(); setPin(q.lng, q.lat, 'drag'); });
      } else mk.current.setLngLat([lng, lat]);
      if (!['map', 'drag', 'search'].includes(src)) m.flyTo({ center: [lng, lat], zoom: Math.max(m.getZoom(), 17.2), duration: RM ? 0 : 1000 });
    }
    reverse(lat, lng).then(s => { hood.current = s.hood; if (s.label && autoLoc.current) setLoc(s.label); }).catch(() => {});
    if (src === 'sv') { toast('Pini u vendos nga Street View.'); setTab('map'); }
  };

  useEffect(() => {
    let dead = false;
    makeMap(mapEl.current!, { zoom: 16, pitch: 45, bearing: 0, maxPitch: 70 }).then(async m => {
      if (dead) { m.remove(); return; }
      const ml = await loadML(); map.current = m; prep3D(m);
      m.addControl(new ml.NavigationControl({ visualizePitch: true }), 'top-right');
      m.on('click', (e: any) => setPin(e.lngLat.lng, e.lngLat.lat, 'map'));
      setMapSt('ok');
      const p = pendingPin.current; pendingPin.current = null; if (p) setPin(p.lng, p.lat, 'ext');
    }, () => setMapSt('fail'));
    return () => { dead = true; try { map.current?.remove(); } catch { /* */ } map.current = null; mk.current = null; };
  }, []); // eslint-disable-line
  useEffect(() => { if (tab === 'map' && map.current) requestAnimationFrame(() => map.current?.resize()); }, [tab]);

  /* kërkimi i rrugëve */
  const acN = useRef(0);
  useEffect(() => {
    const v = loc.trim(); if (autoLoc.current || v.length < 3) { setAc(a => ({ ...a, open: false })); return; }
    const id = ++acN.current;
    const t = setTimeout(() => photon(v).then(hits => { if (id === acN.current) setAc({ open: true, hits, act: 0 }); }).catch(() => { if (id === acN.current) setAc({ open: true, hits: [], act: 0, msg: 'Kërkimi nuk u krye. Vendose pinin në hartë.' }); }), 350);
    return () => clearTimeout(t);
  }, [loc]);
  const choose = async (x: Place) => {
    setAc({ open: false, hits: [], act: 0 }); autoLoc.current = false; setLoc(x.label + (x.sub && x.sub !== 'Ferizaj' ? ', ' + x.sub : ''));
    let geo = x.geo || null;
    if (!geo && x.street && x.osm) geo = await lookupGeo(x.osm).catch(() => null);
    const shape = geo && geo.type !== 'Point' ? geo : null, line = longestLine(shape);
    const pt = line && line.length ? line[Math.floor(line.length / 2)] : [x.lng, x.lat];
    await setPin(pt[0], pt[1], 'search');
    const m = map.current;
    if (m) {
      showSel(m, shape);
      const bb = shape ? gbox(shape) : x.ext ? [[x.ext[0], x.ext[3]], [x.ext[2], x.ext[1]]] : null;
      if (bb && (bb[1][0] - bb[0][0] > .0004 || bb[1][1] - bb[0][1] > .0004)) m.fitBounds(bb, { padding: 60, maxZoom: 17.6, duration: RM ? 0 : 1000 });
      else m.flyTo({ center: pt, zoom: 17.4, duration: RM ? 0 : 1000 });
    }
    toast(x.street ? 'Rruga u gjet. Zhvendose pinin te vendi i saktë i problemit.' : 'Vendi u gjet në hartë.');
  };
  const onLocKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { setAc(a => ({ ...a, open: false })); return; }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && ac.open && ac.hits.length) { e.preventDefault(); setAc(a => ({ ...a, act: (a.act + (e.key === 'ArrowDown' ? 1 : -1) + a.hits.length) % a.hits.length })); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (ac.open && ac.hits[ac.act]) return void choose(ac.hits[ac.act]);
      const v = loc.trim(); if (v.length < 3) return;
      nomSearch(v).then(h => { if (h.length) choose(h[0]); else setAc({ open: true, hits: [], act: 0 }); }).catch(() => {});
    }
  };

  /* vendndodhja (GPS) */
  const locate = () => {
    setGps({ busy: false });
    if (!window.isSecureContext || !navigator.geolocation) return setGps({ busy: false, help: ['Vendndodhja nuk mund të merret këtu', 'Funksionon vetëm kur faqja hapet me https. Vendose pinin me dorë në hartë.'] });
    const perm = inFrame ? 'Në parapamje vendndodhja është e bllokuar. Hape faqen online dhe provo atje.' : isIOS ? 'Në iPhone: Cilësimet → Privatësia → Shërbimet e vendndodhjes → ndize, zgjidh Safari ose Chrome → «Gjatë përdorimit». Rifresko faqen.' : 'Në Android: prek ikonën pranë adresës lart → Lejet → Vendndodhja → Lejo. Ndize vendndodhjen e telefonit dhe provo përsëri.';
    setGps({ busy: true });
    let best: GeolocationPosition | null = null, wid = 0, fin = false;
    const ok = (p: GeolocationPosition) => {
      const lng = p.coords.longitude, lat = p.coords.latitude, acc = Math.round(p.coords.accuracy || 0);
      const km = distKm(lat, lng, CONFIG.center[1], CONFIG.center[0]), kmT = km < 10 ? km.toFixed(1) : String(Math.round(km));
      const accT = acc < 1000 ? acc + ' m' : (acc / 1000).toFixed(1) + ' km';
      if (!inBounds(lng, lat)) return setGps({ busy: false, help: acc > 1500 ? ['Vendndodhja nuk është e saktë', `Pajisja dha vetëm një vendndodhje të përafërt (±${accT}) që del ${kmT} km larg Ferizajit. Kjo ndodh kur GPS-i është i fikur, në kompjuter ose me VPN. Ndize GPS-in me «Saktësi të lartë» ose vendose pinin me dorë.`] : ['Je jashtë Ferizajit', `Telefoni tregon që je ${kmT} km larg qendrës së Ferizajit. Lëviz hartën dhe vendose pinin me dorë te vendi i problemit.`] });
      setPin(lng, lat, 'gps', acc);
      setGps({ busy: false, help: acc > 300 ? ['Vendndodhja është e përafërt', `Saktësia është vetëm ±${accT}. Kontrolloje pinin në hartë dhe zhvendose te vendi i saktë.`] : undefined });
      if (acc <= 300) toast('Pini u vendos te vendndodhja jote.');
    };
    const fail = (c?: number) => setGps({ busy: false, help: c === 1 ? ['Leja për vendndodhjen është e bllokuar', perm] : c === 2 ? ['Telefoni nuk e gjen vendndodhjen', 'Ndize GPS-in dhe provo përsëri, ose vendose pinin me dorë.'] : ['Vendndodhja po vonon shumë', 'Provo përsëri pranë dritares ose jashtë, ose vendose pinin me dorë.'] });
    const finish = () => { if (fin) return; fin = true; navigator.geolocation.clearWatch(wid); if (best) ok(best); else fail(3); };
    const tm = setTimeout(finish, 9000);
    wid = navigator.geolocation.watchPosition(p => { if (!best || p.coords.accuracy < best.coords.accuracy) best = p; if (p.coords.accuracy <= 35) { clearTimeout(tm); finish(); } },
      e => { if (e.code === 1 && !fin) { fin = true; clearTimeout(tm); navigator.geolocation.clearWatch(wid); fail(1); } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 9000 });
  };

  /* fotot */
  const addFiles = async (fs: FileList | File[]) => {
    const l = [...fs].filter(f => /^image\//.test(f.type)).slice(0, 3 - photos.length);
    for (const f of l) { try { const b = await shrink(f); setPhotos(p => (p.length >= 3 ? p : [...p, { b, u: URL.createObjectURL(b) }])); } catch { toast('Kjo foto nuk u lexua.'); } }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const l = loc.trim(), d = desc.trim();
    if (!pin && l.length < 3) { setErr('Vendos pinin në hartë ose në Street View, ose shkruaj adresën.'); top.current?.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' }); return; }
    if (d.length < 10) { setErr('Përshkruaje problemin me të paktën 10 shkronja.'); return; }
    setErr(''); setBusy(true);
    try {
      const urls: string[] = []; for (const p of photos) urls.push(await uploadReportPhoto(p.b));
      const now = Date.now();
      const { data, error } = await supabase.from('reports').insert({
        category: cat, title: d.length > 70 ? d.slice(0, 67).trim() + '…' : d, description: d, location: l || 'Pin në hartë',
        lat: pin ? +pin.lat.toFixed(6) : null, lng: pin ? +pin.lng.toFixed(6) : null, photos: urls, history: [{ s: 'E pranuar', ts: now }], neighborhood: (hood.current || '').slice(0, 80),
      }).select().single();
      if (error || !data) throw error;
      if (name.trim() || tel.trim()) await supabase.from('report_contacts').insert({ report_id: data.id, name: name.trim(), phone: tel.trim() });
      const r = fromRow(data); setReports(x => [r, ...x]); setDone(r.id);
      followReport(r.dbid).then(ok => setFollow(ok)).catch(() => {});
      setDesc(''); setPhotos([]); setName(''); setTel(''); setLoc(''); autoLoc.current = true; hood.current = ''; setPinS(null); mk.current?.remove(); mk.current = null;
      if (map.current) showSel(map.current, null);
      top.current?.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
    } catch { setErr('Raportimi nuk u dërgua. Kontrollo internetin dhe provo përsëri.'); }
    finally { setBusy(false); }
  };

  const at = pin || { lat: CONFIG.center[1], lng: CONFIG.center[0] };
  return (
    <section className="page">
      <PageHead crumb="Lajmëro problem" title="Lajmëro një problem">
        <p>Gropë në rrugë, ndriçim i prishur, mbeturina apo rrjedhje uji? Zgjidh vendin në hartën 3D ose në Street View, shto foto dhe ndiq statusin. Nuk duhet llogari.</p>
        <div className="steps3"><span><Icon n="pin" />Vendos pinin</span><span><Icon n="cam" />Shto foto</span><span><Icon n="check" />Ndiq statusin</span></div>
      </PageHead>
      <div className="w lj">
        <div className="fc" ref={top}>
          {done ? (
            <div className="done" role="status">
              <div className="okc"><Icon n="check" /></div>
              <h2>Faleminderit!</h2>
              <p>Raportimi u regjistrua me kodin <b>{done}</b>. Administratori e verifikon dhe pastaj e ndjek deri sa të zgjidhet.</p>
              {follow && <p className="okm"><Icon n="bell" /> Do të marrësh njoftim kur ndryshon statusi.</p>}
              <div className="acts">
                <button className="btn b-pri" type="button" onClick={() => openReport(done)}>Shiko raportimin</button>
                {reports.find(r => r.id === done)?.lng != null && <button className="btn b-soft" type="button" onClick={() => focusRep(done)}>Në hartën 3D</button>}
                <button className="btn b-soft" type="button" onClick={() => setDone(null)}>Raporto tjetër</button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} noValidate>
              <fieldset className="blk"><legend>Ku është problemi?</legend>
                <div className="f acw" style={{ margin: '0 0 14px' }}><label htmlFor="rLoc">Kërko rrugën ose vendin</label>
                  <div className="aci"><Icon n="search" /><input id="rLoc" type="text" role="combobox" aria-autocomplete="list" aria-controls="acl" aria-expanded={ac.open} placeholder="P.sh. Rruga Dëshmorët e Kombit, stacioni i trenit…" autoComplete="off" value={loc}
                    onChange={e => { autoLoc.current = false; setLoc(e.target.value); }} onKeyDown={onLocKey} onBlur={() => setTimeout(() => setAc(a => ({ ...a, open: false })), 200)} /></div>
                  {ac.open && <div className="acl" id="acl" role="listbox" aria-label="Rrugë dhe vende në Ferizaj">
                    {ac.hits.length ? ac.hits.map((x, i) => <button key={i} type="button" role="option" aria-selected={i === ac.act} className={i === ac.act ? 'act' : ''} onMouseDown={e => e.preventDefault()} onClick={() => choose(x)}><span className="aic"><Icon n={x.street ? 'road' : 'pin'} /></span><span><b>{x.label}</b><small>{x.sub}</small></span></button>)
                      : <p className="nores">{ac.msg || 'Asnjë rrugë ose vend me këtë emër në Ferizaj.'}</p>}
                  </div>}
                  <small className="ahint">Shkruaj emrin e rrugës ose një vend të afërt dhe harta shkon aty. Ose prek hartën, ose përdor vendndodhjen tënde.</small>
                </div>
                <div className="tabs" role="tablist" aria-label="Mënyra e zgjedhjes së vendit">
                  <button type="button" role="tab" aria-selected={tab === 'map'} onClick={() => setTab('map')}><Icon n="layers" />Harta 3D</button>
                  <button type="button" role="tab" aria-selected={tab === 'sv'} onClick={() => setTab('sv')}><Icon n="sv" />Street View</button>
                </div>
                <div className="pick">
                  <div className={`pv${tab === 'map' ? '' : ' off'}`} role="tabpanel">
                    <div className="mapc" ref={mapEl} aria-label="Harta 3D për të vendosur pinin" />
                    {mapSt === 'load' && <div className="mload gridbg">Duke ngarkuar hartën…</div>}
                    {mapSt === 'ok' && !pin && <p className="phint glass">Prek hartën për të vendosur pinin. Mund ta zhvendosësh duke e tërhequr.</p>}
                    {mapSt === 'fail' && <div className="pfb gridbg"><b>Harta nuk u ngarkua</b><p>Shkruaj adresën më lart ose përdor vendndodhjen tënde.</p></div>}
                  </div>
                  <div className={`pv${tab === 'sv' ? '' : ' off'}`} role="tabpanel">
                    {tab === 'sv' && <StreetView lat={at.lat} lng={at.lng} onPick={(lng, lat) => setPin(lng, lat, 'sv')} />}
                  </div>
                </div>
                <div className="pbar">
                  <button className="chip" type="button" disabled={gps.busy} onClick={locate}><Icon n="gps" /><span className="gl">{gps.busy ? 'Duke gjetur…' : 'Vendndodhja ime'}</span></button>
                  {tab === 'map' && mapSt === 'ok' && <button className="chip" type="button" aria-pressed={sat} onClick={() => { setSat(map.current, !sat); setSatS(!sat); }}><Icon n="globe" />Satelit</button>}
                  <span className="xy">{pin ? `✓ Pini u vendos${pin.acc ? ` · saktësia ±${pin.acc < 1000 ? pin.acc + ' m' : (pin.acc / 1000).toFixed(1) + ' km'}` : ''}` : 'Asnjë pin ende'}</span>
                </div>
                {gps.help && <div className="gpsh" role="alert"><Icon n="info" /><div><b>{gps.help[0]}</b><span>{gps.help[1]}</span></div><button type="button" aria-label="Mbyll këshillën" onClick={() => setGps({ busy: false })}><Icon n="x" /></button></div>}
              </fieldset>
              <fieldset className="blk"><legend>Çfarë problemi është?</legend>
                <div className="cats">{RCAT.map(c => <label key={c.k} className="cat" style={{ ['--t' as string]: c.t }}><input type="radio" name="cat" value={c.k} checked={cat === c.k} onChange={() => setCat(c.k)} /><span><Icon n={c.i} />{c.k}</span></label>)}</div>
              </fieldset>
              <fieldset className="blk"><legend>Përshkrimi</legend><label className="sr" htmlFor="rDesc">Përshkrimi i problemit</label>
                <textarea id="rDesc" maxLength={600} placeholder="Çfarë ndodh, prej kur dhe sa e rrezikshme është?" value={desc} onChange={e => setDesc(e.target.value)} /><span className="cnt">{desc.length}/600</span>
              </fieldset>
              <fieldset className="blk"><legend>Fotot <span className="opt">· deri në 3 · {photos.length}/3</span></legend>
                {photos.length < 3 && <label className={`drop${drag ? ' over' : ''}`} onDragEnter={e => { e.preventDefault(); setDrag(true); }} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}>
                  <input className="sr" type="file" accept="image/*" multiple onChange={e => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
                  <span className="ic"><Icon n="cam" /></span><span><b>Shto foto nga telefoni</b>Bëj foto tani ose zgjidh nga galeria</span>
                </label>}
                <div className="thumbs">{photos.map((p, i) => <div className="th" key={p.u}><img src={p.u} alt={`Foto ${i + 1}`} /><button type="button" aria-label={`Hiq foton ${i + 1}`} onClick={() => setPhotos(ps => ps.filter((_, k) => k !== i))}><Icon n="x" /></button></div>)}</div>
              </fieldset>
              <fieldset className="blk"><legend>Kontakti <span className="opt">· opsional</span></legend>
                <div className="g2"><div className="f"><label htmlFor="rName">Emri</label><input id="rName" autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></div><div className="f"><label htmlFor="rTel">Telefoni</label><input id="rTel" type="tel" autoComplete="tel" value={tel} onChange={e => setTel(e.target.value)} /></div></div>
              </fieldset>
              <p className="err" role="alert">{err}</p>
              <button className="btn b-pri" type="submit" disabled={busy} style={{ width: '100%', minHeight: 54, fontSize: 16 }}>{busy ? 'Duke dërguar…' : 'Dërgo raportimin'}</button>
              <p className="fine">Raportimi dhe fotot ruhen në databazën e Ferizaj Digital. Emri dhe telefoni i sheh vetëm administratori.</p>
            </form>
          )}
        </div>
        <aside className="side">
          <div className="warnbox"><Icon n="warn" /><span><b>Rrezik i menjëhershëm?</b> Mos prit, thirr <a href="tel:112">112</a>. Ky formular është për probleme që nuk janë urgjente.</span></div>
          <div className="sbox"><h3>Raportimet e fundit</h3>
            <div className="mini">{reports.slice(0, 4).map(r => <button key={r.id} type="button" onClick={() => openReport(r.id)}><Thumb r={r} /><span><b>{r.t}</b><small>{r.s} · {rel(new Date(r.ts))}</small></span></button>)}</div>
            <a className="btn b-soft" href="#raportimet" style={{ width: '100%', marginTop: 12 }}>Shiko të gjitha</a>
          </div>
        </aside>
      </div>
    </section>
  );
}
