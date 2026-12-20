import { useEffect, useRef, useState } from 'react';
import { CONFIG } from '../lib/config';
import { loadGM, groundPoint, svEmbedURL, gmFailed } from '../lib/streetview';
import { inFrame } from '../lib/util';
import { Icon } from './Icon';

const PIN = <svg className="svcross" viewBox="0 0 34 44" aria-hidden="true"><path d="M17 42s14-13.4 14-24.5A14 14 0 0 0 3 17.5C3 28.6 17 42 17 42z" fill="#c8102e" stroke="#fff" strokeWidth="3" /><circle cx="17" cy="17" r="5.5" fill="#fff" /></svg>;

/** Street View brenda faqes. Me çelës Google: lëviz lirshëm dhe vendos pinin te kryqi në mes. Pa çelës: pamje bazë te pika. */
export function StreetView({ lat, lng, onPick, active = true }: { lat: number; lng: number; onPick?: (lng: number, lat: number) => void; active?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const pano = useRef<any>(null), svc = useRef<any>(null);
  const [state, setState] = useState<'load' | 'ok' | 'none' | 'err' | 'basic'>(CONFIG.googleKey && !gmFailed ? 'load' : 'basic');
  useEffect(() => { const f = () => { try { pano.current?.setVisible(false); } catch { /* */ } pano.current = null; setState('basic'); }; addEventListener('fd:gmfail', f); return () => removeEventListener('fd:gmfail', f); }, []);
  const [xy, setXy] = useState('');

  useEffect(() => {
    if (!active || !CONFIG.googleKey || gmFailed) return;
    let dead = false;
    loadGM().then(lib => {
      if (dead) return;
      if (!pano.current) {
        pano.current = new lib.StreetViewPanorama(box.current, { addressControl: false, fullscreenControl: true, motionTracking: false, motionTrackingControl: false, enableCloseButton: false, linksControl: true, panControl: true, zoomControl: true, clickToGo: true });
        svc.current = new lib.StreetViewService();
        const upd = () => { const p = pano.current.getPosition(); if (p) setXy(`${p.lat().toFixed(5)}, ${p.lng().toFixed(5)}`); };
        pano.current.addListener('position_changed', upd);
      }
      const req: any = { location: { lat, lng }, radius: 150 };
      if (lib.StreetViewSource) req.sources = [lib.StreetViewSource.OUTDOOR];
      return svc.current.getPanorama(req).then(({ data }: any) => {
        if (dead) return;
        pano.current.setPano(data.location.pano);
        const c = data.location.latLng;
        const t = Math.PI / 180, y = Math.sin((lng - c.lng()) * t) * Math.cos(lat * t), x = Math.cos(c.lat() * t) * Math.sin(lat * t) - Math.sin(c.lat() * t) * Math.cos(lat * t) * Math.cos((lng - c.lng()) * t);
        const hd = (Math.atan2(y, x) / t + 360) % 360;
        pano.current.setPov({ heading: hd || 0, pitch: -12 });
        pano.current.setVisible(true); setState('ok');
        /* Pa Billing te Google Cloud, Google e errëson pamjen ("For development purposes only"): atëherë kalo te pamja bazë. */
        [1500, 4000].forEach(ms => setTimeout(() => {
          const b = box.current; if (!b || dead) return;
          if (b.querySelector('.dismissButton') || /development purposes|qëllime zhvillimi/i.test(b.textContent || '')) { (window as any).gm_authFailure?.(); }
        }, ms));
      }).catch(() => { if (!dead) setState('none'); });
    }).catch(() => { if (!dead) setState('basic'); });
    return () => { dead = true; };
  }, [lat, lng, active]);

  const pick = () => {
    const p = pano.current?.getPosition(), pov = pano.current?.getPov();
    if (!p || !pov || !onPick) return;
    const g = groundPoint(p.lat(), p.lng(), pov.heading, pov.pitch);
    onPick(g.lng, g.lat);
  };

  if (state === 'basic') {
    if (inFrame) return <div className="pfb gridbg"><b>Street View shfaqet në faqen online</b><p>Në parapamjen e Claude, Google Street View është i bllokuar.</p></div>;
    return (
      <>
        <div key="basic" className="svc"><iframe title="Street View" src={svEmbedURL(lat, lng)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }} allowFullScreen loading="lazy" referrerPolicy="no-referrer-when-downgrade" /></div>
        {onPick && <div className="svbar glass"><span>Pamje e vendit ku është pini. Pinin e lëviz te «Harta 3D».</span></div>}
      </>
    );
  }
  return (
    <>
      <div className="svc" ref={box} />
      {state === 'ok' && onPick && PIN}
      {state === 'ok' && onPick && <p className="svhint glass">Lëviz te problemi dhe vendose kryqin e kuq mbi të (shiko pak poshtë, nga toka).</p>}
      {state === 'ok' && onPick && <div className="svbar glass"><span>{xy ? `Ku je: ${xy}` : 'Lëviz në Street View'}</span><button className="btn b-pri" type="button" onClick={pick}><Icon n="pin" />Vendos pinin këtu</button></div>}
      {state === 'load' && <div className="mload gridbg">Duke ngarkuar Street View…</div>}
      {state === 'none' && <div className="pfb gridbg"><b>Nuk ka Street View afër këtij vendi</b><p>Zgjidh një pikë tjetër në hartën 3D, afër një rruge kryesore.</p></div>}
      {state === 'err' && <div className="pfb gridbg"><b>Street View nuk u ngarkua</b><p>Kontrollo internetin. Nëse vazhdon, çelësi i Google Maps duhet kontrolluar te paneli i administratorit.</p></div>}
    </>
  );
}
