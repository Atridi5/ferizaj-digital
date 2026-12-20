import { CONFIG } from './config';

type ML = typeof import('maplibre-gl');
let mlP: Promise<ML> | null = null;
/** MapLibre ngarkohet vetëm kur duhet një hartë (faqja hapet më shpejt). */
export const loadML = () => mlP || (mlP = Promise.all([
  import('maplibre-gl'),
  import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
  import('maplibre-gl/dist/maplibre-gl.css'),
]).then(([m, w]) => {
  const ml: any = (m as any).default?.Map ? (m as any).default : m;
  /* Vite nuk e kopjon vetë worker-in e MapLibre 6, prandaj i japim adresën e tij. */
  try { (ml.setWorkerUrl || (m as any).setWorkerUrl)?.((w as any).default); } catch { /* */ }
  return ml as ML;
}));

const LOC: Record<string, string> = {
  'NavigationControl.ZoomIn': 'Zmadho', 'NavigationControl.ZoomOut': 'Zvogëlo', 'NavigationControl.ResetBearing': 'Kthe veriun lart',
  'FullscreenControl.Enter': 'Ekran i plotë', 'FullscreenControl.Exit': 'Dil nga ekrani i plotë', 'GeolocateControl.FindMyLocation': 'Gjej vendndodhjen time',
  'GeolocateControl.LocationNotAvailable': 'Vendndodhja nuk është e disponueshme', 'Popup.Close': 'Mbyll', 'Marker.Title': 'Pin',
  'AttributionControl.ToggleAttribution': 'Burimet e hartës',
};
const hasGL = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };

export const makeMap = (el: HTMLElement, opts: Record<string, unknown>) => loadML().then(ml => new Promise<any>((ok, no) => {
  if (!hasGL()) return no('webgl');
  let map: any = null, styled = false, done = false;
  const fin = (f: (v: any) => void, v: any) => { if (done) return; done = true; clearTimeout(to); f(v); };
  const drop = () => { try { map?.remove(); } catch { /* */ } };
  const to = setTimeout(() => { if (styled) fin(ok, map); else { drop(); fin(no, 'net'); } }, 15000);
  try {
    map = new ml.Map({ container: el, style: CONFIG.mapStyle, center: CONFIG.center, maxBounds: CONFIG.bounds, attributionControl: { compact: true }, cooperativeGestures: false, locale: LOC, ...opts } as any);
  } catch { return fin(no, 'webgl'); }
  map.on('styledata', () => { styled = true; });
  map.on('error', () => { if (!styled) { drop(); fin(no, 'net'); } });
  map.on('load', () => fin(ok, map));
}));

export const setSat = (m: any, on: boolean) => {
  try {
    if (!m.getSource('sat')) {
      m.addSource('sat', { type: 'raster', tiles: [CONFIG.satTiles], tileSize: 256, maxzoom: 19, attribution: CONFIG.satAttr });
      const before = (m.getStyle().layers.find((l: any) => l.type === 'fill-extrusion' || l.type === 'symbol') || {}).id;
      m.addLayer({ id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-fade-duration': 200 } }, before);
    }
    m.setLayoutProperty('sat', 'visibility', on ? 'visible' : 'none');
  } catch { /* */ }
};

export const prep3D = (m: any) => {
  try {
    const st = m.getStyle();
    if (!st.layers.some((l: any) => l.type === 'fill-extrusion') && st.sources.openmaptiles) {
      const before = (st.layers.find((l: any) => l.type === 'symbol') || {}).id;
      m.addLayer({ id: 'fd-3d', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14, paint: { 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0] } }, before);
    }
    m.getStyle().layers.filter((l: any) => l.type === 'fill-extrusion').forEach((l: any) => {
      m.setPaintProperty(l.id, 'fill-extrusion-color', ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, '#e6dccb', 12, '#d8cdb9', 30, '#c4c8cd', 80, '#a9b2be']);
      m.setPaintProperty(l.id, 'fill-extrusion-opacity', 0.96);
    });
  } catch { /* */ }
  setSat(m, true);
};

/** Rrotullim i ngadaltë i hartës (ndalet kur preket ose kur nuk shihet). */
export const spinner = (m: any, el: HTMLElement) => {
  let on = false, vis = true, raf = 0, lt = 0;
  const loop = (t: number) => { raf = 0; if (!on || !vis || document.hidden) { lt = 0; return; } if (lt) m.setBearing(m.getBearing() + (t - lt) * 0.0035); lt = t; raf = requestAnimationFrame(loop); };
  const kick = () => { if (!raf && on) { lt = 0; raf = requestAnimationFrame(loop); } };
  const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; kick(); }); io.observe(el);
  const stop = () => set(false);
  const c = m.getCanvasContainer(); c.addEventListener('pointerdown', stop); c.addEventListener('wheel', stop, { passive: true });
  document.addEventListener('visibilitychange', kick);
  const set = (v: boolean) => { on = v; kick(); onChange?.(v); };
  let onChange: ((v: boolean) => void) | null = null;
  return { set, get: () => on, onChange: (f: (v: boolean) => void) => { onChange = f; }, destroy: () => { io.disconnect(); document.removeEventListener('visibilitychange', kick); cancelAnimationFrame(raf); } };
};

export const inBounds = (lng: number, lat: number) => lng >= CONFIG.bounds[0][0] && lng <= CONFIG.bounds[1][0] && lat >= CONFIG.bounds[0][1] && lat <= CONFIG.bounds[1][1];
