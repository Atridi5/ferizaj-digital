import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../state';
import { PageHead, Chips, Avatar, Spinner } from '../components/common';
import { Icon } from '../components/Icon';
import { Thumb } from '../components/cards';
import { supabase } from '../lib/supabase';
import { fromRow, isPub } from '../lib/db';
import { CAT, ECOL, STEPS } from '../lib/data';
import { CONFIG } from '../lib/config';
import { fmtDT, norm, toast, ago, flash } from '../lib/util';
import type { Report, AnnRow, EvRow } from '../lib/types';
import { DutyAdmin, TransitAdmin, ModerateAdmin, PollsAdmin, LostAdmin, PushAdmin, sendPush } from './AdminMore';
import { AdminOverview, AdminUsers } from './AdminPro';
import { PhotoPick, phUpload, phFrom, type Ph } from '../components/PhotoPick';
import { topicOf } from '../lib/push';

const VLAB: Record<string, string> = { pending: 'Për verifikim', ok: 'Verifikuar', rej: 'Refuzuar' };
const PST: Record<string, string> = { pending: 'Në pritje', published: 'Publikuar', rejected: 'Refuzuar' };

export default function Admin() {
  const { user, isAdmin, authReady, requireAuth, reload, setReports, setAnnRows, setEvRows, openReport } = useApp();
  const [tab, setTab] = useState('home');
  const [mod, setMod] = useState(0);
  const [reps, setReps] = useState<Report[] | null>(null);
  const [ann, setAnn] = useState<AnnRow[]>([]), [ev, setEv] = useState<EvRow[]>([]);
  const [sp, setSp] = useState<any[]>([]), [cm, setCm] = useState<any[]>([]), [users, setUsers] = useState<any[]>([]), [nl, setNl] = useState(0);
  const [aF, setAF] = useState('Për verifikim'), [q, setQ] = useState('');

  const load = useCallback(async () => {
    const [r, a, e, s, c, u, n] = await Promise.all([
      supabase.from('reports').select('*,report_contacts(name,phone)').order('created_at', { ascending: false }).limit(1000),
      supabase.from('announcements').select('*').order('starts', { ascending: false }).limit(300),
      supabase.from('events').select('*').order('date', { ascending: true }).limit(300),
      supabase.from('sponsor_requests').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('comments').select('id,body,created_at,hidden,target_type,target_id,user_id,profiles(username,full_name,avatar_url)').order('created_at', { ascending: false }).limit(200),
      supabase.from('profiles').select('id,username,full_name,avatar_url,neighborhood,created_at').order('created_at', { ascending: false }).limit(200),
      supabase.from('newsletter').select('email', { count: 'exact', head: true }),
    ]);
    setReps((r.data || []).map(fromRow)); setAnn((a.data as AnnRow[]) || []); setEv((e.data as EvRow[]) || []);
    setSp(s.data || []); setCm((c.data as any) || []); setUsers(u.data || []); setNl(n.count || 0);
    const pc = await Promise.all(['jobs', 'offers', 'businesses'].map(t => supabase.from(t).select('id', { count: 'exact', head: true }).eq('status', 'pending')));
    setMod(pc.reduce((a, x) => a + (x.count || 0), 0));
  }, []);
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  if (!authReady) return <section className="page"><PageHead crumb="Paneli i administratorit" title="Paneli i administratorit" /><Spinner /></section>;
  if (!user || !isAdmin) return (
    <section className="page">
      <PageHead crumb="Paneli i administratorit" title="Paneli i administratorit"><p>Verifiko raportimet, mirato postimet e qytetarëve dhe menaxho të dhënat e faqes.</p></PageHead>
      <div className="w" style={{ paddingBottom: 64 }}>
        <div className="fc" style={{ maxWidth: 480, display: 'grid', gap: 14 }}>
          <h2 style={{ fontSize: 24 }}>{user ? 'Kjo llogari nuk është administrator' : 'Hyr si administrator'}</h2>
          <p style={{ color: 'var(--mut)' }}>{user ? `Je i kyçur si ${user.email}. Paneli hapet vetëm për llogaritë e administratorëve.` : 'Përdor llogarinë tënde të administratorit (email dhe fjalëkalim, ose Google).'}</p>
          {!user && <button className="btn b-pri" type="button" onClick={() => requireAuth('Hyr me llogarinë e administratorit.', () => {})}>Hyr</button>}
        </div>
      </div>
    </section>
  );

  const err = () => toast('Ndryshimi nuk u ruajt. Provo përsëri.');
  const patchRep = async (r: Report, body: any) => { const { error } = await supabase.from('reports').update(body).eq('id', r.dbid); if (error) return err(); await load(); reload(); };
  const setVer = (r: Report, v: string) => patchRep(r, { verified: v }).then(() => toast(v === 'ok' ? 'Raportimi u verifikua.' : v === 'rej' ? 'Raportimi u refuzua dhe u fsheh.' : 'U kthye për verifikim.'));
  const setSt = (r: Report, s: string) => { const i = STEPS.indexOf(s as any); const hh = r.hist.filter(x => STEPS.indexOf(x.s) <= i); if (!hh.some(x => x.s === s)) hh.push({ s: s as any, ts: Date.now() }); patchRep(r, { status: s, history: hh }).then(() => { toast(`Statusi i ${r.id} u bë «${s}».`); if (s !== 'E pranuar') sendPush(s === 'E zgjidhur' ? 'Raportimi yt u zgjidh ✓' : 'Raportimi yt është në proces', `${r.t} (${r.id})`, '/#raportimet', { type: 'report', report_id: r.dbid }).catch(() => {}); }); };
  const delRep = async (r: Report) => { if (!confirm(`Ta fshij përgjithmonë raportimin ${r.id}?`)) return; const { error } = await supabase.from('reports').delete().eq('id', r.dbid); if (error) return err(); setReports(x => x.filter(y => y.id !== r.id)); load(); };
  const all = reps || [];
  const cnt = { pending: all.filter(r => r.v === 'pending').length };
  const list = all.filter(r => (aF === 'Të gjitha' || VLAB[r.v] === aF) && (!q || norm(`${r.id} ${r.t} ${r.d} ${r.l} ${r.c} ${r.name} ${r.tel}`).includes(norm(q.trim()))));
  const pend = [...ann, ...ev].filter(x => x.status === 'pending').length;
  const spNew = sp.filter(x => !x.done).length;
  const GROUPS: [string, [string, string, string, number?][]][] = [
    ['Paneli', [['home', 'chart', 'Përmbledhja']]],
    ['Përmbajtja', [['r', 'photo', 'Raportimet', cnt.pending], ['a', 'mega', 'Njoftimet', ann.filter(x => x.status === 'pending').length], ['e', 'cal', 'Ngjarjet', ev.filter(x => x.status === 'pending').length], ['c', 'chat', 'Komentet'], ['l', 'search', 'Të humburat']]],
    ['Qyteti', [['f', 'plus', 'Farmacitë'], ['t', 'dir', 'Transporti'], ['v', 'check', 'Sondazhet']]],
    ['Biznesi', [['j', 'doc', 'Punët'], ['o', 'star', 'Ofertat'], ['b', 'shop', 'Bizneset'], ['s', 'heart', 'Sponsorët', spNew]]],
    ['Komuniteti', [['u', 'users', 'Përdoruesit'], ['p', 'bell', 'Dërgo njoftim']]],
    ['Sistemi', [['k', 'gear', 'Konfigurimi']]],
  ];
  const TITLE = Object.fromEntries(GROUPS.flatMap(g => g[1].map(x => [x[0], x[2]])));

  return (
    <section className="page">
      <PageHead crumb="Paneli i administratorit" title="Paneli i administratorit">
        <p>Verifiko raportimet, mirato postimet e qytetarëve dhe menaxho të dhënat e faqes.</p>
        <div className="arow"><span>Je i kyçur si {user.email}</span><button className="lnk" type="button" onClick={() => { load(); toast('Të dhënat u rifreskuan.'); }}>Rifresko</button></div>
      </PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        {reps === null ? <Spinner /> : <>
          <div className="adm">
            <nav className="aside" aria-label="Paneli i administratorit">{GROUPS.map(([g, items]) => <div key={g} className="asg"><small>{g}</small>{items.map(([k, ic, l, n]) => <button key={k} type="button" aria-current={tab === k ? 'page' : undefined} onClick={() => { setTab(k); scrollTo({ top: 0, behavior: 'smooth' }); }}><Icon n={ic} /><span>{l}</span>{n ? <em>{n}</em> : null}</button>)}</div>)}</nav>
            <div className="amain">
          <div className="amh"><h2>{TITLE[tab]}</h2></div>
          {tab === 'home' && <AdminOverview reps={all} pendingPosts={pend} pendingMod={mod} comments={cm} sponsorsNew={spNew} newsletter={nl} go={setTab} />}

          {tab === 'r' && <>
            <div className="tools" style={{ marginTop: 6 }}>
              <Chips list={['Për verifikim', 'Verifikuar', 'Refuzuar', 'Të gjitha']} cur={aF} onPick={setAF} label="Filtro sipas verifikimit" />
              <div className="sbx"><Icon n="search" /><label className="sr" htmlFor="aq">Kërko</label><input id="aq" type="search" placeholder="Kërko kodin, emrin, vendin…" value={q} onChange={e => setQ(e.target.value)} /></div>
            </div>
            <div className="alist2">{list.length ? list.map(r => (
              <article key={r.id} className="ar">
                <button className="arimg" type="button" onClick={() => openReport(r.id)} aria-label={`Hap ${r.id}`}><Thumb r={r} /></button>
                <div className="arb">
                  <div className="arh"><b>{r.t}</b><span className={`vb v-${r.v}`}>{VLAB[r.v]}</span></div>
                  <small>{r.id} · {r.c} · {r.l} · {fmtDT(r.ts)}</small>
                  <small>{r.photos.length} foto · {r.lng != null ? 'me pin në hartë' : 'pa pin'}{r.name || r.tel ? ` · Raportoi: ${[r.name, r.tel].filter(Boolean).join(', ')}` : ''}</small>
                </div>
                <div className="arc">
                  <select aria-label={`Statusi i ${r.id}`} value={r.s} onChange={e => setSt(r, e.target.value)}>{STEPS.map(s => <option key={s}>{s}</option>)}</select>
                  {r.v !== 'ok' && <button className="lnk okb" type="button" onClick={() => setVer(r, 'ok')}>✓ Verifiko</button>}
                  {r.v !== 'rej' && <button className="lnk nob" type="button" onClick={() => setVer(r, 'rej')}>Refuzo</button>}
                  {r.v === 'rej' && <button className="lnk nob" type="button" onClick={() => delRep(r)}>Fshi</button>}
                </div>
              </article>
            )) : <p className="empty">Asnjë raportim këtu.</p>}</div>
          </>}

          {tab === 'a' && <PostAdmin kind="ann" rows={ann} onChange={async () => { await load(); const { data } = await supabase.from('announcements').select('*').eq('status', 'published').order('starts', { ascending: false }).limit(300); setAnnRows((data as AnnRow[]) || []); }} />}
          {tab === 'e' && <PostAdmin kind="ev" rows={ev} onChange={async () => { await load(); const { data } = await supabase.from('events').select('*').eq('status', 'published').order('date', { ascending: true }).limit(300); setEvRows((data as EvRow[]) || []); }} />}

          {tab === 'p' && <PushAdmin />}
          {tab === 'f' && <DutyAdmin />}
          {tab === 't' && <TransitAdmin />}
          {tab === 'j' && <ModerateAdmin table="jobs" kind="vende pune" />}
          {tab === 'b' && <ModerateAdmin table="businesses" kind="biznese të regjistruara" />}
          {tab === 'o' && <ModerateAdmin table="offers" kind="oferta" />}
          {tab === 'v' && <PollsAdmin />}
          {tab === 'l' && <LostAdmin />}
          {tab === 'c' && <div className="alist2">{cm.length ? cm.map(c => (
            <article key={c.id} className="ar" style={{ gridTemplateColumns: 'auto minmax(0,1fr) auto', opacity: c.hidden ? .6 : 1 }}>
              <Avatar name={c.profiles?.full_name || c.profiles?.username} url={c.profiles?.avatar_url} size={40} id={c.user_id} />
              <div className="arb"><div className="arh"><b>{c.profiles?.full_name || '@' + c.profiles?.username}</b>{c.hidden && <span className="vb v-rej">I fshehur</span>}</div><small>{c.body}</small><small>{ago(c.created_at)} · te {c.target_type === 'report' ? 'raportimi FD-' : c.target_type === 'announcement' ? 'njoftimi #' : 'ngjarja #'}{c.target_id}</small></div>
              <div className="arc"><button className="lnk" type="button" onClick={async () => { await supabase.from('comments').update({ hidden: !c.hidden }).eq('id', c.id); load(); }}>{c.hidden ? 'Shfaq' : 'Fshih'}</button><button className="lnk nob" type="button" onClick={async () => { await supabase.from('comments').delete().eq('id', c.id); load(); }}>Fshi</button></div>
            </article>
          )) : <p className="empty">Ende nuk ka komente.</p>}</div>}

          {tab === 'u' && <AdminUsers me={user.id} />}

          {tab === 's' && <div className="alist2">{sp.length ? sp.map(x => (
            <article key={x.id} className="ar" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
              <div className="arb"><div className="arh"><b>{x.business}</b><span className={`vb v-${x.done ? 'ok' : 'pending'}`}>{x.done ? 'U kontaktua' : 'E re'}</span></div><small>Paketa {x.package} · {x.price} · {fmtDT(x.created_at)}</small><small>{x.person} · {x.contact}</small>{x.message && <small>«{x.message}»</small>}</div>
              <div className="arc">{!x.done && <button className="lnk okb" type="button" onClick={async () => { await supabase.from('sponsor_requests').update({ done: true }).eq('id', x.id); load(); }}>✓ U kontaktua</button>}</div>
            </article>
          )) : <p className="empty">Ende nuk ka kërkesa. Shfaqen këtu kur një biznes plotëson formularin «Kërko ofertë».</p>}</div>}

          {tab === 'k' && <div className="cfg">
            <div className="cfgi"><h3>Databaza (Supabase) <span className="vb v-ok">Aktiv</span></h3><p>Raportimet, fotot, llogaritë, profilet, shokët, mesazhet, komentet, njoftimet, ngjarjet dhe kërkesat e sponsorëve ruhen në databazë. Rregullat e sigurisë lejojnë secilin të ndryshojë vetëm të dhënat e veta.</p></div>
            <div className="cfgi"><h3>Street View {CONFIG.googleKey ? <span className="vb v-ok">Aktiv</span> : <span className="vb v-pending">Pamje bazë</span>}</h3><p>{CONFIG.googleKey ? 'Çelësi i Google Maps është vendosur. Qytetarët prekin te problemi në Street View dhe pini vendoset aty. Kërkon Billing të aktivizuar te Google Cloud; pa të faqja shfaq vetë Street View bazë.' : 'Pa çelës Google, Street View tregohet si pamje bazë.'}</p></div>
            <div className="cfgi"><h3>Asistenti AI (Gemini)</h3><p>Funksioni <code>asistenti</code> në Supabase lexon çelësin <code>GEMINI_API_KEY</code> nga Edge Functions → Secrets. Përgjigjet bazohen në të dhënat e faqes dhe udhëzimet për Ferizajin.</p></div>
            <div className="cfgi"><h3>Harta, satelit dhe kërkimi i rrugëve <span className="vb v-ok">Aktiv</span></h3><p>OpenFreeMap, Esri dhe OpenStreetMap, pa çelës dhe pa pagesë për përdorim normal.</p></div>
          </div>}
            </div>
          </div>
        </>}
      </div>
    </section>
  );
}

function PostAdmin({ kind, rows, onChange }: { kind: 'ann' | 'ev'; rows: any[]; onChange: () => Promise<void> }) {
  const cats = Object.keys(kind === 'ann' ? CAT : ECOL), tbl = kind === 'ann' ? 'announcements' : 'events';
  const blank = { id: 0, category: cats[0], title: '', body: '', starts: '', ends: '', date: '', place: '', hours: '' };
  const [f, setF] = useState<any>(blank); const [err, setErr] = useState(''); const [sure, setSure] = useState<number | null>(null);
  const [ph, setPh] = useState<Ph>(null);
  const up = (o: any) => setF((s: any) => ({ ...s, ...o }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title.trim() || !(kind === 'ann' ? f.starts : f.date)) return setErr(kind === 'ann' ? 'Plotëso titullin dhe datën e fillimit.' : 'Plotëso titullin dhe datën.');
    const x: any = kind === 'ann' ? { category: f.category, title: f.title.trim(), body: f.body.trim(), starts: f.starts, ends: f.ends || null, hours: f.hours.trim() } : { category: f.category, title: f.title.trim(), body: f.body.trim(), date: f.date, place: f.place.trim(), hours: f.hours.trim() };
    try { x.photo = await phUpload(ph); } catch { return setErr('Fotoja nuk u ngarkua.'); }
    const { error } = f.id ? await supabase.from(tbl).update(x).eq('id', f.id) : await supabase.from(tbl).insert({ ...x, status: 'published' });
    if (error) return setErr('Nuk u ruajt. Provo përsëri.');
    setErr(''); toast(f.id ? 'Ndryshimet u ruajtën.' : 'U shtua dhe shfaqet në faqe.'); setF(blank); setPh(null); onChange();
  };
  const st = async (id: number, status: string) => { const { error } = await supabase.from(tbl).update({ status }).eq('id', id); if (error) return toast('Nuk u ruajt.'); toast(status === 'published' ? 'U miratua dhe tani shfaqet në faqe.' : 'Postimi u refuzua.'); onChange(); };
  const del = async (id: number) => { if (sure !== id) { setSure(id); setTimeout(() => setSure(null), 4000); return; } await supabase.from(tbl).delete().eq('id', id); setSure(null); toast('U fshi.'); onChange(); };
  const sorted = rows.slice().sort((a, b) => (b.status === 'pending' ? 1 : 0) - (a.status === 'pending' ? 1 : 0) || String(b.starts || b.date).localeCompare(String(a.starts || a.date)));
  return (
    <div>
      <form className="fc aform" onSubmit={save} noValidate id={`pf-${kind}`}>
        <h3>{f.id ? (kind === 'ann' ? 'Ndrysho njoftimin' : 'Ndrysho ngjarjen') : kind === 'ann' ? 'Shto njoftim' : 'Shto ngjarje'}</h3>
        <div className="g2"><div className="f"><label>Kategoria</label><select value={f.category} onChange={e => up({ category: e.target.value })}>{cats.map(c => <option key={c}>{c}</option>)}</select></div>
          {kind === 'ann' ? <div className="f"><label>Orari</label><input placeholder="P.sh. 09:00–14:00" value={f.hours || ''} onChange={e => up({ hours: e.target.value })} /></div> : <div className="f"><label>Data *</label><input type="date" value={f.date || ''} onChange={e => up({ date: e.target.value })} /></div>}</div>
        <div className="f"><label>Titulli *</label><input maxLength={140} value={f.title} onChange={e => up({ title: e.target.value })} /></div>
        <div className="f"><label>Përshkrimi</label><textarea maxLength={600} value={f.body || ''} onChange={e => up({ body: e.target.value })} /></div>
        {kind === 'ann' ? <div className="g2"><div className="f"><label>Fillon *</label><input type="date" value={f.starts || ''} onChange={e => up({ starts: e.target.value })} /></div><div className="f"><label>Mbaron</label><input type="date" value={f.ends || ''} onChange={e => up({ ends: e.target.value })} /></div></div>
          : <div className="g2"><div className="f"><label>Vendi</label><input placeholder="P.sh. Qendra e qytetit" value={f.place || ''} onChange={e => up({ place: e.target.value })} /></div><div className="f"><label>Ora</label><input placeholder="P.sh. 19:30" value={f.hours || ''} onChange={e => up({ hours: e.target.value })} /></div></div>}
        <PhotoPick value={ph} onChange={setPh} label="Foto (opsionale)" />
        <p className="err" role="alert" style={{ marginTop: 10 }}>{err}</p>
        <div className="acts" style={{ justifyContent: 'flex-start' }}><button className="btn b-pri" type="submit">Ruaj</button>{f.id ? <button className="btn b-soft" type="button" onClick={() => { setF(blank); setPh(null); }}>Anulo</button> : null}</div>
      </form>
      <div className="alist2" style={{ marginTop: 16 }}>{sorted.length ? sorted.map(x => (
        <article key={x.id} className="ar" style={{ gridTemplateColumns: x.photo ? 'auto minmax(0,1fr) auto' : 'minmax(0,1fr) auto' }}>
          {x.photo && <a className="arimg" href={x.photo} target="_blank" rel="noopener"><img src={x.photo} alt="" /></a>}
          <div className="arb">
            <div className="arh"><b>{x.title}</b><span className="tag" style={{ ['--c' as string]: (kind === 'ann' ? CAT : ECOL)[x.category] || '#6b6a70' }}>{x.category}</span>{!isPub(x) && <span className={`pst ${x.status}`}>{PST[x.status]}</span>}</div>
            <small>{kind === 'ann' ? `${x.starts}${x.ends && x.ends !== x.starts ? ' – ' + x.ends : ''}` : x.date}{x.hours ? ' · ' + x.hours : ''}{x.place ? ' · ' + x.place : ''}{x.author_name ? ' · nga ' + x.author_name : ''}</small>
            {x.body && x.status === 'pending' && <small style={{ display: 'block', marginTop: 4 }}>{x.body}</small>}
          </div>
          <div className="arc">
            {x.status === 'pending' && <><button className="btn b-pri" style={{ minHeight: 38, padding: '0 14px' }} type="button" onClick={() => st(x.id, 'published')}>Mirato</button><button className="lnk nob" type="button" onClick={() => st(x.id, 'rejected')}>Refuzo</button></>}
            {isPub(x) && <button className="lnk" type="button" onClick={() => sendPush(x.title, [x.hours, x.place, (x.body || '').slice(0, 120)].filter(Boolean).join(' · '), kind === 'ann' ? '/#njoftime' : '/#ngjarje', { type: 'topic', topic: topicOf(kind, x.category) }).then(r => toast(`Njoftimi shkoi te ${r.sent} pajisje.`)).catch(() => toast('Njoftimi nuk u dërgua.'))}><Icon n="mega" />Në telefon</button>}
            <button className="lnk" type="button" onClick={() => { setF({ ...blank, ...x, ends: x.ends || '', body: x.body || '', hours: x.hours || '', place: x.place || '' }); setPh(phFrom(x.photo)); flash(document.getElementById(`pf-${kind}`)); }}>Ndrysho</button>
            <button className="lnk nob" type="button" onClick={() => del(x.id)}>{sure === x.id ? 'Konfirmo fshirjen' : 'Fshi'}</button>
          </div>
        </article>
      )) : <p className="empty">Ende nuk ka.</p>}</div>
    </div>
  );
}
