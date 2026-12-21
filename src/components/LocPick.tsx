import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { makeMap, loadML, setSat, inBounds } from '../lib/maps';
import { photon, reverse } from '../lib/geo';
import { RM, toast } from '../lib/util';

/* Zgjedhja e vendndodhjes së biznesit: prek hartën, kërko adresën ose përdor vendndodhjen tënde. */
export type LL = { lat: number; lng: number } | null;
const PIN = '<svg viewBox="0 0 34 44" aria-hidden="true"><path d="M17 42s14-13.4 14-24.5A14 14 0 0 0 3 17.5C3 28.6 17 42 17 42z" fill="#141416" stroke="#fff" stroke-width="3"/><circle cx="17" cy="17" r="5.5" fill="#ea580c"/></svg>';

export function LocPick({ value, onChange, address, onAddress }: { value: LL; onChange: (v: LL) => void; address: string; onAddress: (s: string) => void }) {
  const el = useRef<HTMLDivElement>(null), map = useRef<any>(null), mk = useRef<any>(null);
  const [st, setSt] = useState<'load' | 'ok' | 'fail'>('load'), [sat, setS] = useState(true), [busy, setBusy] = useState('');
  const addrRef = useRef(address); addrRef.current = address;

  const put = async (lng: number, lat: number, fly: boolean) => {
    if (!inBounds(lng, lat)) { toast('Ky vend është jashtë Ferizajit.'); return; }
    onChange({ lat: +lat.toFixed(6), lng: +lng.toFixed(6) });
    const m = map.current; if (!m) return;
    const ml = await loadML();
    if (!mk.current) {
      const d = document.createElement('div'); d.style.cssText = 'width:34px;height:44px;cursor:grab;filter:drop-shadow(0 4px 6px rgb(0 0 0/.35))'; d.innerHTML = PIN;
      mk.current = new ml.Marker({ element: d, draggable: true, anchor: 'bottom' }).setLngLat([lng, lat]).addTo(m);
      mk.current.on('dragend', () => { const q = mk.current.getLngLat(); put(q.lng, q.lat, false); });
    } else mk.current.setLngLat([lng, lat]);
    if (fly) m.flyTo({ center: [lng, lat], zoom: Math.max(m.getZoom(), 18), duration: RM ? 0 : 900 });
    if (!addrRef.current.trim()) reverse(lat, lng).then(s => { if (s.label && !addrRef.current.trim()) onAddress(s.label); }).catch(() => {});
  };

  useEffect(() => {
    let dead = false;
    makeMap(el.current!, { zoom: value ? 18 : 16.2, center: value ? [value.lng, value.lat] : undefined, pitch: 0 }).then(m => {
      if (dead) { m.remove(); return; }
      map.current = m; setSat(m, true); setSt('ok');
      m.on('click', (e: any) => put(e.lngLat.lng, e.lngLat.lat, false));
      if (value) put(value.lng, value.lat, false);
    }, () => setSt('fail'));
    return () => { dead = true; try { map.current?.remove(); } catch { /* */ } map.current = null; mk.current = null; };
  }, []); // eslint-disable-line

  const findAddr = async () => {
    const q = address.trim(); if (q.length < 3) return toast('Shkruaj adresën më lart, pastaj shtyp «Gjej adresën».');
    setBusy('a');
    try { const h = await photon(q); if (h[0]) put(h[0].lng, h[0].lat, true); else toast('Adresa nuk u gjet. Prek hartën te biznesi.'); }
    catch { toast('Kërkimi nuk u krye. Prek hartën te biznesi.'); } finally { setBusy(''); }
  };
  const mine = () => {
    if (!navigator.geolocation) return toast('Telefoni nuk e jep vendndodhjen.');
    setBusy('g');
    navigator.geolocation.getCurrentPosition(p => { setBusy(''); put(p.coords.longitude, p.coords.latitude, true); }, () => { setBusy(''); toast('Vendndodhja nuk u mor. Lejoje te shfletuesi ose prek hartën.'); }, { enableHighAccuracy: true, timeout: 12000 });
  };

  return (
    <div className="f locp">
      <label>Vendndodhja në hartë <span className="opt">· që klientët të gjejnë «Si të shkoj» dhe Street View</span></label>
      <div className="lpm">
        <div ref={el} className="lpmap" />
        {st === 'load' && <div className="lpov">Duke ngarkuar hartën…</div>}
        {st === 'fail' && <div className="lpov">Harta nuk u hap. Përdor «Vendndodhja ime».</div>}
        {st === 'ok' && <button type="button" className="chip lpsat" onClick={() => { const n = !sat; setS(n); setSat(map.current, n); }}>{sat ? 'Harta' : 'Satelit'}</button>}
        {st === 'ok' && !value && <div className="lphint">Prek hartën te dera e biznesit</div>}
      </div>
      <div className="lpb">
        <button type="button" className="btn b-soft" disabled={!!busy} onClick={mine}><Icon n="pin" />{busy === 'g' ? 'Duke kërkuar…' : 'Vendndodhja ime'}</button>
        <button type="button" className="btn b-soft" disabled={!!busy} onClick={findAddr}><Icon n="search" />{busy === 'a' ? 'Duke kërkuar…' : 'Gjej adresën'}</button>
        {value && <button type="button" className="lnk" onClick={() => { onChange(null); try { mk.current?.remove(); } catch { /* */ } mk.current = null; }}>Hiq pinin</button>}
      </div>
      {value && <small className="lpok"><Icon n="check" />Pini u vendos. Mund ta tërheqësh për ta saktësuar.</small>}
    </div>
  );
}
