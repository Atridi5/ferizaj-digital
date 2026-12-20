import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state';
import { Icon, Logo } from './Icon';
import { Avatar } from './common';
import { GlobalSearch } from './Search';
import { supabase } from '../lib/supabase';
import { EMERGENCY } from '../lib/data';
import { isEmail, toast, XMAS, RM } from '../lib/util';
import { getLang, setLang } from '../lib/i18n';

const NAV: [string, string, string, string][] = [
  ['ballina', 'Ballina', 'home', '#141416'], ['harta', 'Harta 3D', 'layers', '#0891b2'], ['lajmero', 'Lajmëro problem', 'plus', '#f43f5e'],
  ['raportimet', 'Raportimet', 'photo', '#f59e0b'], ['njoftime', 'Njoftime', 'mega', '#7c3aed'], ['ngjarje', 'Ngjarje', 'cal', '#16a34a'],
  ['bizneset', 'Bizneset', 'shop', '#ea580c'], ['oferta', 'Ofertat e javës', 'star', '#b08d57'], ['pune', 'Punë në Ferizaj', 'doc', '#1f2a44'],
  ['sondazhe', 'Sondazhe', 'check', '#5b4b8a'], ['humbura', 'Të humbura e të gjetura', 'search', '#c8102e'], ['transporti', 'Autobusët dhe treni', 'dir', '#0891b2'],
  ['lagjet', 'Grupet e lagjeve', 'users', '#2f5d62'], ['sherbime', 'Shërbime dhe farmacitë', 'doc', '#0f766e'], ['sponsore', 'Sponsorët', 'heart', '#db2777'],
];

function AccountButton() {
  const { user, profile, unread, isAdmin, requireAuth, setDlg } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const c = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener('click', c); return () => document.removeEventListener('click', c); }, []);
  if (!user) return <button className="hib accb" type="button" aria-label="Hyr ose krijo llogari" onClick={() => requireAuth('', () => {})}><Icon n="user" /></button>;
  const nm = profile?.full_name || profile?.username || user.email?.split('@')[0] || 'Ti';
  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button className="hib accb" type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`Llogaria ime: ${nm}`} onClick={() => setOpen(o => !o)}>
        <Avatar name={nm} url={profile?.avatar_url} size={40} id={user.id} />
        {unread > 0 && <span className="badge-n">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="amenu" role="menu" onClick={() => setOpen(false)}>
          <div className="who"><Avatar name={nm} url={profile?.avatar_url} size={40} id={user.id} /><div><b>{nm}</b><small>{profile ? '@' + profile.username : user.email}</small></div></div>
          <a role="menuitem" href={profile ? `#profili/${profile.username}` : '#profili'}><Icon n="user" />Profili im</a>
          <a role="menuitem" href="#mesazhet"><Icon n="chat" />Mesazhet{unread > 0 && <span className="n">{unread}</span>}</a>
          <a role="menuitem" href="#shoket"><Icon n="users" />Shokët</a>
          <a role="menuitem" href="#lagjet"><Icon n="home" />Grupi i lagjes</a>
          <button role="menuitem" type="button" onClick={() => setDlg({ k: 'editProfile' })}><Icon n="edit" />Ndrysho profilin</button>
          <button role="menuitem" type="button" onClick={() => setDlg({ k: 'notify' })}><Icon n="mega" />Njoftimet në telefon</button>
          {isAdmin && <a role="menuitem" href="#admin"><Icon n="shield" />Paneli i administratorit</a>}
          <button role="menuitem" type="button" onClick={async () => { await supabase.auth.signOut(); toast('Dole nga llogaria.'); }}><Icon n="logout" />Dil</button>
        </div>
      )}
    </div>
  );
}

export function Header({ route }: { route: string }) {
  const [dw, setDw] = useState(false);
  const { user, unread } = useApp();
  useEffect(() => { setDw(false); }, [route]);
  return (
    <>
      <header className="top">
        <div className="w hd">
          <a className="logo" href="#ballina" aria-label="Ferizaj Digital, ballina"><Logo /><span>Ferizaj Digital<small>Portali qytetar</small></span></a>
          <GlobalSearch />
          <nav id="hnav" aria-label="Menyja kryesore">
            {NAV.filter(n => ['harta', 'raportimet', 'njoftime', 'ngjarje', 'bizneset'].includes(n[0])).map(([k, v]) => <a key={k} href={'#' + k} aria-current={route === k ? 'page' : undefined}>{v}</a>)}
          </nav>
          <div className="hacts">
            <a className="btn b-pri cta" href="#lajmero"><Icon n="plus" />Lajmëro</a>
            <button className="lang" type="button" data-notr onClick={() => setLang(getLang() === 'en' ? 'sq' : 'en')} aria-label={getLang() === 'en' ? 'Shqip' : 'English'}>{getLang() === 'en' ? 'SQ' : 'EN'}</button>
            {user && <a className="hib" href="#mesazhet" aria-label={`Mesazhet${unread ? `, ${unread} të palexuara` : ''}`}><Icon n="chat" />{unread > 0 && <span className="badge-n">{unread > 9 ? '9+' : unread}</span>}</a>}
            <AccountButton />
            <button id="menuBtn" type="button" aria-label="Hap menunë" aria-haspopup="dialog" onClick={() => setDw(true)}><Icon n="menu" /></button>
          </div>
        </div>
      </header>
      {dw && <Drawer route={route} onClose={() => setDw(false)} />}
      <BottomNav route={route} onMore={() => setDw(true)} />
    </>
  );
}

function Drawer({ route, onClose }: { route: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { user, profile } = useApp();
  useEffect(() => { const d = ref.current!; try { d.showModal(); } catch { d.setAttribute('open', ''); } const c = (e: Event) => { e.preventDefault(); onClose(); }; d.addEventListener('cancel', c); return () => d.removeEventListener('cancel', c); }, [onClose]);
  return (
    <dialog id="drawer" ref={ref} aria-label="Menyja" onClick={e => { if (e.target === ref.current || (e.target as HTMLElement).closest('a')) onClose(); }}>
      <div className="dw">
        <div className="dwh"><span className="logo">Menyja</span><button className="ib" type="button" aria-label="Mbyll menunë" onClick={onClose}><Icon n="x" /></button></div>
        <nav aria-label="Të gjitha faqet">
          {NAV.map(([k, v, ic, c]) => <a key={k} href={'#' + k} aria-current={route === k ? 'page' : undefined}><span className="dic" style={{ ['--t' as string]: c }}><Icon n={ic} /></span>{v}</a>)}
          {user && <>
            <a href={profile ? `#profili/${profile.username}` : '#profili'} aria-current={route === 'profili' ? 'page' : undefined}><span className="dic"><Icon n="user" /></span>Profili im</a>
            <a href="#shoket" aria-current={route === 'shoket' ? 'page' : undefined}><span className="dic"><Icon n="users" /></span>Shokët</a>
            <a href="#mesazhet" aria-current={route === 'mesazhet' ? 'page' : undefined}><span className="dic"><Icon n="chat" /></span>Mesazhet</a>
          </>}
        </nav>
        <button className="dwlang" type="button" data-notr onClick={() => setLang(getLang() === 'en' ? 'sq' : 'en')}><span className="dic"><Icon n="globe" /></span>{getLang() === 'en' ? 'Shqip' : 'English'}</button>
        <div className="dwem"><b>Numrat e emergjencës</b><div>{EMERGENCY.map(([n, t]) => <span key={t}>{n.replace(' e përgjithshme', '')} <strong>{t}</strong></span>)}</div></div>
      </div>
    </dialog>
  );
}

function BottomNav({ route, onMore }: { route: string; onMore: () => void }) {
  return (
    <nav className="bnav" aria-label="Navigimi në celular">
      <a href="#ballina" aria-current={route === 'ballina' ? 'page' : undefined}><Icon n="home" />Ballina</a>
      <a href="#harta" aria-current={route === 'harta' ? 'page' : undefined}><Icon n="layers" />Harta 3D</a>
      <a className="plus" href="#lajmero" aria-current={route === 'lajmero' ? 'page' : undefined}><span><Icon n="plus" /></span>Lajmëro</a>
      <a href="#raportimet" aria-current={route === 'raportimet' ? 'page' : undefined}><Icon n="photo" />Raportimet</a>
      <button type="button" onClick={onMore}><Icon n="menu" />Më shumë</button>
    </nav>
  );
}

export function Footer() {
  const [em, setEm] = useState('');
  const sub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEmail(em.trim())) { toast('Shkruaj një email të vlefshëm'); return; }
    const { error } = await supabase.from('newsletter').insert({ email: em.trim().toLowerCase() });
    if (error && !/duplicate|unique/i.test(error.message)) { toast('Abonimi nuk u regjistrua. Provo përsëri.'); return; }
    setEm(''); toast('Faleminderit! Do ta marrësh buletinin çdo të premte.');
  };
  return (
    <footer className="ft">
      <div className="w">
        <div className="nl">
          <div><h3>Buletini javor</h3><p>Çdo të premte: njoftimet dhe ngjarjet e javës në email-in tënd.</p></div>
          <form onSubmit={sub} noValidate><label className="sr" htmlFor="nEmail">Email-i yt</label><input id="nEmail" type="email" placeholder="Email-i yt" autoComplete="email" value={em} onChange={e => setEm(e.target.value)} /><button className="btn b-pri" type="submit">Abonohu</button></form>
        </div>
        <div className="fcols">
          <div><a className="logo" href="#ballina"><Logo /><span>Ferizaj Digital<small>Portali qytetar</small></span></a><p>Platformë e pavarur qytetare për Ferizajin. Nuk është faqja zyrtare e Komunës së Ferizajt.</p></div>
          <div><h4>Për qytetarët</h4><a href="#lajmero">Lajmëro problem</a><a href="#raportimet">Raportimet</a><a href="#harta">Harta 3D</a><a href="#njoftime">Njoftime</a><a href="#ngjarje">Ngjarje</a><a href="#sondazhe">Sondazhe</a><a href="#humbura">Të humbura</a><a href="#transporti">Autobusët dhe treni</a><a href="#lagjet">Grupet e lagjeve</a></div>
          <div><h4>Për bizneset</h4><a href="#bizneset">Udhëzuesi i bizneseve</a><a href="#oferta">Ofertat e javës</a><a href="#pune">Punë në Ferizaj</a><a href="#sponsore">Bëhu sponsor</a><a href="#sherbime">Shërbime</a></div>
          <div><h4>Emergjenca</h4>{EMERGENCY.map(([n, t]) => <a key={t} href={'tel:' + t}>{n.replace(' e përgjithshme', '')} {t}</a>)}</div>
        </div>
        <div className="legal"><span>© {new Date().getFullYear()} Ferizaj Digital</span><span>Ferizaj, Kosovë · <a href="/privatesia.html">Politika e privatësisë</a> · <a href="/kushtet.html">Kushtet e përdorimit</a> · <a href="#admin">Paneli i administratorit</a></span></div>
      </div>
    </footer>
  );
}

export function Toast() {
  const [m, setM] = useState(''); const [show, setShow] = useState(false);
  useEffect(() => { let t = 0; const f = (e: Event) => { setM((e as CustomEvent).detail); setShow(true); clearTimeout(t); t = window.setTimeout(() => setShow(false), 3200); }; addEventListener('fd:toast', f); return () => removeEventListener('fd:toast', f); }, []);
  return <div className={`toast${show ? ' show' : ''}`} role="status" aria-live="polite">{m}</div>;
}

export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!XMAS || RM) return;
    const c = ref.current!, x = c.getContext('2d')!; let W = 0, H = 0, f: any[] = [], raf = 0;
    const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); const n = Math.round(Math.min(80, W * H / 15000)); f = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.4, s: .25 + Math.random() * .8, w: Math.random() * 6.28, d: (Math.random() - .5) * .3 })); };
    size(); addEventListener('resize', size);
    const tick = () => { if (!document.hidden) { x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.95)'; x.shadowColor = 'rgba(110,130,160,.6)'; x.shadowBlur = 3; for (const p of f) { p.y += p.s; p.w += .01; p.x += Math.sin(p.w) * .35 + p.d; if (p.y > H + 5) { p.y = -5; p.x = Math.random() * W; } if (p.x > W + 5) p.x = -5; else if (p.x < -5) p.x = W + 5; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fill(); } } raf = requestAnimationFrame(tick); };
    tick();
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); };
  }, []);
  return <canvas id="snow" ref={ref} aria-hidden="true" />;
}
