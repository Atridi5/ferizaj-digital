import { useMemo, useState } from 'react';
import { useApp } from '../state';
import { PageHead, Chips, Spinner } from '../components/common';
import { Icon } from '../components/Icon';
import { AnnItem, EvCard, ReportCard, BizCard, annSort } from '../components/cards';
import { CAT, RCAT, RS, STEPS, BIZ } from '../lib/data';
import { norm } from '../lib/util';

export function Reports() {
  const { reports, loaded } = useApp();
  const [s, setS] = useState('Të gjitha'), [c, setC] = useState(''), [q, setQ] = useState('');
  const cnt = useMemo(() => { const o: Record<string, number> = {}; STEPS.forEach(x => { o[x] = 0; }); reports.forEach(r => { o[r.s] = (o[r.s] || 0) + 1; }); return o; }, [reports]);
  const l = reports.filter(r => (s === 'Të gjitha' || r.s === s) && (!c || r.c === c) && (!q || norm(`${r.t} ${r.d} ${r.l} ${r.c} ${r.id}`).includes(norm(q.trim()))));
  return (
    <section className="page">
      <PageHead crumb="Raportimet" title="Raportimet e qytetarëve"><p>Çdo problem i raportuar me foto, vendndodhje dhe status. Hape një raportim për të parë fotot dhe për të komentuar.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="sbar">{STEPS.map(x => <div key={x} className="sb" style={{ ['--c' as string]: RS[x] }}><span className="st">{x}</span><b>{cnt[x]}</b><i><u style={{ width: `${(cnt[x] / Math.max(reports.length, 1) * 100).toFixed(1)}%` }} /></i></div>)}</div>
        <div className="tools">
          <Chips list={['Të gjitha', ...STEPS]} cur={s} onPick={setS} label="Filtro sipas statusit" />
          <label className="sr" htmlFor="rfCat">Kategoria</label>
          <select id="rfCat" value={c} onChange={e => setC(e.target.value)}><option value="">Të gjitha kategoritë</option>{RCAT.map(x => <option key={x.k}>{x.k}</option>)}</select>
          <div className="sbx"><Icon n="search" /><label className="sr" htmlFor="rq">Kërko raportim</label><input id="rq" type="search" placeholder="Kërko raportim…" autoComplete="off" value={q} onChange={e => setQ(e.target.value)} /></div>
        </div>
        <p className="rcount" aria-live="polite">{l.length === 1 ? '1 raportim' : `${l.length} raportime`}</p>
        {!loaded ? <Spinner /> : <div className="rgrid">{l.length ? l.map(r => <ReportCard key={r.id} r={r} />) : <p className="empty">{reports.length ? 'Asnjë raportim nuk përputhet me filtrat.' : 'Ende nuk ka raportime. Bëhu i pari që lajmëron një problem.'}</p>}</div>}
        <div style={{ marginTop: 24 }}><a className="btn b-pri" href="#lajmero"><Icon n="plus" />Lajmëro një problem</a></div>
      </div>
    </section>
  );
}

export function Announcements() {
  const { anns, loaded, openPost } = useApp();
  const [c, setC] = useState('Të gjitha');
  const l = annSort(anns).filter(a => c === 'Të gjitha' || a.c === c);
  return (
    <section className="page">
      <PageHead crumb="Njoftime" title="Njoftime"><p>Ndërprerje të ujit dhe rrymës, punime në rrugë dhe vendime që prekin jetën e përditshme në qytet.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="pcta"><div><b>Ke një njoftim për qytetin?</b><p>Shpalle me llogarinë tënde. Shfaqet pasi ta kontrollojë administratori.</p></div><button className="btn b-pri" type="button" onClick={() => openPost('ann')}><Icon n="plus" />Shpall njoftim</button></div>
        <Chips list={['Të gjitha', ...Object.keys(CAT)]} cur={c} onPick={setC} label="Filtro njoftimet" />
        {!loaded ? <Spinner /> : <div className="alist two">{l.length ? l.map(a => <AnnItem key={a.id} a={a} />) : <p className="empty">{anns.length ? 'Nuk ka njoftime në këtë kategori.' : 'Ende nuk ka njoftime.'}</p>}</div>}
      </div>
    </section>
  );
}

export function Events() {
  const { evs, loaded, openPost } = useApp();
  const [c, setC] = useState('Të gjitha');
  const l = evs.filter(e => c === 'Të gjitha' || e.c === c);
  return (
    <section className="page">
      <PageHead crumb="Ngjarje" title="Ngjarje në qytet"><p>Koncerte, sport, panaire dhe aktivitete për të gjitha moshat. Ruaji ato që të interesojnë dhe komento.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="pcta"><div><b>Organizon një ngjarje?</b><p>Shpalle me llogarinë tënde. Shfaqet pasi ta kontrollojë administratori.</p></div><button className="btn b-pri" type="button" onClick={() => openPost('ev')}><Icon n="plus" />Shpall ngjarje</button></div>
        <Chips list={['Të gjitha', ...new Set(evs.map(e => e.c))]} cur={c} onPick={setC} label="Filtro ngjarjet" />
        {!loaded ? <Spinner /> : <div className="egrid">{l.length ? l.map(e => <EvCard key={e.id} e={e} />) : <p className="empty">Ende nuk ka ngjarje të planifikuara.</p>}</div>}
      </div>
    </section>
  );
}

export function Businesses() {
  const [c, setC] = useState('Të gjitha'), [q, setQ] = useState('');
  const l = BIZ.map((b, i) => ({ b, i })).filter(({ b }) => (c === 'Të gjitha' || b.c === c) && (!q || norm(`${b.n} ${b.c} ${b.a} ${b.d}`).includes(norm(q.trim())))).sort((a, b) => (b.b.p || 0) - (a.b.p || 0));
  return (
    <section className="page">
      <PageHead crumb="Bizneset" title="Udhëzuesi i bizneseve"><p>Gjej shpejt restorante, farmaci, mjeshtër dhe servise në Ferizaj. Partnerët shfaqen të parët.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="tools" style={{ marginTop: 0 }}>
          <div className="sbx" style={{ maxWidth: 480 }}><Icon n="search" /><label className="sr" htmlFor="bq">Kërko biznes</label><input id="bq" type="search" placeholder="Kërko sipas emrit ose shërbimit" autoComplete="off" value={q} onChange={e => setQ(e.target.value)} /></div>
          <span className="rcount" aria-live="polite" style={{ margin: 0 }}>{l.length === 1 ? '1 biznes' : `${l.length} biznese`}</span>
        </div>
        <Chips list={['Të gjitha', ...new Set(BIZ.map(b => b.c))]} cur={c} onPick={setC} label="Kategoritë e bizneseve" />
        <div className="biz">{l.length ? l.map(({ i }) => <BizCard key={i} i={i} />) : <p className="empty">Nuk u gjet asnjë biznes. Provo një fjalë tjetër.</p>}</div>
        <p className="smplnote">Emrat e bizneseve janë shembull derisa bizneset e vërteta të regjistrohen.</p>
        <div className="join"><div><h3>Ke biznes në Ferizaj?</h3><p>Shfaqe në udhëzues dhe arrij qytetarët që kërkojnë pikërisht atë që ofron ti.</p></div><a className="btn b-pri" href="#sponsore">Shiko paketat</a></div>
      </div>
    </section>
  );
}
