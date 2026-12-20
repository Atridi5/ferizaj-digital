import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state';
import { supabase } from '../lib/supabase';
import { Icon, AiLogo } from './Icon';
import { store } from '../lib/util';
import { getLang } from '../lib/i18n';
import { CONFIG } from '../lib/config';

interface M { role: 'user' | 'assistant'; text: string }
const SUG = ['Si ta lajmëroj një gropë në rrugë?', 'Çfarë ngjarjesh ka këtë javë?', 'Si nxirret certifikata e lindjes?', 'Si shtoj shokë dhe shkruaj mesazhe?', 'A ka ndërprerje uji sot?', 'Numrat e emergjencës'];

/** Markdown i thjeshtë dhe i sigurt (vetëm bold, lista dhe lidhje). */
const md = (t: string) => {
  const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  const inline = (s: string) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\[([^\]]+)\]\((#[a-z0-9/_.-]+|https:\/\/[^\s)]+)\)/gi, (_, a, h) => `<a href="${h}"${h.startsWith('#') ? '' : ' target="_blank" rel="noopener"'}>${a}</a>`)
    .replace(/(^|\s)(112|192|193|194)(?=[\s.,)]|$)/g, '$1<a href="tel:$2">$2</a>');
  const out: string[] = []; let ul: string[] = [];
  const flush = () => { if (ul.length) { out.push('<ul>' + ul.map(l => `<li>${inline(l)}</li>`).join('') + '</ul>'); ul = []; } };
  t.split('\n').forEach(line => { const m = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/); if (m) ul.push(m[1]); else { flush(); if (line.trim()) out.push(`<p>${inline(line.trim())}</p>`); } });
  flush(); return out.join('');
};

export function Assistant() {
  const { assistantOpen: open, setAssistantOpen: setOpen } = useApp();
  const [msgs, setMsgs] = useState<M[]>(() => store.get('fd-ai', []));
  const [txt, setTxt] = useState(''); const [busy, setBusy] = useState(false);
  const body = useRef<HTMLDivElement>(null), inp = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { store.set('fd-ai', msgs.slice(-30)); body.current?.scrollTo({ top: 1e6 }); }, [msgs, busy]);
  useEffect(() => { if (open) setTimeout(() => inp.current?.focus(), 50); }, [open]);
  useEffect(() => { const f = (e: Event) => send((e as CustomEvent).detail); addEventListener('fd:ask', f); return () => removeEventListener('fd:ask', f); }); // eslint-disable-line
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && open) setOpen(false); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [open, setOpen]);

  async function send(q?: string) {
    const t = (q ?? txt).trim(); if (!t || busy) return;
    const next = [...msgs, { role: 'user' as const, text: t.slice(0, 1500) }];
    setMsgs(next); setTxt(''); setBusy(true);
    const payload = { messages: next.slice(-12), page: location.hash.slice(1) || 'ballina', lang: getLang() };
    const put = (text: string) => setMsgs(m => (m[m.length - 1]?.role === 'assistant' && m.length > next.length ? [...m.slice(0, -1), { role: 'assistant', text }] : [...m, { role: 'assistant', text }]));
    /* Përgjigja vjen fjalë pas fjale (streaming), që të shfaqet menjëherë. */
    const streamed = async () => {
      const r = await fetch(`${CONFIG.supabaseUrl}/functions/v1/asistenti`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: CONFIG.supabaseKey, Authorization: `Bearer ${CONFIG.supabaseKey}` },
        body: JSON.stringify({ ...payload, stream: true }),
      });
      if (r.status === 429) { const er: any = new Error('rate'); er.context = { status: 429 }; throw er; }
      if (!r.ok || !r.body) throw new Error('http ' + r.status);
      const rd = r.body.getReader(), dec = new TextDecoder(); let acc = '';
      for (;;) { const { value, done } = await rd.read(); if (done) break; acc += dec.decode(value, { stream: true }); if (acc.trim()) put(acc); }
      if (!acc.trim()) throw new Error('empty');
    };
    try {
      try { await streamed(); }
      catch (e: any) {
        if (e?.context?.status === 429) throw e;
        const { data, error } = await supabase.functions.invoke('asistenti', { body: payload });
        if (error || !data?.text) throw error || new Error('empty');
        put(data.text);
      }
    } catch (e: any) {
      const st = e?.context?.status;
      put(st === 429 ? 'Ke bërë shumë pyetje për pak kohë. Provo përsëri pas disa minutash.' : 'Asistenti nuk u përgjigj tani. Provo përsëri pas pak, ose shiko faqen [Shërbime](#sherbime).');
    } finally { setBusy(false); }
  }

  if (!open) return <button className="aifab" type="button" onClick={() => setOpen(true)} aria-label="Pyet asistentin e Ferizaj Digital"><span className="orb lg"><AiLogo size={46} /></span><span className="l">Pyet asistentin</span></button>;
  return (
    <div className="aip" role="dialog" aria-label="Asistenti i Ferizaj Digital">
      <div className="aih">
        <span className="orb lg"><AiLogo size={40} /></span>
        <div style={{ flex: 1 }}><b>Asistenti i Ferizajit</b><small>Të udhëzon për faqen, shërbimet dhe qytetin</small></div>
        {msgs.length > 0 && <button className="lnk" type="button" onClick={() => setMsgs([])}>Bisedë e re</button>}
        <button className="ib" type="button" aria-label="Mbyll asistentin" onClick={() => setOpen(false)}><Icon n="x" /></button>
      </div>
      <div className="aib" ref={body} aria-live="polite" onClick={e => { const a = (e.target as HTMLElement).closest('a'); if (a?.getAttribute('href')?.startsWith('#') && matchMedia('(max-width:760px)').matches) setOpen(false); }}>
        {msgs.length === 0 && <>
          <div className="aim a"><p>Përshëndetje! Jam asistenti i <b>Ferizaj Digital</b>. Të ndihmoj të lajmërosh një problem, të gjesh njoftime e ngjarje, të kuptosh procedurat në komunë ose të përdorësh llogarinë tënde. Çfarë të duhet?</p></div>
          <div className="aisug">{SUG.map(s => <button key={s} className="chip" type="button" onClick={() => send(s)}>{s}</button>)}</div>
        </>}
        {msgs.map((m, i) => m.role === 'user' ? <div key={i} className="aim u">{m.text}</div> : <div key={i} className="aimw"><AiLogo size={28} /><div className="aim a" dangerouslySetInnerHTML={{ __html: md(m.text) }} /></div>)}
        {busy && msgs[msgs.length - 1]?.role !== 'assistant' && <div className="aim a"><span className="aitype" aria-label="Duke shkruar"><i /><i /><i /></span></div>}
      </div>
      <form className="aif" onSubmit={e => { e.preventDefault(); send(); }}>
        <label className="sr" htmlFor="aitxt">Pyetja jote</label>
        <textarea id="aitxt" ref={inp} maxLength={1500} placeholder="Shkruaj pyetjen…" value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button className="btn b-pri" type="submit" disabled={busy || !txt.trim()} aria-label="Dërgo"><Icon n="send" /></button>
      </form>
      <p className="aifine">Asistenti mund të gabojë. Për emergjenca thirr 112.</p>
    </div>
  );
}
