import { useEffect, useState } from 'react';
import { Icon, Logo } from './Icon';
import { store, toast, inFrame } from '../lib/util';
import { pushSupported, isStandalone, subscribe, getPrefs } from '../lib/push';

/** Herën e parë: pranimi i kushteve dhe i privatësisë, pastaj pyetja "Lejo njoftimet?". */
const CONSENT_V = 1;
const askedRecently = () => Date.now() - store.get<number>('fd-push-ask', 0) < 30 * 864e5;
const canAskPush = () => {
  if (!pushSupported() || getPrefs().on || askedRecently()) return false;
  if (/iP(hone|ad|od)/.test(navigator.userAgent) && !isStandalone()) return false;
  return Notification.permission === 'default';
};

export function Welcome() {
  const [step, setStep] = useState<'terms' | 'push' | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (inFrame) return;
    const t = setTimeout(() => {
      const c = store.get<{ v?: number }>('fd-consent', {});
      if ((c.v || 0) < CONSENT_V) setStep('terms');
      else if (canAskPush()) setStep('push');
    }, 900);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => { document.documentElement.classList.toggle('wl-open', !!step); }, [step]);
  if (!step) return null;

  const accept = () => {
    store.set('fd-consent', { v: CONSENT_V, at: new Date().toISOString() });
    setStep(canAskPush() ? 'push' : null);
  };
  const later = () => { store.set('fd-push-ask', Date.now()); setStep(null); };
  const allow = async () => {
    setBusy(true); store.set('fd-push-ask', Date.now());
    try { await subscribe({ all: true, hood: '' }); toast('Njoftimet u aktivizuan.'); }
    catch (e: any) { if (e?.message !== 'denied') toast('Njoftimet nuk u aktivizuan. Provo më vonë nga menyja.'); }
    finally { setBusy(false); setStep(null); }
  };

  return (
    <div className="wl" role="dialog" aria-modal="true" aria-labelledby="wlT">
      <div className="wlc">
        {step === 'terms' ? <>
          <div className="wlh"><Logo /><div><b id="wlT">Mirë se erdhe në Ferizaj Digital</b><small>Portali qytetar i Ferizajt</small></div></div>
          <p>Para se të vazhdosh, të lutem lexo dhe prano rregullat e faqes:</p>
          <div className="wll">
            <a href="/kushtet.html" target="_blank" rel="noopener"><Icon n="doc" /><span>Kushtet e përdorimit</span><Icon n="arrow" /></a>
            <a href="/privatesia.html" target="_blank" rel="noopener"><Icon n="shield" /><span>Politika e privatësisë</span><Icon n="arrow" /></a>
          </div>
          <button className="btn b-pri wlb" type="button" onClick={accept}><Icon n="check" />Pranoj</button>
          <small className="wlf">Duke shtypur «Pranoj», pajtohesh me Kushtet e përdorimit dhe Politikën e privatësisë.</small>
        </> : <>
          <div className="wlbell"><Icon n="bell" /></div>
          <b id="wlT" className="wlt">Dëshiron të marrësh njoftime?</b>
          <p>Të njoftojmë kur ka ndërprerje uji ose rryme, punime në rrugë dhe ngjarje të rëndësishme në Ferizaj, edhe kur faqja është e mbyllur.</p>
          <button className="btn b-pri wlb" type="button" disabled={busy} onClick={allow}><Icon n="check" />{busy ? 'Një moment…' : 'Lejo njoftimet'}</button>
          <button className="btn b-soft wlb" type="button" disabled={busy} onClick={later}>Jo tani</button>
          <small className="wlf">I ndryshon kurdo te menyja e llogarisë → «Njoftimet në telefon».</small>
        </>}
      </div>
    </div>
  );
}
