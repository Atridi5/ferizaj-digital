import { useEffect, useState } from 'react';
import { Icon, Logo } from './Icon';
import { useApp } from '../state';
import { supabase } from '../lib/supabase';
import { store, toast, inFrame } from '../lib/util';
import { pushSupported, isStandalone, subscribe, getPrefs, ALL_TOPICS, canInstall, install } from '../lib/push';

/* ---------- Hapat e mirëseardhjes: 1) mirëseardhja 2) shto në ekranin bazë 3) lejo njoftimet ---------- */
const UA = navigator.userAgent;
const IOS = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const IOS_SAFARI = IOS && /Safari/.test(UA) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA|FBAN|FBAV|Instagram|Line\/|Snapchat|TikTok/.test(UA);
const ANDROID = /Android/.test(UA);
const MOBILE = IOS || ANDROID;
const askedRecently = () => Date.now() - store.get<number>('fd-push-ask', 0) < 30 * 864e5;
const pushAskable = () => !inFrame && pushSupported() && !getPrefs().on && Notification.permission === 'default' && (!IOS || isStandalone());
const canAskPush = () => pushAskable() && !askedRecently();
const ONB = isStandalone() ? 'fd-onb-app' : 'fd-onb';

type Step = 'hi' | 'home' | 'push';
function firstSteps(): Step[] {
  const l: Step[] = [];
  if (!isStandalone()) l.push('hi');
  if (!isStandalone() && MOBILE) l.push('home');
  if (pushAskable() || (IOS && !isStandalone())) l.push('push');
  if (isStandalone() && l.length === 0) return [];
  return l;
}

const ShareIco = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12" /><path d="M8 7l4-4 4 4" /><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" /></svg>;
const PlusSq = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M12 8v8M8 12h8" /></svg>;
const Dots = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>;

export function Welcome() {
  const [steps, setSteps] = useState<Step[] | null>(null), [i, setI] = useState(0);
  const [np, setNp] = useState(false), [busy, setBusy] = useState(false), [inst, setInst] = useState(canInstall());
  useEffect(() => {
    if (inFrame) return;
    const t = setTimeout(() => {
      if (!store.get<boolean>(ONB, false)) { const l = firstSteps(); if (l.length) { setSteps(l); return; } store.set(ONB, true); }
      if (canAskPush()) setNp(true);
    }, 500);
    const on = () => setInst(true);
    const again = () => { setI(0); setSteps(isStandalone() ? ['push'] : MOBILE || canInstall() ? ['home', 'push'] : ['push']); };
    addEventListener('fd:installable', on); addEventListener('fd:onboard', again);
    return () => { clearTimeout(t); removeEventListener('fd:installable', on); removeEventListener('fd:onboard', again); };
  }, []);
  const open = !!steps || np;
  useEffect(() => { document.documentElement.classList.toggle('wl-open', open); }, [open]);
  if (!open) return null;

  const finish = () => { store.set(ONB, true); setSteps(null); };
  const next = () => { if (steps && i < steps.length - 1) setI(i + 1); else finish(); };
  const allow = async (after: () => void) => {
    setBusy(true); store.set('fd-push-ask', Date.now());
    try { await subscribe(ALL_TOPICS); toast('Njoftimet u aktivizuan. I ndryshon te zilja → Cilësimet.'); }
    catch (e: any) { if (e?.message !== 'denied') toast('Njoftimet nuk u aktivizuan. Provo më vonë te zilja → Cilësimet.'); }
    finally { setBusy(false); after(); }
  };

  /* pyetja e shkurtër (pas 30 ditësh, nëse njoftimet s'janë ndezur) */
  if (!steps) return (
    <div className="wl np" role="alertdialog" aria-modal="true" aria-labelledby="npT" aria-describedby="npD">
      <div className="npc">
        <div className="npi"><Logo size={52} /></div>
        <b id="npT">«Ferizaj Digital» dëshiron të të dërgojë njoftime</b>
        <p id="npD">Ndërprerje uji e rryme, punime në rrugë, ngjarje dhe statusi i problemeve që lajmëron. I ndryshon kurdo te zilja → Cilësimet.</p>
        <div className="npb">
          <button type="button" disabled={busy} onClick={() => { store.set('fd-push-ask', Date.now()); setNp(false); }}>Mos lejo</button>
          <button type="button" className="y" disabled={busy} onClick={() => allow(() => setNp(false))}>{busy ? '…' : 'Lejo'}</button>
        </div>
      </div>
    </div>
  );

  const st = steps[i];
  const dots = steps.length > 1 && <div className="obd" aria-hidden="true">{steps.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>;
  let body: React.ReactNode;
  if (st === 'hi') body = <>
    <div className="obh"><Logo size={56} /><div><b className="obt">Mirë se erdhe në Ferizaj Digital</b><small>Qyteti yt, në një vend.</small></div></div>
    <ul className="obl">
      <li><span style={{ ['--c' as string]: '#e11d48' }}><Icon n="pin" /></span><div><b>Lajmëro problemet</b><small>Me foto dhe pin në hartë, edhe pa llogari.</small></div></li>
      <li><span style={{ ['--c' as string]: '#d97706' }}><Icon n="bell" /></span><div><b>Njoftime në kohë</b><small>Ujë, rrymë, punime në rrugë dhe ngjarje.</small></div></li>
      <li><span style={{ ['--c' as string]: '#ea580c' }}><Icon n="shop" /></span><div><b>Biznese, oferta dhe punë</b><small>Gjithçka nga Ferizaji, në telefonin tënd.</small></div></li>
    </ul>
    <button className="btn b-pri wlb" type="button" onClick={next}>Fillo<Icon n="arrow" /></button>
    <button className="lnk obskip" type="button" onClick={finish}>Kalo</button>
  </>;
  else if (st === 'home') {
    const done = <button className="btn b-pri wlb" type="button" onClick={next}>{IOS ? 'E shtova' : 'Vazhdo'}<Icon n="arrow" /></button>;
    body = <>
      <div className="obapp"><img src="/icons/apple-touch-icon.png" alt="" width="64" height="64" /><span>Ferizaj</span></div>
      <b className="obt c">Shtoje në ekranin bazë</b>
      <p className="c">Hapet si aplikacion, me një prekje, dhe të lejon të marrësh njoftime{IOS ? ' në iPhone' : ''}.</p>
      {IOS && !IOS_SAFARI ? <>
        <div className="obsteps"><div><em>1</em><span>Hape këtë faqe në <b>Safari</b>. Kopjo lidhjen dhe ngjite te Safari.</span></div></div>
        <button className="btn b-soft wlb" type="button" onClick={() => { navigator.clipboard?.writeText(location.origin).then(() => toast('Lidhja u kopjua. Hape Safari dhe ngjite.')).catch(() => toast(location.origin)); }}><Icon n="doc" />Kopjo lidhjen</button>
        <button className="lnk obskip" type="button" onClick={next}>Më vonë</button>
      </> : IOS ? <>
        <div className="obsteps">
          <div><em>1</em><span>Në Safari shtyp <b className="obk"><ShareIco /> Shpërndaj</b> <small>(në iOS të ri: <b>•••</b> → Shpërndaj)</small></span></div>
          <div><em>2</em><span>Zgjidh <b className="obk"><PlusSq /> Shto në ekranin bazë</b> <small>(Add to Home Screen)</small></span></div>
          <div><em>3</em><span>Shtyp <b>Shto</b> lart djathtas, pastaj hape <b>Ferizaj</b> nga ekrani bazë</span></div>
        </div>
        {done}
        <button className="lnk obskip" type="button" onClick={next}>Më vonë</button>
      </> : inst ? <>
        <button className="btn b-pri wlb" type="button" disabled={busy} onClick={async () => { setBusy(true); const ok = await install(); setBusy(false); if (ok) toast('U shtua në ekranin bazë!'); next(); }}><PlusSq />Shto në ekranin bazë</button>
        <button className="lnk obskip" type="button" onClick={next}>Më vonë</button>
      </> : <>
        <div className="obsteps">
          <div><em>1</em><span>Shtyp menynë <b className="obk"><Dots /></b> lart djathtas në Chrome</span></div>
          <div><em>2</em><span>Zgjidh <b>Shto në ekranin bazë</b> ose <b>Instalo aplikacionin</b></span></div>
        </div>
        {done}
        <button className="lnk obskip" type="button" onClick={next}>Më vonë</button>
      </>}
    </>;
  } else {
    const iosLater = IOS && !isStandalone();
    const denied = 'Notification' in window && Notification.permission === 'denied';
    body = <>
      <div className="wlbell"><Icon n="bell" /></div>
      <b className="obt c">{isStandalone() ? 'Edhe një hap: njoftimet' : 'Merr njoftime'}</b>
      <p className="c">Të njoftojmë kur ndërpritet uji ose rryma, për punime në rrugë, ngjarje të reja dhe kur ndryshon statusi i problemit që lajmëron. I zgjedh vetë te zilja → Cilësimet.</p>
      {iosLater ? <>
        <div className="obnote"><Icon n="phone" /><span>Në iPhone njoftimet punojnë pasi ta hapësh <b>Ferizaj</b> nga ekrani bazë. Atje do të të pyesim prapë.</span></div>
        <button className="btn b-pri wlb" type="button" onClick={finish}>Në rregull</button>
      </> : denied ? <>
        <div className="obnote"><Icon n="gear" /><span>Njoftimet janë të bllokuara për këtë faqe. Lejoji te cilësimet e shfletuesit (ikona e drynit pranë adresës → Njoftimet → Lejo).</span></div>
        <button className="btn b-pri wlb" type="button" onClick={finish}>Në rregull</button>
      </> : <>
        <button className="btn b-pri wlb" type="button" disabled={busy} onClick={() => allow(finish)}><Icon n="bell" />{busy ? 'Një moment…' : 'Lejo njoftimet'}</button>
        <button className="lnk obskip" type="button" disabled={busy} onClick={() => { store.set('fd-push-ask', Date.now()); finish(); }}>Jo tani</button>
      </>}
    </>;
  }
  return (
    <div className="wl ob" role="dialog" aria-modal="true" aria-label="Mirë se erdhe">
      <div className="wlc obc" key={st}>{dots}{body}</div>
    </div>
  );
}

/* ---------- Kushtet pranohen kur krijohet llogaria (edhe me Google) ---------- */
export function TermsGate() {
  const { user } = useApp();
  const [ok, setOk] = useState(false), [busy, setBusy] = useState(false);
  const need = !!user && !user.user_metadata?.terms_accepted_at;
  useEffect(() => {
    if (!need) return;
    const pending = store.get<string>('fd-terms-pending', '');
    if (pending) { store.del('fd-terms-pending'); supabase.auth.updateUser({ data: { terms_accepted_at: pending } }); }
  }, [need]);
  if (!need || store.get<string>('fd-terms-pending', '')) return null;
  const accept = async () => {
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ data: { terms_accepted_at: new Date().toISOString() } });
    setBusy(false);
    if (error) toast('Nuk u ruajt. Provo përsëri.'); else toast('Faleminderit! Mirë se erdhe.');
  };
  return (
    <div className="wl" role="dialog" aria-modal="true" aria-labelledby="tgT">
      <div className="wlc">
        <div className="wlh"><Logo /><div><b id="tgT">Edhe një hap për llogarinë tënde</b><small>{user!.email}</small></div></div>
        <p>Për të përdorur llogarinë në Ferizaj Digital, lexo dhe prano rregullat:</p>
        <div className="wll">
          <a href="/kushtet.html" target="_blank" rel="noopener"><Icon n="doc" /><span>Kushtet e përdorimit</span><Icon n="arrow" /></a>
          <a href="/privatesia.html" target="_blank" rel="noopener"><Icon n="shield" /><span>Politika e privatësisë</span><Icon n="arrow" /></a>
        </div>
        <label className="terms"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /><span>Kam lexuar dhe pranoj Kushtet e përdorimit dhe Politikën e privatësisë.</span></label>
        <button className="btn b-pri wlb" type="button" disabled={!ok || busy} onClick={accept}><Icon n="check" />{busy ? 'Një moment…' : 'Pranoj dhe vazhdo'}</button>
        <button className="btn b-soft wlb" type="button" onClick={() => supabase.auth.signOut()}>Jo, dil nga llogaria</button>
      </div>
    </div>
  );
}
