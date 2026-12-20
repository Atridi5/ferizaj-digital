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
        pano.current = new lib.StreetViewPanorama(box.current, { addressControl: false, fullscreenControl: true, motionTracking: false, motionTrackingControl: false, enableCloseButton: false, linksControl: true, panControl: true, zoomControl: true, clickToGo: !onPick });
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

  /* Prek te problemi → pini vendoset aty: nga pika e prekur llogariten drejtimi dhe këndi poshtë, pastaj pika në tokë. */
  const mk = useRef<any>(null), down = useRef<{ x: number; y: number; t: number } | null>(null);
  const [placed, setPlaced] = useState(false);
  useEffect(() => {
    const el = box.current; if (!el || state !== 'ok' || !onPick) return;
    const pd = (e: PointerEvent) => { down.current = { x: e.clientX, y: e.clientY, t: Date.now() }; };
    const pu = async (e: PointerEvent) => {
      const d = down.current; down.current = null;
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || Date.now() - d.t > 450) return;
      if ((e.target as HTMLElement).closest('.gmnoprint,.gm-control-active,button,a,[role=button]')) return;
      const p = pano.current?.getPosition(), pov = pano.current?.getPov(); if (!p || !pov) return;
      const r = el.getBoundingClientRect(), z = pano.current.getZoom?.() ?? 1;
      const fov = 180 / Math.pow(2, Math.max(0, z)), f = (r.width / 2) / Math.tan((fov * Math.PI) / 360);
      const dx = e.clientX - (r.left + r.width / 2), dy = (r.top + r.height / 2) - e.clientY;
      const heading = (pov.heading + (Math.atan2(dx, f) * 180) / Math.PI + 360) % 360;
      const pitch = pov.pitch + (Math.atan2(dy, Math.hypot(f, dx)) * 180) / Math.PI;
      if (pitch > -1) return;
      const g = groundPoint(p.lat(), p.lng(), heading, pitch);
      try {
        const { Marker } = await (window as any).google.maps.importLibrary('marker');
        if (!mk.current) mk.current = new Marker({ map: pano.current, position: { lat: g.lat, lng: g.lng }, title: 'Problemi' });
        else mk.current.setPosition({ lat: g.lat, lng: g.lng });
      } catch { /* */ }
      setPlaced(true); onPick!(g.lng, g.lat);
    };
    el.addEventListener('pointerdown', pd, true); el.addEventListener('pointerup', pu, true);
    return () => { el.removeEventListener('pointerdown', pd, true); el.removeEventListener('pointerup', pu, true); };
  }, [state, onPick]);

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
      {state === 'ok' && onPick && <p className="svhint glass">{placed ? '✓ Pini u vendos. Prek diku tjetër për ta lëvizur.' : 'Prek te problemi (në tokë) për ta vendosur pinin. Lëviz me shigjetat.'}</p>}
      {state === 'load' && <div className="mload gridbg">Duke ngarkuar Street View…</div>}
      {state === 'none' && <div className="pfb gridbg"><b>Nuk ka Street View afër këtij vendi</b><p>Zgjidh një pikë tjetër në hartën 3D, afër një rruge kryesore.</p></div>}
      {state === 'err' && <div className="pfb gridbg"><b>Street View nuk u ngarkua</b><p>Kontrollo internetin. Nëse vazhdon, çelësi i Google Maps duhet kontrolluar te paneli i administratorit.</p></div>}
    </>
  );
}
