import { useEffect, useState } from 'react';
import { Icon, Logo } from './Icon';
import { useApp } from '../state';
import { supabase } from '../lib/supabase';
import { store, toast, inFrame } from '../lib/util';
import { pushSupported, isStandalone, subscribe, getPrefs, ALL_TOPICS } from '../lib/push';

/* ---------- Pyetja për njoftime, si te aplikacionet: del menjëherë kur hapet faqja ---------- */
const askedRecently = () => Date.now() - store.get<number>('fd-push-ask', 0) < 30 * 864e5;
const canAskPush = () => {
  if (inFrame || !pushSupported() || getPrefs().on || askedRecently()) return false;
  if (/iP(hone|ad|od)/.test(navigator.userAgent) && !isStandalone()) return false;
  return Notification.permission === 'default';
};

export function Welcome() {
  const [show, setShow] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { const t = setTimeout(() => { if (canAskPush()) setShow(true); }, 400); return () => clearTimeout(t); }, []);
  useEffect(() => { document.documentElement.classList.toggle('wl-open', show); }, [show]);
  if (!show) return null;
  const no = () => { store.set('fd-push-ask', Date.now()); setShow(false); };
  const yes = async () => {
    setBusy(true); store.set('fd-push-ask', Date.now());
    try { await subscribe(ALL_TOPICS); toast('Njoftimet u aktivizuan. I ndryshon te zilja → Cilësimet.'); }
    catch (e: any) { if (e?.message !== 'denied') toast('Njoftimet nuk u aktivizuan. Provo më vonë te zilja → Cilësimet.'); }
    finally { setBusy(false); setShow(false); }
  };
  return (
    <div className="wl np" role="alertdialog" aria-modal="true" aria-labelledby="npT" aria-describedby="npD">
      <div className="npc">
        <div className="npi"><Logo size={52} /></div>
        <b id="npT">«Ferizaj Digital» dëshiron të të dërgojë njoftime</b>
        <p id="npD">Ndërprerje uji e rryme, punime në rrugë, ngjarje dhe statusi i problemeve që lajmëron. I ndryshon kurdo te zilja → Cilësimet.</p>
        <div className="npb">
          <button type="button" disabled={busy} onClick={no}>Mos lejo</button>
          <button type="button" className="y" disabled={busy} onClick={yes}>{busy ? '…' : 'Lejo'}</button>
        </div>
      </div>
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
