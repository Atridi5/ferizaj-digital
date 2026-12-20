import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state';
import { Icon } from '../components/Icon';
import { AnnItem, EvCard, ReportCard, annSort } from '../components/cards';
import { CONFIG } from '../lib/config';
import { XMAS, NEW_YEAR, inFrame } from '../lib/util';
import { EMERGENCY } from '../lib/data';
import { WeatherCard, PharmacyCard, TransitCard } from '../components/Widgets';
import { PollCard } from '../components/PollCard';
import { supabase } from '../lib/supabase';
import { pollOpen, type Poll } from '../lib/city';

declare global { interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void } }

/** Videoja e Ferizajit. iframe-i #vifr krijohet që në index.html (para se të ngarkohet aplikacioni),
 *  këtu vetëm vendoset mbi ballinë dhe kontrollohet; posteri lëviz derisa të nisë videoja. */
function HeroVideo() {
  const box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const V = CONFIG.video, S = CONFIG.videoStart;
  useEffect(() => {
    const wrap = document.getElementById('vearly') as HTMLDivElement | null, ifr = document.getElementById('vifr') as HTMLIFrameElement | null;
    if (!wrap || !ifr || inFrame || location.protocol === 'file:') return;
    if (!ifr.src) ifr.src = `https://www.youtube.com/embed/${V}?autoplay=1&mute=1&start=${S}&controls=0&playsinline=1&rel=0&iv_load_policy=3&disablekb=1&fs=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
    const place = () => {
      const r = box.current?.getBoundingClientRect(); if (!r) return;
      Object.assign(wrap.style, { top: r.top + scrollY + 'px', left: r.left + scrollX + 'px', width: r.width + 'px', height: r.height + 'px', visibility: 'visible' });
    };
    place();
    const ro = new ResizeObserver(place); ro.observe(box.current!); ro.observe(document.body);
    let player: any = (window as any).__fdPlayer || null, dead = false;
    const kick = () => { try { if (!player?.playVideo) return; player.mute(); if ((player.getCurrentTime?.() || 0) < S - 1) player.seekTo(S, true); player.playVideo(); } catch { /* */ } };
    const attach = () => {
      if (dead || !window.YT?.Player) return;
      if (player) { kick(); if (player.getPlayerState?.() === 1) setOn(true); return; }
      player = (window as any).__fdPlayer = new window.YT.Player(ifr, {
        events: {
          onReady: () => { kick(); [400, 1200, 2500].forEach(t => setTimeout(kick, t)); },
          onStateChange: (e: any) => { if (e.data === 1) setOn(true); else if (e.data === 0) { e.target.seekTo(S, true); e.target.playVideo(); } else if (e.data === 2 || e.data === -1 || e.data === 5) setTimeout(kick, 300); },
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
    return () => {
      dead = true; ro.disconnect(); wrap.style.visibility = 'hidden';
      try { player?.pauseVideo?.(); } catch { /* */ }
      ['touchstart', 'pointerdown', 'scroll', 'keydown'].forEach(n => removeEventListener(n, wake));
    };
  }, [S, V]);
  return (
    <div ref={box} className={`vbg${on ? ' on' : ''}`}>
      <img className="vposter" src={`https://i.ytimg.com/vi/${V}/maxresdefault.jpg`} alt="" fetchPriority="high" onError={e => { const im = e.currentTarget; if (!im.src.includes('hqdefault')) im.src = `https://i.ytimg.com/vi/${V}/hqdefault.jpg`; }} />
    </div>
  );
}

const QA: [string, string, string, string][] = [
  ['lajmero', 'plus', '#e11d48', 'Lajmëro problem'],
  ['njoftime', 'mega', '#7c3aed', 'Njoftime'],
  ['ngjarje', 'cal', '#16a34a', 'Ngjarje'],
  ['bizneset', 'shop', '#ea580c', 'Bizneset'],
  ['sherbime', 'doc', '#0f766e', 'Shërbime'],
  ['transporti', 'dir', '#0891b2', 'Autobusët'],
  ['oferta', 'star', '#b08d57', 'Ofertat'],
  ['pune', 'users', '#1f2a44', 'Punë'],
  ['raportimet', 'photo', '#f59e0b', 'Raportimet'],
  ['humbura', 'search', '#c8102e', 'Të humbura'],
  ['sondazhe', 'check', '#5b4b8a', 'Sondazhe'],
  ['harta', 'layers', '#2563eb', 'Harta'],
];

function Today() {
  return (
    <div className="w sec2">
      <div className="sh"><h2>Sot në Ferizaj</h2></div>
      <div className="today"><WeatherCard /><PharmacyCard /><TransitCard /></div>
    </div>
  );
}

function WeekPoll() {
  const [poll, setPoll] = useState<Poll | null>(null);
  useEffect(() => {
    supabase.from('polls').select('*').eq('status', 'open').order('created_at', { ascending: false }).limit(5).then(({ data }) => setPoll(((data as Poll[]) || []).find(pollOpen) || null));
  }, []);
  if (!poll) return null;
  return (
    <div className="w sec2">
      <div className="sh"><h2>Sondazhi i javës</h2><a href="#sondazhe">Të gjitha<Icon n="arrow" /></a></div>
      <div className="pollw"><PollCard p={poll} compact /></div>
    </div>
  );
}

export default function Home() {
  const { anns, evs, reports, loaded, setAssistantOpen } = useApp();
  return (
    <section className="page home">
      <div className="w hero">
        <div className="hvid">
          <HeroVideo />
          <div className="vshade" />
          <div className="hin">
            <span className="hpill">{XMAS ? `Gëzuar Vitin e Ri ${NEW_YEAR}!` : 'Portali qytetar i Ferizajt'}</span>
            <h1 className="htitle">Ferizaj <span>Digital</span></h1>
            <p className="lead">Qyteti yt, në një vend.</p>
            <div className="hbtns">
              <a className="btn b-white" href="#lajmero"><Icon n="plus" />Lajmëro një problem</a>
              <button className="btn glassd" type="button" onClick={() => setAssistantOpen(true)}><Icon n="spark" />Pyet asistentin</button>
            </div>
          </div>
        </div>
      </div>

      <div className="w sec2">
        <h2 className="sr">Shërbimet</h2>
        <nav className="apps" aria-label="Shërbimet">{QA.map(([h, ic, c, b]) => <a key={h} className="app" href={'#' + h} style={{ ['--t' as string]: c }}><span className="ai"><Icon n={ic} /></span><span className="al">{b}</span></a>)}</nav>
      </div>

      <Today />

      <div className="w sec2">
        <div className="sh"><h2>Njoftimet e fundit</h2><a href="#njoftime">Të gjitha<Icon n="arrow" /></a></div>
        <div className="alist two">{anns.length ? annSort(anns).slice(0, 4).map(a => <AnnItem key={a.id} a={a} />) : <p className="empty">{loaded ? 'Ende nuk ka njoftime.' : 'Duke u ngarkuar…'}</p>}</div>
      </div>

      <div className="w sec2">
        <div className="sh"><h2>Ngjarjet e ardhshme</h2><a href="#ngjarje">Kalendari<Icon n="arrow" /></a></div>
        <div className="hrow">{evs.length ? evs.slice(0, 3).map(e => <EvCard key={e.id} e={e} />) : <p className="empty">{loaded ? 'Ende nuk ka ngjarje të planifikuara.' : 'Duke u ngarkuar…'}</p>}</div>
      </div>

      <div className="w sec2">
        <div className="sh"><h2>Raportimet e fundit</h2><a href="#raportimet">Të gjitha<Icon n="arrow" /></a></div>
        <div className="hrow">{reports.length ? reports.slice(0, 3).map(r => <ReportCard key={r.id} r={r} />) : <p className="empty">{loaded ? 'Ende nuk ka raportime. Bëhu i pari që lajmëron një problem.' : 'Duke u ngarkuar…'}</p>}</div>
      </div>

      <WeekPoll />

      <div className="w sec2" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <aside className="ad" aria-label="Reklamë e sponsorizuar">
          <div><span className="lbl">Sponsorizuar</span><h3>Restorant Ura</h3><p>Drekë ditore për punëtorët dhe studentët, çdo ditë nga ora 12:00 deri në 16:00, në qendër të qytetit.</p></div>
          <div className="adb">3,50€<small>dreka ditore</small></div>
        </aside>
        <p className="adn">Dëshiron biznesin tënd këtu? <a href="#sponsore">Shiko paketat e reklamimit</a></p>
        <div className="emrow" aria-label="Numrat e emergjencës">{EMERGENCY.map(([n, t]) => <a key={t} href={'tel:' + t}><b>{t}</b><span>{n.replace(' e përgjithshme', '')}</span></a>)}</div>
      </div>
    </section>
  );
}
