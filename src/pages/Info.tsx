import { useRef, useState } from 'react';
import { PageHead } from '../components/common';
import { Icon } from '../components/Icon';
import { GUIDES, EMERGENCY, PRICES } from '../lib/data';
import { supabase } from '../lib/supabase';
import { toast, flash, RM } from '../lib/util';
import { useApp } from '../state';

export function Services() {
  const { setAssistantOpen } = useApp();
  return (
    <section className="page">
      <PageHead crumb="Shërbime" title="Udhëzues për shërbimet"><p>Hapat kryesorë për dokumentet dhe procedurat që qytetarët kërkojnë më shpesh.</p></PageHead>
      <div className="w sv2">
        <div>
          {GUIDES.map(g => <details key={g.id} className="q" id={g.id}><summary>{g.t}</summary><div className="qa2">{g.p.map(([a, b]) => <p key={a}><b>{a}:</b> {b}</p>)}</div></details>)}
          <div className="notice" style={{ marginTop: 16 }}><Icon n="spark" /><span>Nuk e gjen atë që kërkon? <button className="lnk" type="button" onClick={() => setAssistantOpen(true)}>Pyet asistentin</button>, të udhëzon hap pas hapi.</span></div>
          <p className="disc">Informatat janë orientuese. Verifikoji te institucioni përkatës para se të veprosh.</p>
        </div>
        <aside>
          <div className="em2" id="emc"><h3>Numrat e emergjencës</h3><p>Thirrjet janë falas, 24 orë në ditë.</p><ul>{EMERGENCY.map(([n, t]) => <li key={t}><a href={'tel:' + t}>{n} <b>{t}</b></a></li>)}</ul></div>
          <div className="ek"><h3>Shërbime online</h3><p>Shumë dokumente shtetërore mund t'i nxjerrësh nga shtëpia përmes eKosovës.</p><a className="btn b-ink" href="https://ekosova.rks-gov.net/" target="_blank" rel="noopener">Hap eKosova</a></div>
        </aside>
      </div>
    </section>
  );
}

const TIERS = [
  { k: 'Bronz', tp: 'Për bizneset e vogla që duan të jenë të dukshme.', li: ['Logo te «Partnerët tanë»', 'Lidhje drejt faqes ose Facebook-ut tënd', '1 ofertë në muaj te «Ofertat e javës»'] },
  { k: 'Argjend', tp: 'Për bizneset që duan klientë të rinj çdo javë.', li: ['Gjithçka nga paketa Bronz', 'Ofertat e tua të parat te «Ofertat e javës»', 'Banner te faqja e ngjarjeve', '2 postime në muaj në rrjetet sociale'] },
  { k: 'Ari', tp: 'Për markat që duan të jenë fytyra e platformës.', li: ['Gjithçka nga paketa Argjend', 'Banner kryesor në ballinë', 'Sponsor i një rubrike, p.sh. farmacia kujdestare', 'Raport mujor me shikimet dhe klikimet'], gold: true },
];

export function Sponsors() {
  const [y, setY] = useState(false);
  const [f, setF] = useState({ biz: '', person: '', contact: '', pack: 'Bronz', msg: '' });
  const [err, setErr] = useState(''); const [out, setOut] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const up = (o: Partial<typeof f>) => setF(s => ({ ...s, ...o }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.biz.trim() || !f.person.trim() || !f.contact.trim()) return setErr('Plotëso emrin e biznesit, personin kontaktues dhe kontaktin.');
    setErr('');
    const pr = PRICES[f.pack], price = pr ? (y ? `${pr * 10}€ në vit` : `${pr}€ në muaj`) : 'sipas marrëveshjes';
    setOut(`Përshëndetje,\n\nJemi ${f.biz.trim()} dhe jemi të interesuar për paketën ${f.pack} (${price}) te Ferizaj Digital.\n\nPersoni kontaktues: ${f.person.trim()}\nKontakti: ${f.contact.trim()}${f.msg.trim() ? `\n\n${f.msg.trim()}` : ''}\n\nFaleminderit!`);
    const { error } = await supabase.from('sponsor_requests').insert({ business: f.biz.trim(), person: f.person.trim(), contact: f.contact.trim(), package: f.pack, price, message: f.msg.trim() });
    if (error) toast('Kërkesa nuk u ruajt në databazë. Kopjoje mesazhin dhe dërgoje vetë.');
    setF({ biz: '', person: '', contact: '', pack: f.pack, msg: '' });
  };
  return (
    <section className="page">
      <PageHead crumb="Sponsorët" title="Bëhu sponsor i Ferizaj Digital">
        <p>Mbështet një platformë që u shërben qytetarëve çdo ditë dhe shfaq biznesin tënd aty ku njerëzit kërkojnë.</p>
        <div style={{ marginTop: 20 }} className="tog" role="group" aria-label="Periudha e pagesës"><button type="button" aria-pressed={!y} onClick={() => setY(false)}>Mujore</button><button type="button" aria-pressed={y} onClick={() => setY(true)}>Vjetore · 2 muaj falas</button></div>
      </PageHead>
      <div className="w">
        <div className="tiers">{TIERS.map(t => (
          <div key={t.k} className={`tier${t.gold ? ' gold' : ''}`}>
            {t.gold && <span className="badge">Dukshmëria më e lartë</span>}
            <h3>{t.k}</h3><p className="tp">{t.tp}</p>
            <div className="price"><span>{y ? PRICES[t.k] * 10 : PRICES[t.k]}€</span> <small>{y ? '/ vit' : '/ muaj'}</small></div>
            <ul>{t.li.map(x => <li key={x}><Icon n="check" />{x}</li>)}</ul>
            <button className={`btn ${t.gold ? 'b-pri' : 'b-soft'}`} type="button" onClick={() => { setOut(null); up({ pack: t.k }); flash(box.current); setTimeout(() => document.getElementById('sBiz')?.focus({ preventScroll: true }), RM ? 0 : 500); }}>Zgjidh {t.k}</button>
          </div>
        ))}</div>
        <p className="tnote">Sponsorizimi i ngjarjeve bëhet sipas marrëveshjes.</p>
        <div className="sp2">
          <div><h2>Partnerët tanë</h2>
            <p className="cnote" style={{ margin: '0 0 12px' }}>Ende nuk ka partnerë. Bëhu i pari që e mbështet Ferizaj Digital.</p>
            <div className="logos"><div className="lg slot">Logoja jote këtu</div><div className="lg slot">Logoja jote këtu</div><div className="lg slot">Logoja jote këtu</div></div>
            <ul className="why">{['Qytetarët vijnë këtu për informata që u duhen çdo ditë.', 'Biznesi yt shfaqet pranë shërbimeve që njerëzit kërkojnë.', 'Mbështet një projekt qytetar dhe fiton besimin e komunitetit.'].map(x => <li key={x}><Icon n="star" />{x}</li>)}</ul>
          </div>
          <div className="fc" ref={box}>
            {out ? (
              <div className="done" role="status">
                <div className="okc"><Icon n="check" /></div>
                <h2>Kërkesa u dërgua</h2><p>Do të të kontaktojmë së shpejti. Ky është mesazhi yt:</p><div className="msg">{out}</div>
                <div className="acts"><button className="btn b-pri" type="button" onClick={async () => { try { await navigator.clipboard.writeText(out); toast('Mesazhi u kopjua'); } catch { toast('Kopjoje me dorë'); } }}>Kopjo mesazhin</button><button className="btn b-soft" type="button" onClick={() => setOut(null)}>Kërkesë e re</button></div>
              </div>
            ) : (
              <form onSubmit={submit} noValidate>
                <h2 style={{ fontSize: 26 }}>Kërko ofertë</h2><p style={{ marginTop: 6, color: 'var(--mut)' }}>Plotëso të dhënat dhe të kontaktojmë ne.</p>
                <div className="f"><label htmlFor="sBiz">Emri i biznesit *</label><input id="sBiz" autoComplete="organization" value={f.biz} onChange={e => up({ biz: e.target.value })} /></div>
                <div className="g2"><div className="f"><label htmlFor="sPerson">Personi kontaktues *</label><input id="sPerson" autoComplete="name" value={f.person} onChange={e => up({ person: e.target.value })} /></div><div className="f"><label htmlFor="sContact">Email ose telefon *</label><input id="sContact" autoComplete="email" value={f.contact} onChange={e => up({ contact: e.target.value })} /></div></div>
                <div className="f"><label htmlFor="sPack">Paketa</label><select id="sPack" value={f.pack} onChange={e => up({ pack: e.target.value })}><option>Bronz</option><option>Argjend</option><option>Ari</option><option>Sponsor ngjarjeje</option></select></div>
                <div className="f"><label htmlFor="sMsg">Mesazhi <span className="opt">· opsional</span></label><textarea id="sMsg" placeholder="P.sh. duam ta sponsorizojmë panairin e radhës" value={f.msg} onChange={e => up({ msg: e.target.value })} /></div>
                <p className="err" role="alert" style={{ marginTop: 12 }}>{err}</p>
                <button className="btn b-pri" type="submit" style={{ width: '100%' }}>Dërgo kërkesën</button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
