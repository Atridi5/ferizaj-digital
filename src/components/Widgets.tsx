import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { getWeather, wLabel, aqiLabel, dutyToday, getLines, nextDeps, type Weather, type Duty, type Line, ROUTES_GJ, gjUrl } from '../lib/city';
import { WD } from '../lib/util';

export function WeatherCard({ big }: { big?: boolean }) {
  const [w, setW] = useState<Weather | null | false>(null);
  useEffect(() => { getWeather().then(setW).catch(() => setW(false)); }, []);
  if (w === false) return <div className="wcard"><div className="wh"><b>Moti në Ferizaj</b></div><p className="cnote">Moti nuk u ngarkua tani.</p></div>;
  if (!w) return <div className="wcard"><div className="wh"><b>Moti në Ferizaj</b></div><div className="skel" style={{ height: 90 }} /></div>;
  const [lbl, ic] = wLabel(w.code), aq = w.aqi != null ? aqiLabel(w.aqi) : null;
  return (
    <div className="wcard">
      <div className="wh"><b>Moti në Ferizaj</b><small>tani</small></div>
      <div className="wnow"><span className="wic" aria-hidden="true">{ic}</span><div><b>{w.t}°</b><small>{lbl} · ndihet {w.feels}° · erë {w.wind} km/h</small></div></div>
      {aq && <div className="aq" style={{ ['--c' as string]: aq[1] }}><span className="aqd" /><div><b>Ajri: {aq[0]}</b><small>{big ? aq[2] : `Indeksi ${w.aqi}${w.pm25 != null ? ` · PM2.5 ${Math.round(w.pm25)} µg/m³` : ''}`}</small></div></div>}
      <div className="wdays">{w.days.slice(1, big ? 5 : 4).map(d => { const [l, i] = wLabel(d.code); return <div key={d.d} title={l}><small>{WD[new Date(d.d + 'T00:00').getDay()].replace('E ', '')}</small><span aria-hidden="true">{i}</span><b>{d.hi}°</b><small>{d.lo}°</small></div>; })}</div>
    </div>
  );
}

export function PharmacyCard() {
  const [l, setL] = useState<Duty[] | null>(null);
  useEffect(() => { dutyToday().then(setL).catch(() => setL([])); }, []);
  return (
    <div className="wcard">
      <div className="wh"><b>Farmacia kujdestare sot</b><a href="#sherbime" className="lnk">Java</a></div>
      {l === null ? <div className="skel" style={{ height: 60 }} /> : l.length ? l.map(p => (
        <div key={p.id} className="pharm">
          <span className="dic" style={{ ['--t' as string]: '#3a7d44' }}><Icon n="plus" /></span>
          <div><b>{p.name}</b><small>{[p.address, p.hours].filter(Boolean).join(' · ')}</small></div>
          {p.phone && <a className="btn b-soft" href={`tel:${p.phone.replace(/\s/g, '')}`} aria-label={`Thirr ${p.name}`}><Icon n="phone" /></a>}
        </div>
      )) : <p className="cnote">Farmacia kujdestare për sot ende nuk është shënuar. Për emergjencë mjekësore thirr <a href="tel:194">194</a>.</p>}
    </div>
  );
}

export function TransitCard() {
  const [l, setL] = useState<Line[] | null>(null);
  const [, tick] = useState(0);
  useEffect(() => { getLines().then(setL).catch(() => setL([])); const t = setInterval(() => tick(x => x + 1), 30000); return () => clearInterval(t); }, []);
  const rows = (l || []).map(x => ({ x, n: nextDeps(x, 1)[0] })).filter(r => r.n).sort((a, b) => a.n!.in - b.n!.in).slice(0, 3);
  return (
    <div className="wcard">
      <div className="wh"><b>Autobusët</b><a href="#transporti" className="lnk">Të gjitha</a></div>
      {l === null ? <div className="skel" style={{ height: 60 }} /> : rows.length ? rows.map(({ x, n }) => (
        <div key={x.id} className="dep"><span className="dic" style={{ ['--t' as string]: x.mode === 'train' ? '#1f2a44' : '#0891b2' }}><Icon n={x.mode === 'train' ? 'road' : 'dir'} /></span><div><b>{x.name}</b><small>{x.stop}</small></div><span className="dt2"><b>{n!.t}</b><small>{n!.in < 1 ? 'tani' : n!.in < 60 ? `për ${n!.in} min` : `për ${Math.floor(n!.in / 60)} orë`}</small></span></div>
      )) : <div className="gjm">{ROUTES_GJ.slice(0, 4).map(([n, s]) => <a key={s} href={gjUrl(s)} target="_blank" rel="noopener"><Icon n="dir" />{n}<Icon n="arrow" /></a>)}<small>Oraret e sotme nga Gjirafa Travel</small></div>}
    </div>
  );
}
