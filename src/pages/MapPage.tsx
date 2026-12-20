import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state';
import { PageHead } from '../components/common';
import { Icon } from '../components/Icon';
import { CONFIG } from '../lib/config';
import { makeMap, prep3D, setSat, spinner, loadML } from '../lib/maps';
import { drawPins } from '../components/MapPins';
import { RS } from '../lib/data';
import { RM, go } from '../lib/util';
import type { Report } from '../lib/types';

export default function MapPage() {
  const { reports, openReport, openSV, pendingFocus, pendingPin } = useApp();
  const wrap = useRef<HTMLDivElement>(null), el = useRef<HTMLDivElement>(null), map = useRef<any>(null), sp = useRef<any>(null), spot = useRef<any>(null);
  const [st, setSt] = useState<'load' | 'ok' | 'fail' | 'webgl'>('load');
  const [is3D, set3D] = useState(true), [sat, setSatS] = useState(true), [reps, setReps] = useState(true), [spin, setSpin] = useState(false);
  const mob = () => matchMedia('(max-width:760px)').matches;
  const drop = useRef<any>(null), dpop = useRef<any>(null);

  const popEl = (r: Report) => {
    const d = document.createElement('div'); d.className = 'pp';
    d.innerHTML = `${r.photos[0] ? `<img alt="">` : ''}<span class="st" style="--c:${RS[r.s]}"></span><b></b><small></small><div class="pa"><button type="button">Hap raportimin</button><button type="button" class="sv">Street View</button></div>`;
    const img = d.querySelector('img'); if (img) img.src = r.photos[0];
    d.querySelector('.st')!.textContent = r.s; d.querySelector('b')!.textContent = r.t; d.querySelector('small')!.textContent = `${r.id} · ${r.l}`;
    d.querySelector('button')!.addEventListener('click', () => openReport(r.id));
    d.querySelector('.sv')!.addEventListener('click', () => openSV(r.lat!, r.lng!, r.t));
    return d;
  };

  const focus = () => {
    const id = pendingFocus.current; if (!id || !map.current) return; pendingFocus.current = null;
    const r = reports.find(x => x.id === id); if (!r || r.lng == null) return;
    setReps(true); sp.current?.set(false);
    map.current.flyTo({ center: [r.lng, r.lat], zoom: 17.4, pitch: is3D ? 60 : 0, duration: RM ? 0 : 1600 });
    map.current.once('moveend', () => { const mk = map.current?._pins?.get(id), pp = mk?.getPopup(); if (pp && !pp.isOpen()) mk.togglePopup(); else if (!pp) openReport(id); });
  };

  useEffect(() => {
    let dead = false;
    makeMap(el.current!, { zoom: 15.8, pitch: 60, bearing: -20, maxPitch: 75 }).then(async m => {
      if (dead) { m.remove(); return; }
      const ml = await loadML();
      map.current = m;
      m.addControl(new ml.NavigationControl({ visualizePitch: true }), 'top-right');
      m.addControl(new ml.FullscreenControl(), 'top-right');
      m.addControl(new ml.GeolocateControl({ positionOptions: { enableHighAccuracy: true } }), 'top-right');
      prep3D(m);
      sp.current = spinner(m, wrap.current!); sp.current.onChange(setSpin);
      /* Prekja e hartës vendos vetëm një pin (pa koordinata). Prekja e pinit hap: Lajmëro këtu / Street View. */
      const PIN = '<svg viewBox="0 0 40 52" width="34" height="44"><path d="M20 51C20 51 4 31.5 4 19.5a16 16 0 0 1 32 0C36 31.5 20 51 20 51z" fill="#e11d48" stroke="#fff" stroke-width="2.5"/><circle cx="20" cy="19" r="6.5" fill="#fff"/></svg>';
      const pinMenu = () => {
        const ll = drop.current.getLngLat(); dpop.current?.remove();
        const box = document.createElement('div'); box.className = 'pp pmenu';
        box.innerHTML = '<button type="button" class="rp">Lajmëro problem këtu</button><button type="button" class="sv">Street View</button><button type="button" class="rm">Hiq pinin</button>';
        box.querySelector('.rp')!.addEventListener('click', () => { pendingPin.current = { lng: ll.lng, lat: ll.lat }; go('lajmero'); });
        box.querySelector('.sv')!.addEventListener('click', () => openSV(ll.lat, ll.lng, 'Vendi i zgjedhur'));
        box.querySelector('.rm')!.addEventListener('click', () => { dpop.current?.remove(); drop.current?.remove(); drop.current = null; });
        dpop.current = new ml.Popup({ offset: [0, -44], closeButton: false, maxWidth: '230px' }).setLngLat(ll).setDOMContent(box).addTo(m);
      };
      m.on('click', (e: any) => {
        const t = e.originalEvent?.target; if (t?.closest?.('.maplibregl-marker,.maplibregl-popup')) return;
        sp.current?.set(false); dpop.current?.remove();
        if (!drop.current) {
          const el = document.createElement('div'); el.className = 'dpin'; el.innerHTML = PIN; el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'Pini i vendosur: hap mundësitë');
          el.addEventListener('click', ev => { ev.stopPropagation(); pinMenu(); });
          drop.current = new ml.Marker({ element: el, anchor: 'bottom' }).setLngLat(e.lngLat).addTo(m);
        } else drop.current.setLngLat(e.lngLat);
        const el = drop.current.getElement(); el.classList.remove('bounce'); void el.offsetWidth; el.classList.add('bounce');
      });
      setSt('ok');
      if (!pendingFocus.current) sp.current.set(!RM);
    }, r => setSt(r === 'webgl' ? 'webgl' : 'fail'));
    return () => { dead = true; sp.current?.destroy(); try { map.current?.remove(); } catch { /* */ } map.current = null; };
  }, []); // eslint-disable-line

  useEffect(() => {
    if (st !== 'ok') return;
    if (reps) drawPins(map.current, reports, openReport, mob() ? undefined : popEl).then(focus);
    else { (map.current._pins || new Map()).forEach((k: any) => k.remove()); map.current._pins = new Map(); }
  }, [st, reports, reps]); // eslint-disable-line
  useEffect(() => { const f = () => { if (st === 'ok') focus(); }; addEventListener('fd:focus', f); return () => removeEventListener('fd:focus', f); }, [st]); // eslint-disable-line

  return (
    <section className="page">
      <PageHead crumb="Harta 3D" title="Harta 3D e Ferizajit"><p>Imazhe satelitore, ndërtesat në 3D dhe raportimet e qytetarëve. Prek hartën për të vendosur një pin, pastaj prek pinin për ta lajmëruar problemin aty ose për ta parë në Street View.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="fmap" ref={wrap}>
          <div className="mapc" ref={el} aria-label="Harta 3D interaktive e Ferizajit" />
          {st === 'load' && <div className="mload gridbg">Duke ngarkuar hartën 3D…</div>}
          {st === 'ok' && (
            <div className="mctl">
              <div className="seg glass" role="group" aria-label="Pamja e hartës">
                {[['3', '3D'], ['2', '2D']].map(([v, l]) => <button key={v} type="button" aria-pressed={(v === '3') === is3D} onClick={() => { const on = v === '3'; set3D(on); if (!on) sp.current?.set(false); map.current.easeTo({ pitch: on ? 60 : 0, bearing: on ? -20 : 0, duration: RM ? 0 : 900 }); }}>{l}</button>)}
              </div>
              <button className="mb glass" type="button" aria-pressed={sat} onClick={() => { setSat(map.current, !sat); setSatS(!sat); }}><Icon n="globe" />Satelit</button>
              <button className="mb glass" type="button" aria-pressed={reps} onClick={() => setReps(!reps)}><Icon n="pin" />Raportimet</button>
              <button className="mb glass" type="button" aria-pressed={spin} onClick={() => sp.current?.set(!spin)}><Icon n="rotate" />Rrotullo</button>
              <button className="mb glass" type="button" onClick={() => map.current.flyTo({ center: CONFIG.center, zoom: 15.8, pitch: is3D ? 60 : 0, bearing: is3D ? -20 : 0, duration: RM ? 0 : 1400 })}><Icon n="home" />Qendra</button>
            </div>
          )}
          {st === 'ok' && reps && <div className="lgd glass"><span style={{ ['--c' as string]: '#5a6fd8' }}><i />E pranuar</span><span style={{ ['--c' as string]: '#d4a017' }}><i />Në proces</span><span style={{ ['--c' as string]: '#2f9e6e' }}><i />E zgjidhur</span></div>}
          {(st === 'fail' || st === 'webgl') && (
            <div className="mfb gridbg">
              <span className="lbl">Harta</span>
              <h3>{st === 'webgl' ? 'Kjo pajisje nuk e shfaq dot hartën 3D' : 'Harta 3D nuk u ngarkua'}</h3>
              <p>{st === 'webgl' ? 'Shfletuesi yt nuk e mbështet WebGL-in që i duhet hartës. Provo me Chrome ose Safari të përditësuar.' : 'Kontrollo internetin dhe rifresko faqen.'}</p>
              <div className="acts"><button className="btn b-white" type="button" onClick={() => openSV(CONFIG.center[1], CONFIG.center[0], 'Qendra e Ferizajit')}>Street View në qendër</button></div>
            </div>
          )}
        </div>
        <div className="tips">
          <div><Icon n="hand" /><span><b>Prek hartën</b>Del një pin. Prek pinin për «Lajmëro problem këtu» ose «Street View».</span></div>
          <div><Icon n="rotate" /><span><b>Lëviz me një gisht</b>Rrotullo dhe zmadho me dy gishta, ose me butonat në të djathtë.</span></div>
          <div><Icon n="pin" /><span><b>Pinet me ngjyra</b>Blu e pranuar, portokalli në proces, jeshile e zgjidhur.</span></div>
        </div>
        <p className="msrc">Harta: © OpenStreetMap, OpenFreeMap, MapLibre. Imazhet satelitore: Esri, Maxar, Earthstar Geographics. Street View: Google.</p>
      </div>
    </section>
  );
}
