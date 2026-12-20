import { CONFIG } from './config';

declare global { interface Window { google?: any; __fdgm?: () => void; gm_authFailure?: () => void } }
let gmP: Promise<any> | null = null;
/** Nëse çelësi refuzohet nga Google (i pavlefshëm ose i kufizuar), kalojmë te Street View bazë. */
export let gmFailed = false;
window.gm_authFailure = () => { gmFailed = true; dispatchEvent(new Event('fd:gmfail')); };
/** Ngarkon Google Maps JavaScript API (vetëm kur ka çelës). */
export const loadGM = () => gmP || (gmP = new Promise<void>((ok, no) => {
  if (!CONFIG.googleKey) return no(new Error('nokey'));
  if (window.google?.maps?.importLibrary) return ok();
  window.__fdgm = () => ok();
  const s = document.createElement('script');
  s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(CONFIG.googleKey)}&v=weekly&loading=async&language=sq&region=XK&callback=__fdgm`;
  s.async = true; s.onerror = () => { gmP = null; no(new Error('net')); };
  document.head.appendChild(s);
}).then(() => window.google.maps.importLibrary('streetView')));

/** Pika në tokë ku shikon kryqi në mes të Street View (nga lartësia e kamerës dhe këndi poshtë). */
export const groundPoint = (lat: number, lng: number, heading: number, pitch: number) => {
  const h = 2.5, p = Math.min(-2, pitch);
  const d = Math.max(3, Math.min(35, h / Math.tan((-p * Math.PI) / 180)));
  const r = (heading * Math.PI) / 180;
  return { lat: lat + (d * Math.cos(r)) / 111320, lng: lng + (d * Math.sin(r)) / (111320 * Math.cos((lat * Math.PI) / 180)), d };
};

export const svEmbedURL = (lat: number, lng: number) =>
  `https://www.google.com/maps?layer=c&cbll=${lat.toFixed(6)},${lng.toFixed(6)}&cbp=11,0,0,0,0&output=svembed`;
