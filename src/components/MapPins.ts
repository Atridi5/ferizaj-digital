import { loadML } from '../lib/maps';
import { RS } from '../lib/data';
import type { Report } from '../lib/types';

/** Vendos pinet e raportimeve në hartë. */
export async function drawPins(m: any, reps: Report[], onOpen: (id: string) => void, popup?: (r: Report) => HTMLElement) {
  if (!m) return;
  const ml = await loadML();
  (m._pins || new Map()).forEach((k: any) => k.remove());
  m._pins = new Map();
  reps.filter(r => r.lng != null).forEach(r => {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'pin'; el.style.setProperty('--c', RS[r.s]); el.setAttribute('aria-label', `${r.t}: ${r.s}`); el.innerHTML = '<span></span>';
    const mk = new ml.Marker({ element: el, anchor: 'bottom' }).setLngLat([r.lng!, r.lat!]);
    if (popup) mk.setPopup(new ml.Popup({ offset: 36, maxWidth: '290px' }).setDOMContent(popup(r)));
    else el.addEventListener('click', e => { e.stopPropagation(); onOpen(r.id); });
    mk.addTo(m); m._pins.set(r.id, mk);
  });
}
