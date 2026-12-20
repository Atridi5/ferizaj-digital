import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state';
import { Icon } from '../components/Icon';
import { AnnItem, EvCard, ReportCard, annSort, annState } from '../components/cards';
import { CONFIG } from '../lib/config';
import { makeMap, prep3D, spinner } from '../lib/maps';
import { drawPins } from '../components/MapPins';
import { XMAS, NEW_YEAR, RM, inFrame, go } from '../lib/util';
import { EMERGENCY } from '../lib/data';
import { WeatherCard, PharmacyCard, TransitCard } from '../components/Widgets';
import { PollCard } from '../components/PollCard';
import { supabase } from '../lib/supabase';
import { pollOpen, type Poll } from '../lib/city';
import { fmt } from '../lib/util';

declare global { interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void } }

/** Videoja e Ferizajit: iframe-i ngarkohet menjëherë me faqen dhe nis vetë nga 2:00, pa zë. */
function HeroVideo() {
  const ifr = useRef<HTMLIFrameElement>(null);
  const [on, setOn] = useState(false);
  const V = CONFIG.video, S = CONFIG.videoStart;
  const src = `https://www.youtube.com/embed/${V}?autoplay=1&mute=1&start=${S}&controls=0&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&fs=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
  useEffect(() => {
    if (inFrame || location.protocol === 'file:') return;
    let player: any = null, dead = false;
    const kick = () => { try { if (!player?.playVideo) return; player.mute(); if ((player.getCurrentTime?.() || 0) < S - 1) player.seekTo(S, true); player.playVideo(); } catch { /* */ } };
    const attach = () => {
      if (dead || !ifr.current || !window.YT?.Player) return;
      player = new window.YT.Player(ifr.current, {
        events: {
          onReady: () => { kick(); [500, 1500, 3000].forEach(t => setTimeout(kick, t)); },
          onStateChange: (e: any) => { if (e.data === 1) setOn(true); else if (e.data === 0) { e.target.seekTo(S, true); e.target.playVideo(); } else if (e.data === 2 || e.data === -1 || e.data === 5) setTimeout(kick, 400); },
        },
      });
    };
    if (window.YT?.Player) attach();
    else {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev?.(); attach(); };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) { const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true; document.head.appendChild(s); }
    }
    const wake = () => kick();
    ['touchstart', 'pointerdown', 'scroll', 'keydown'].forEach(n => addEventListener(n, wake, { passive: true, once: true }));
    return () => { dead = true; ['touchstart', 'pointerdown', 'scroll', 'keydown'].forEach(n => removeEventListener(n, wake)); };
  }, [S]);
  return (
    <div className={`vbg${on ? ' on' : ''}`}>
      {!inFrame && <iframe ref={ifr} src={src} title="Ferizaj, video e qytetit" allow="autoplay; encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" tabIndex={-1} />}
      <img className="vposter" style={{ zIndex: 1 }} src={`https://i.ytimg.com/vi/${V}/maxresdefault.jpg`} alt="" fetchPriority="high" onError={e => { const im = e.currentTarget; if (!im.src.includes('hqdefault')) im.src = `https://i.ytimg.com/vi/${V}/hqdefault.jpg`; }} />
    </div>
  );
}

function HeroMap() {
  const { reports, openReport } = useApp();
  const wrap = useRef<HTMLDivElement>(null), el = useRef<HTMLDivElement>(null), map = useRef<any>(null);
  const [st, setSt] = useState<'idle' | 'load' | 'ok' | 'fail'>('idle');
  useEffect(() => {
    let sp: any = null, dead = false;
    const io = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return; io.disconnect(); setSt('load');
      makeMap(el.current!, { zoom: 16.3, pitch: 62, bearing: -28, maxPitch: 70, scrollZoom: false }).then(m => {
        if (dead) { m.remove(); return; }
        map.current = m; prep3D(m); setSt('ok'); sp = spinner(m, wrap.current!); sp.set(!RM);
      }, () => setSt('fail'));
    }, { rootMargin: '200px' });
    io.observe(wrap.current!);
    return () => { dead = true; io.disconnect(); sp?.destroy(); try { map.current?.remove(); } catch { /* */ } map.current = null; };
  }, []);
  useEffect(() => { if (st === 'ok') drawPins(map.current, reports, openReport); }, [st, reports, openReport]);
  return (
    <div className="hmap" ref={wrap}>
      <div className="mapc" ref={el} aria-label="Harta 3D satelitore e qendrës së Ferizajit" />
      {(st === 'idle' || st === 'load') && <div className="mload gridbg">Duke ngarkuar hartën 3D…</div>}
      {st === 'fail' && <div className="hfb gridbg"><span className="glass">Harta 3D nuk u ngarkua në këtë pajisje. Provo përsëri më vonë.</span></div>}
      <div className="htop"><span className="glass htag"><b></b>Pamje satelitore 3D · Qendra e Ferizajit</span></div>
    </div>
  );
}

const QA: [string, string, string, string, string][] = [
  ['lajmero', 'plus', '#f43f5e', 'Lajmëro', 'Pin në hartë, foto dhe Street View'],
  ['harta', 'layers', '#0891b2', 'Harta 3D', 'Qyteti në satelit dhe 3D'],
  ['raportimet', 'photo', '#f59e0b', 'Raportimet', 'Problemet dhe fotot e qytetarëve'],
  ['njoftime', 'mega', '#7c3aed', 'Njoftime', 'Ujë, rrymë, punime, vendime'],
  ['ngjarje', 'cal', '#16a34a', 'Ngjarje', 'Koncerte, sport, panaire'],
  ['bizneset', 'shop', '#ea580c', 'Bizneset', 'Restorante, farmaci, mjeshtër'],
  ['oferta', 'star', '#b08d57', 'Ofertat', 'Zbritjet e javës'],
  ['pune', 'doc', '#1f2a44', 'Punë', 'Vende pune në qytet'],
  ['transporti', 'dir', '#0891b2', 'Autobusët', 'Nisjet e radhës'],
  ['humbura', 'search', '#c8102e', 'Të humbura', 'Humbe apo gjete diçka?'],
  ['sondazhe', 'check', '#5b4b8a', 'Sondazhe', 'Thuaj mendimin tënd'],
  ['lagjet', 'users', '#2f5d62', 'Lagjet', 'Bisedo me fqinjët'],
];

function HomeExtras() {
  const [poll, setPoll] = useState<Poll | null>(null), [offers, setOffers] = useState<any[]>([]), [jobs, setJobs] = useState<any[]>([]);
  useEffect(() => {
    const t = new Date().toISOString().slice(0, 10);
    supabase.from('polls').select('*').eq('status', 'open').order('created_at', { ascending: false }).limit(5).then(({ data }) => setPoll(((data as Poll[]) || []).find(pollOpen) || null));
    supabase.from('offers').select('id,business,title,discount').eq('status', 'published').or(`valid_until.is.null,valid_until.gte.${t}`).order('created_at', { ascending: false }).limit(3).then(({ data }) => setOffers(data || []));
    supabase.from('jobs').select('id,title,company,kind,deadline').eq('status', 'published').or(`deadline.is.null,deadline.gte.${t}`).order('created_at', { ascending: false }).limit(3).then(({ data }) => setJobs(data || []));
  }, []);
  return (
    <div className="w sec" style={{ paddingBottom: 0 }}>
      <div className="sh"><h2>Sot në Ferizaj</h2></div>
      <div className="wgrid"><WeatherCard /><PharmacyCard /><TransitCard /></div>
      {(poll || offers.length > 0 || jobs.length > 0) && <div className="wgrid" style={{ marginTop: 16 }}>
        {poll && <div><div className="sh" style={{ marginBottom: 10 }}><h3 style={{ fontSize: 20 }}>Sondazhi i javës</h3><a href="#sondazhe">Të gjitha<Icon n="arrow" /></a></div><PollCard p={poll} compact /></div>}
        {offers.length > 0 && <div className="wcard"><div className="wh"><b>Ofertat e javës</b><a className="lnk" href="#oferta">Të gjitha</a></div>{offers.map(o => <a key={o.id} className="mini2" href="#oferta"><span className="disc s">{o.discount || '%'}</span><span><b>{o.title}</b><small>{o.business}</small></span></a>)}</div>}
        {jobs.length > 0 && <div className="wcard"><div className="wh"><b>Punë në Ferizaj</b><a className="lnk" href="#pune">Të gjitha</a></div>{jobs.map(j => <a key={j.id} className="mini2" href="#pune"><span className="dic" style={{ ['--t' as string]: '#1f2a44' }}><Icon n="doc" /></span><span><b>{j.title}</b><small>{j.company}{j.deadline ? ` · afati ${fmt(new Date(j.deadline + 'T00:00'))}` : ''}</small></span></a>)}</div>}
      </div>}
    </div>
  );
}

export default function Home() {
  const { anns, evs, reports, loaded, setAssistantOpen } = useApp();
  const done = reports.filter(r => r.s === 'E zgjidhur').length;
  return (
    <section className="page">
      <div className="w hero">
        <div className="hvid">
          <HeroVideo />
          <div className="vshade" />
          {XMAS && <svg className="orn xmas" viewBox="0 0 220 150" aria-hidden="true"><g stroke="rgb(255 255 255/.55)" strokeWidth="1.2"><path d="M40 0v70M110 0v104M180 0v52" /></g><circle cx="40" cy="84" r="15" fill="#b08d57" /><circle cx="110" cy="120" r="19" fill="#c8102e" /><circle cx="180" cy="66" r="13" fill="#f2f1ee" /><g fill="rgb(255 255 255/.45)"><circle cx="35" cy="78" r="4" /><circle cx="103" cy="112" r="5" /><circle cx="176" cy="61" r="3.5" /></g><g fill="#d9bf8f"><rect x="35" y="66" width="10" height="6" rx="1.5" /><rect x="104" y="98" width="12" height="7" rx="1.5" /><rect x="175" y="50" width="10" height="6" rx="1.5" /></g></svg>}
          <div className="hin">
            <span className="kick">{XMAS ? `Gëzuar Vitin e Ri ${NEW_YEAR}! · Portali qytetar i Ferizajt` : 'Portali qytetar i Ferizajt'}</span>
            <h1 className="htitle"><span className="t1">Ferizaj</span><span className="t2">Digital</span></h1>
            <p className="lead">Qyteti yt, në një vend: njoftimet, ngjarjet, bizneset dhe shërbimet, dhe raportimi i problemeve me pin në hartë, foto dhe Street View.</p>
            <div className="hbtns">
              <a className="btn b-white" href="#lajmero"><Icon n="plus" />Lajmëro një problem</a>
              <button className="btn glassd" type="button" onClick={() => setAssistantOpen(true)}><Icon n="spark" />Pyet asistentin</button>
            </div>
            <div className="quick chips" style={{ justifyContent: 'center', marginTop: 18 }}>
              <button className="chip" type="button" onClick={() => go('bizneset')}>Farmaci</button>
              <button className="chip" type="button" onClick={() => go('ngjarje')}>Ngjarje këtë javë</button>
              <button className="chip" type="button" onClick={() => go('njoftime')}>Ndërprerje uji e rryme</button>
              <button className="chip" type="button" onClick={() => go('sherbime')}>Certifikatë lindjeje</button>
            </div>
          </div>
          <span className="scrollhint" aria-hidden="true" />
        </div>
      </div>

      <div className="w sec" style={{ paddingBottom: 0 }}>
        <div className="sh"><div><h2>Ferizaj në 3D</h2><p>Qendra e qytetit në satelit, me ndërtesat në 3D dhe pinet e raportimeve.</p></div><a href="#harta">Hap hartën e plotë<Icon n="arrow" /></a></div>
        <HeroMap />
      </div>

      <div className="w sec" style={{ paddingBottom: 0 }}>
        <h2 className="sr">Shërbime të shpejta</h2>
        <div className="qa">{QA.map(([h, ic, c, b, s]) => <a key={h} className="qt" href={'#' + h} style={{ ['--t' as string]: c }}><span className="ic"><Icon n={ic} /></span><b>{b}</b><small>{s}</small></a>)}</div>
        <div className="stats" aria-label="Sot në Ferizaj">
          <div><b>{loaded ? anns.filter(a => annState(a) === 0).length : '–'}</b><span>njoftime aktive</span></div>
          <div><b>{loaded ? evs.filter(e => e.d >= 0 && e.d <= 7).length : '–'}</b><span>ngjarje këtë javë</span></div>
          <div><b>{loaded ? done : '–'}</b><span>raportime të zgjidhura</span></div>
        </div>
      </div>

      <HomeExtras />

      <div className="w sec">
        <div className="h2col">
          <div><div className="sh"><h2>Njoftimet e fundit</h2><a href="#njoftime">Të gjitha<Icon n="arrow" /></a></div>
            <div className="alist">{anns.length ? annSort(anns).slice(0, 3).map(a => <AnnItem key={a.id} a={a} />) : <p className="empty">{loaded ? 'Ende nuk ka njoftime.' : 'Duke u ngarkuar…'}</p>}</div></div>
          <div><div className="sh"><h2>Raportimet e fundit</h2><a href="#raportimet">Të gjitha<Icon n="arrow" /></a></div>
            <div className="hrow r2">{reports.length ? reports.slice(0, 3).map(r => <ReportCard key={r.id} r={r} />) : <p className="empty">{loaded ? 'Ende nuk ka raportime. Bëhu i pari që lajmëron një problem.' : 'Duke u ngarkuar…'}</p>}</div></div>
        </div>
      </div>

      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="sh"><h2>Ngjarjet e ardhshme</h2><a href="#ngjarje">Kalendari<Icon n="arrow" /></a></div>
        <div className="hrow">{evs.length ? evs.slice(0, 3).map(e => <EvCard key={e.id} e={e} />) : <p className="empty">{loaded ? 'Ende nuk ka ngjarje të planifikuara.' : 'Duke u ngarkuar…'}</p>}</div>
        <aside className="ad" aria-label="Reklamë e sponsorizuar" style={{ marginTop: 40 }}>
          <div><span className="lbl">Sponsorizuar</span><h3>Restorant Ura</h3><p>Drekë ditore për punëtorët dhe studentët, çdo ditë nga ora 12:00 deri në 16:00, në qendër të qytetit.</p></div>
          <div className="adb">3,50€<small>dreka ditore</small></div>
        </aside>
        <p className="adn">Dëshiron biznesin tënd këtu? <a href="#sponsore">Shiko paketat e reklamimit</a></p>
        <div className="duo" style={{ marginTop: 28 }}>
          <div className="cta2"><span className="lbl">Për bizneset</span><h3>Shfaqe biznesin tënd para qytetarëve të Ferizajit</h3><p>Listim në udhëzues, banner në ballinë dhe sponsorizim i rubrikave.</p><a className="btn b-white" href="#sponsore">Shiko paketat</a></div>
          <div className="emc"><h3>Numrat e emergjencës</h3><ul>{EMERGENCY.map(([n, t]) => <li key={t}><a href={'tel:' + t}>{n.replace(' e përgjithshme', '')} <b>{t}</b></a></li>)}</ul></div>
        </div>
      </div>
    </section>
  );
}
