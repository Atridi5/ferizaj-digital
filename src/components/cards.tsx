import { Icon } from './Icon';
import { useApp } from '../state';
import type { Ann, Ev, Report } from '../lib/types';
import { CAT, ECOL, RS, BC, BIZ, bizPh, openNow, rcat } from '../lib/data';
import { day, MS, MON, WD, rel } from '../lib/util';

export const annState = (a: Ann) => (a.d <= 0 && a.e >= 0 ? 0 : a.d > 0 ? 1 : 2);
export const annSort = (l: Ann[]) => l.slice().sort((x, y) => annState(x) - annState(y) || x.d - y.d);

export function AnnItem({ a }: { a: Ann }) {
  const { openDetail } = useApp();
  const d = day(a.d), s = annState(a);
  return (
    <article className="an" data-a={a.id}>
      <div className="dt"><b>{d.getDate()}</b><span>{MS[d.getMonth()]}</span></div>
      <div>
        <span className="tag" style={{ ['--c' as string]: CAT[a.c] || '#6b6a70' }}>{a.c}</span>
        <h3>{a.t}</h3>
        {a.b && <p>{a.b}</p>}
        <div className="meta">
          {a.h && <span><Icon n="clock" />{a.h}</span>}
          <span className={s === 0 ? 'live' : ''}>{s === 0 ? '● Aktive tani' : s === 1 ? rel(d) : 'Përfundoi'}</span>
        </div>
        <button className="lnk cbtn" type="button" onClick={() => openDetail('ann', a.id)}><Icon n="chat" />Komentet{a.by ? ` · nga ${a.by}` : ''}</button>
      </div>
    </article>
  );
}

export function EvCard({ e }: { e: Ev }) {
  const { saved, toggleSave, openDetail } = useApp();
  const d = day(e.d), id = 'e' + e.id, on = saved.has(id);
  return (
    <article className="ec" data-ev={e.id}>
      <div className="et" style={{ ['--c' as string]: ECOL[e.c] || '#1f2a44' }}>
        <div><b>{d.getDate()}</b><span className="mo">{MON[d.getMonth()]}</span></div>
        <div className="er"><span>{WD[d.getDay()]}</span><em>{e.c}</em></div>
      </div>
      <div className="eb">
        <h3>{e.t}</h3>
        {e.b && <p className="evb">{e.b}</p>}
        <div className="meta">{e.p && <span><Icon n="pin" />{e.p}</span>}{e.h && <span><Icon n="clock" />{e.h}</span>}</div>
        <div className="ef">
          <small>{rel(d)}</small>
          <span style={{ display: 'flex', gap: 6 }}>
            <button className="chip" type="button" onClick={() => openDetail('ev', e.id)} aria-label="Komentet"><Icon n="chat" /></button>
            <button className="chip sv" type="button" aria-pressed={on} onClick={() => toggleSave(id)}><Icon n="bm" />{on ? 'E ruajtur' : 'Ruaj'}</button>
          </span>
        </div>
      </div>
    </article>
  );
}

export function Thumb({ r, cls = '' }: { r: Report; cls?: string }) {
  const k = rcat(r.c), u = r.photos[0];
  return u ? <img className={cls} src={u} alt="" loading="lazy" /> : <span className={`ph0 ${cls}`} style={{ ['--t' as string]: k.t }}><Icon n={k.i} /></span>;
}

export function ReportCard({ r }: { r: Report }) {
  const { openReport, focusRep } = useApp();
  const n = r.photos.length;
  return (
    <article className="rc">
      <button className="rimg" type="button" onClick={() => openReport(r.id)} aria-label={`Hap raportimin ${r.id}`}>
        <Thumb r={r} />
        <span className="st" style={{ ['--c' as string]: RS[r.s] }}>{r.s}</span>
        {n > 0 && <span className="pc"><Icon n="cam" />{n}</span>}
      </button>
      <div className="rcb">
        <small>{r.v === 'pending' && <><span className="vb v-pending">Në verifikim</span> </>}{r.id} · {rel(new Date(r.ts))}</small>
        <h3>{r.t}</h3>
        <p>{r.c} · {r.l}</p>
        <div className="rca">
          <button className="lnk" type="button" onClick={() => openReport(r.id)}><Icon n="eye" />Shiko{n ? ' fotot' : ''}</button>
          {r.lng != null && <button className="lnk" type="button" onClick={() => focusRep(r.id)}><Icon n="pin" />Në hartë</button>}
        </div>
      </div>
    </article>
  );
}

const ini = (n: string) => n.split(' ').slice(-2).map(w => w[0]).join('').toUpperCase();
export function BizCard({ i }: { i: number }) {
  const { openBiz } = useApp();
  const b = BIZ[i], o = openNow(b.h);
  return (
    <article className={`bc${b.p ? ' p' : ''}`}>
      <button className="bimg" type="button" onClick={() => openBiz(i)} aria-label={`Hap ${b.n}`}><img src={bizPh(i)[0]} alt="" loading="lazy" /></button>
      <div className="bh">
        <span className="av" style={{ ['--c' as string]: BC[b.c] }}>{ini(b.n)}</span>
        <div><h3>{b.n}</h3><small>{b.c}</small></div>
        {b.p ? <span className="pb">Partner</span> : null}
      </div>
      <p>{b.d}</p>
      <div className="meta">
        <span><Icon n="pin" />{b.a}</span>
        <span><Icon n="clock" />{b.h === '0–24' ? '24 orë' : b.h}</span>
        {o !== null && <span className={o ? 'op' : ''}>{o ? 'Hapur tani' : 'Mbyllur tani'}</span>}
      </div>
      <div className="rca"><button className="lnk" type="button" onClick={() => openBiz(i)}><Icon n="eye" />Foto dhe detaje</button></div>
    </article>
  );
}
