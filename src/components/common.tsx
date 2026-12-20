import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';
import { initials } from '../lib/util';

/** Dritare modale mbi <dialog> të shfletuesit: hapet kur shfaqet, mbyllet me Esc ose klik jashtë. */
export function Modal({ onClose, className = 'mdl', label, children, closeBtn = true }: { onClose: () => void; className?: string; label?: string; children: ReactNode; closeBtn?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  useEffect(() => {
    const d = ref.current!; try { if (!d.open) d.showModal(); } catch { d.setAttribute('open', ''); }
    const c = (e: Event) => { e.preventDefault(); closeRef.current(); };
    d.addEventListener('cancel', c);
    return () => { d.removeEventListener('cancel', c); try { d.close(); } catch { /* */ } };
  }, []);
  return (
    <dialog ref={ref} className={className} aria-label={label} onClick={e => { if (e.target === ref.current) onClose(); }}>
      {closeBtn && <button className="x" type="button" aria-label="Mbyll" onClick={onClose}><Icon n="x" /></button>}
      {children}
    </dialog>
  );
}

export function Chips({ list, cur, onPick, label }: { list: string[]; cur: string; onPick: (c: string) => void; label?: string }) {
  return (
    <div className="chips" role="group" aria-label={label} style={{ marginBottom: 14 }}>
      {list.map(c => <button key={c} className="chip" type="button" aria-pressed={c === cur} onClick={() => onPick(c)}>{c}</button>)}
    </div>
  );
}

const COLS = ['#1f2a44', '#8c2f39', '#2f5d62', '#4d4170', '#3a5a40', '#6b4226', '#7a3b5c', '#3b7fb0'];
export function Avatar({ name, url, size = 40, round = true, id }: { name?: string | null; url?: string | null; size?: 32 | 40 | 48 | 56 | 120; round?: boolean; id?: string }) {
  const seed = (id || name || '?').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return (
    <span className={`av s${size}${round ? ' round' : ''}`} style={{ ['--c' as string]: COLS[seed % COLS.length] }} aria-hidden="true">
      {url ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" /> : initials(name || '?')}
    </span>
  );
}

export function PageHead({ crumb, title, children }: { crumb: string; title: string; children?: ReactNode }) {
  return (
    <div className="w ph">
      <nav className="crumb" aria-label="Rruga"><a href="#ballina">Ballina</a><span>/</span><span>{crumb}</span></nav>
      <h1>{title}</h1>
      {children}
    </div>
  );
}

export const Spinner = () => <div className="loadrow"><div className="spin" role="status" aria-label="Duke u ngarkuar" /></div>;
