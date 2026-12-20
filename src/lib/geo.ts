import { CONFIG } from './config';
import { inBounds } from './maps';

const B = CONFIG.bounds, C = CONFIG.center;
export interface Place { label: string; sub: string; lng: number; lat: number; street: boolean; osm: string | null; ext?: number[]; geo?: any }

export const photon = (v: string): Promise<Place[]> =>
  fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(v)}&bbox=${B[0][0]},${B[0][1]},${B[1][0]},${B[1][1]}&lat=${C[1]}&lon=${C[0]}&limit=8`)
    .then(r => (r.ok ? r.json() : Promise.reject()))
    .then(d => {
      const seen = new Set<string>();
      return (d.features || []).map((f: any) => {
        const p = f.properties || {}, c = (f.geometry || {}).coordinates || [];
        const label = p.name || [p.street, p.housenumber].filter(Boolean).join(' ');
        const sub = [p.district || p.locality || p.suburb, p.city || p.county].filter(Boolean).filter((x: string, i: number, a: string[]) => a.indexOf(x) === i).join(', ') || 'Ferizaj';
        return { label, sub, lng: +c[0], lat: +c[1], street: p.osm_key === 'highway', osm: p.osm_type && p.osm_id ? p.osm_type + p.osm_id : null, ext: p.extent };
      }).filter((x: Place) => x.label && inBounds(x.lng, x.lat) && !seen.has(x.label + x.sub) && seen.add(x.label + x.sub)).slice(0, 6);
    });

export const nomSearch = (v: string): Promise<Place[]> =>
  fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(v)}&viewbox=${B[0][0]},${B[1][1]},${B[1][0]},${B[0][1]}&bounded=1&limit=5&accept-language=sq&polygon_geojson=1`)
    .then(r => (r.ok ? r.json() : []))
    .then((a: any[]) => a.map(x => ({ label: x.name || String(x.display_name).split(',')[0], sub: String(x.display_name).split(',').slice(1, 3).join(',').trim() || 'Ferizaj', lng: +x.lon, lat: +x.lat, street: x.category === 'highway', osm: null, geo: x.geojson })));

export const lookupGeo = (osm: string) =>
  fetch(`https://nominatim.openstreetmap.org/lookup?osm_ids=${encodeURIComponent(osm)}&format=json&polygon_geojson=1&polygon_threshold=0.00001`).then(r => (r.ok ? r.json() : [])).then(a => a?.[0]?.geojson || null);

export const reverse = (lat: number, lng: number) =>
  fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=sq`)
    .then(r => (r.ok ? r.json() : null))
    .then(d => { if (!d) return { label: '', hood: '' }; const a = d.address || {}; const hood = a.neighbourhood || a.suburb || a.quarter || a.village || ''; return { label: [[a.road, a.house_number].filter(Boolean).join(' '), hood].filter(Boolean).join(', '), hood }; });

export const longestLine = (g: any) => !g ? null : g.type === 'LineString' ? g.coordinates : g.type === 'MultiLineString' ? g.coordinates.reduce((a: any[], b: any[]) => (b.length > a.length ? b : a), []) : null;
const flat = (c: any): number[][] => (typeof c[0] === 'number' ? [c] : c.flatMap(flat));
export const gbox = (g: any) => { let x0 = 180, y0 = 90, x1 = -180, y1 = -90; flat(g.coordinates).forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }); return [[x0, y0], [x1, y1]]; };
export const showSel = (m: any, geo: any) => {
  try {
    const data = { type: 'FeatureCollection', features: geo ? [{ type: 'Feature', geometry: geo, properties: {} }] : [] };
    const s = m.getSource('fd-sel'); if (s) { s.setData(data); return; }
    m.addSource('fd-sel', { type: 'geojson', data });
    m.addLayer({ id: 'fd-sel-glow', type: 'line', source: 'fd-sel', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#f5c451', 'line-width': 16, 'line-opacity': 0.3, 'line-blur': 4 } });
    m.addLayer({ id: 'fd-sel-line', type: 'line', source: 'fd-sel', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#f5c451', 'line-width': 5 } });
  } catch { /* */ }
};
