export const norm = (s: string) =>
  String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const RM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const today = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; })();
export const day = (n: number) => { const d = new Date(today); d.setDate(d.getDate() + n); return d; };
const z = (d: Date | number) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const MON = ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'];
export const MS = ['Jan', 'Shk', 'Mar', 'Pri', 'Maj', 'Qer', 'Kor', 'Gus', 'Sht', 'Tet', 'Nën', 'Dhj'];
export const WD = ['E diel', 'E hënë', 'E martë', 'E mërkurë', 'E enjte', 'E premte', 'E shtunë'];
export const pad = (n: number) => String(n).padStart(2, '0');
export const fmt = (d: Date) => `${d.getDate()} ${MON[d.getMonth()]}`;
export const fmtDT = (t: number | string | Date) => { const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const fmtTime = (t: number | string | Date) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const rel = (d: Date | number) => {
  const n = Math.round((+z(d) - +today) / 864e5);
  return n === 0 ? 'Sot' : n === 1 ? 'Nesër' : n === -1 ? 'Dje' : n < 0 ? `${-n} ditë më parë` : `Për ${n} ditë`;
};
export const ago = (t: number | string) => {
  const s = Math.max(0, (Date.now() - +new Date(t)) / 1000);
  if (s < 60) return 'tani';
  if (s < 3600) return `${Math.floor(s / 60)} min më parë`;
  if (s < 86400) return `${Math.floor(s / 3600)} orë më parë`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} ditë më parë`;
  return fmt(new Date(t));
};
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const offD = (s: string) => Math.round((+new Date(String(s).slice(0, 10) + 'T00:00:00') - +today) / 864e5);

export const XMAS = today.getMonth() === 11 || (today.getMonth() === 0 && today.getDate() <= 15);
export const NEW_YEAR = today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear();

export const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* */ } },
};

export const toast = (msg: string) => window.dispatchEvent(new CustomEvent('fd:toast', { detail: msg }));

export const flash = (el: Element | null) => {
  if (!el) return;
  el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' });
  el.classList.remove('flash'); void (el as HTMLElement).offsetWidth; el.classList.add('flash');
};

export const go = (hash: string) => { if (location.hash !== '#' + hash) location.hash = hash; };

export const isEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s);

export const distKm = (a: number, b: number, c: number, d: number) => {
  const t = Math.PI / 180, x = Math.sin((c - a) * t / 2) ** 2 + Math.cos(a * t) * Math.cos(c * t) * Math.sin((d - b) * t / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};

/** Zvogëlon foton në JPEG (për ngarkim të shpejtë nga telefoni). */
export const shrink = (f: File, max = 1280, q = 0.82) => new Promise<Blob>((ok, no) => {
  const u = URL.createObjectURL(f), img = new Image();
  img.onload = () => {
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(u);
    c.toBlob(b => (b ? ok(b) : no(new Error('blob'))), 'image/jpeg', q);
  };
  img.onerror = () => { URL.revokeObjectURL(u); no(new Error('img')); };
  img.src = u;
});

export const inFrame = (() => { try { return window.self !== window.top; } catch { return true; } })();
export const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const initials = (n: string) => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
