import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state';
import { PageHead, Avatar, Spinner } from '../components/common';
import { Icon } from '../components/Icon';
import { supabase } from '../lib/supabase';
import type { Profile } from '../lib/types';
import { MON, fmt, fmtTime, ago, toast, go } from '../lib/util';
import { CAT, ECOL } from '../lib/data';
import { PhotoPick, phUpload, phRead, type Ph } from '../components/PhotoPick';
import { userStats, points, BADGES, type Stats } from '../lib/city';

type Mini = Pick<Profile, 'id' | 'username' | 'full_name' | 'avatar_url' | 'neighborhood'>;
interface Fr { id: number; status: 'pending' | 'accepted'; requester: string; addressee: string; created_at: string; r: Mini; a: Mini }
const FSEL = 'id,status,requester,addressee,created_at,r:profiles!friendships_requester_fkey(id,username,full_name,avatar_url,neighborhood),a:profiles!friendships_addressee_fkey(id,username,full_name,avatar_url,neighborhood)';
const dn = (p?: Partial<Mini> | null) => p?.full_name || (p?.username ? '@' + p.username : 'Qytetar');

function NeedLogin({ what }: { what: string }) {
  const { requireAuth } = useApp();
  return (
    <div className="w" style={{ paddingBottom: 64 }}>
      <div className="fc" style={{ maxWidth: 520, textAlign: 'center', display: 'grid', gap: 14, justifyItems: 'center' }}>
        <span className="av s56 round" style={{ ['--c' as string]: '#141416' }}><Icon n="users" /></span>
        <h2 style={{ fontSize: 26 }}>Hyr për të parë {what}</h2>
        <p style={{ color: 'var(--mut)' }}>Me llogari shton shokë, shkruan mesazhe private dhe komenton njoftimet, ngjarjet dhe raportimet.</p>
        <button className="btn b-pri" type="button" onClick={() => requireAuth('', () => {})}>Hyr ose krijo llogari</button>
      </div>
    </div>
  );
}

/** Gjendja e shoqërisë me një qytetar dhe veprimet. */
function useFriendship(other?: string) {
  const { user } = useApp();
  const [f, setF] = useState<Fr | null | undefined>(undefined);
  const load = useCallback(async () => {
    if (!user || !other || other === user.id) { setF(null); return; }
    const { data } = await supabase.from('friendships').select(FSEL).or(`and(requester.eq.${user.id},addressee.eq.${other}),and(requester.eq.${other},addressee.eq.${user.id})`).maybeSingle();
    setF((data as any) || null);
  }, [user, other]);
  useEffect(() => { load(); }, [load]);
  return { f, load };
}

export function FriendButtons({ other, compact, onChange }: { other: Mini; compact?: boolean; onChange?: () => void }) {
  const { user, requireAuth } = useApp();
  const { f, load } = useFriendship(other.id);
  const [sure, setSure] = useState(false);
  const done = () => { load(); onChange?.(); };
  if (user?.id === other.id) return null;
  const add = () => requireAuth('Për të shtuar shokë duhet llogari.', async () => {
    const { error } = await supabase.from('friendships').insert({ addressee: other.id });
    if (error) toast(/duplicate|unique/i.test(error.message) ? 'Kërkesa ekziston tashmë.' : 'Kërkesa nuk u dërgua.'); else toast(`Kërkesa për shoqëri iu dërgua ${dn(other)}.`);
    done();
  });
  const accept = async () => { const { error } = await supabase.from('friendships').update({ status: 'accepted' }).eq('id', f!.id); if (error) toast('Nuk u pranua.'); else toast(`Tani je shok me ${dn(other)}.`); done(); };
  const remove = async () => { if (!sure) { setSure(true); setTimeout(() => setSure(false), 4000); return; } await supabase.from('friendships').delete().eq('id', f!.id); setSure(false); done(); };
  const cls = compact ? 'btn' : 'btn';
  if (!user || f === null) return <button className={`${cls} b-pri`} type="button" onClick={add}><Icon n="userplus" />Shto shok</button>;
  if (f === undefined) return null;
  if (f.status === 'accepted') return <>
    <button className={`${cls} b-pri`} type="button" onClick={() => go('mesazhet/' + other.username)}><Icon n="chat" />Mesazh</button>
    <button className={`${cls} b-soft`} type="button" onClick={remove}>{sure ? 'Konfirmo heqjen' : <><Icon n="check" />Shokë</>}</button>
  </>;
  if (f.addressee === user.id) return <>
    <button className={`${cls} b-pri`} type="button" onClick={accept}><Icon n="check" />Prano</button>
    <button className={`${cls} b-soft`} type="button" onClick={remove}>{sure ? 'Konfirmo' : 'Refuzo'}</button>
  </>;
  return <button className={`${cls} b-soft`} type="button" onClick={remove}>{sure ? 'Anulo kërkesën?' : 'Kërkesa u dërgua'}</button>;
}

/* ---------------- PROFILI ---------------- */
export function ProfilePage({ param }: { param: string }) {
  const { user, profile: me, setDlg, authReady, openDetail } = useApp();
  const [p, setP] = useState<Profile | null | undefined>(undefined);
  const [friends, setFriends] = useState(0);
  const [posts, setPosts] = useState<any[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const uname = param || me?.username || '';

  useEffect(() => {
    if (!uname) { setP(authReady && !user ? null : undefined); return; }
    let dead = false; setP(undefined);
    (async () => {
      const { data } = await supabase.from('profiles').select('*').eq('username', uname.toLowerCase()).maybeSingle();
      if (dead) return; setP((data as Profile) || null);
      if (!data) return;
      const [c, a, e] = await Promise.all([
        supabase.from('friendships').select('id', { count: 'exact', head: true }).eq('status', 'accepted').or(`requester.eq.${data.id},addressee.eq.${data.id}`),
        supabase.from('announcements').select('id,title,category,starts,status').eq('created_by', data.id).order('id', { ascending: false }).limit(20),
        supabase.from('events').select('id,title,category,date,status').eq('created_by', data.id).order('id', { ascending: false }).limit(20),
      ]);
      if (dead) return;
      setFriends(c.count || 0);
      userStats(data.id).then(s => { if (!dead) setStats(s); }).catch(() => {});
      setPosts([...(a.data || []).map(x => ({ ...x, k: 'ann' })), ...(e.data || []).map(x => ({ ...x, k: 'ev' }))]);
    })();
    return () => { dead = true; };
  }, [uname, me?.username, authReady, user]);

  if (!uname && authReady && !user) return <section className="page"><PageHead crumb="Profili" title="Profili" /><NeedLogin what="profilin tënd" /></section>;
  if (p === undefined) return <section className="page"><PageHead crumb="Profili" title="Profili" /><Spinner /></section>;
  if (p === null) return <section className="page"><PageHead crumb="Profili" title="Profili nuk u gjet"><p>Ky qytetar nuk ekziston ose ka ndryshuar emrin e përdoruesit.</p></PageHead></section>;
  const mine = user?.id === p.id;
  const d = new Date(p.created_at);
  return (
    <section className="page">
      <div className="w ph"><nav className="crumb" aria-label="Rruga"><a href="#ballina">Ballina</a><span>/</span><a href="#shoket">Qytetarët</a><span>/</span><span>@{p.username}</span></nav></div>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)' }}>
        <div className="pfh">
          <Avatar name={p.full_name || p.username} url={p.avatar_url} size={120} id={p.id} />
          <div>
            <h1>{p.full_name || '@' + p.username}</h1>
            <p className="un">@{p.username}</p>
            {p.bio && <p className="bio">{p.bio}</p>}
            <div className="meta">{p.neighborhood && <span><Icon n="pin" />{p.neighborhood}, Ferizaj</span>}<span><Icon n="cal" />Anëtar që nga {MON[d.getMonth()]} {d.getFullYear()}</span></div>
            <div className="pfstats"><div><b>{stats ? points(stats) : '–'}</b><span>pikë qytetare</span></div><div><b>{friends}</b><span>shokë</span></div><div><b>{posts.filter(x => x.status === 'published').length}</b><span>postime</span></div></div>
            {stats && <div className="badges">{BADGES.map(b => { const ok = b.ok(stats); return <span key={b.t} className={`bdg${ok ? ' on' : ''}`} title={`${b.t}: ${b.d}`}><Icon n={b.k} />{b.t}</span>; })}</div>}
            <div className="pfacts">
              {mine ? <>
                <button className="btn b-pri" type="button" onClick={() => setDlg({ k: 'editProfile' })}><Icon n="edit" />Ndrysho profilin</button>
                <a className="btn b-soft" href="#shoket"><Icon n="users" />Shokët e mi</a>
              </> : <FriendButtons other={p} />}
            </div>
          </div>
        </div>
        <div className="sh" style={{ marginTop: 32 }}><h2>Postimet{mine ? ' e mia' : ''}</h2></div>
        <div className="pgrid">
          {posts.filter(x => mine || x.status === 'published').length ? posts.filter(x => mine || x.status === 'published').map(x => (
            <article key={x.k + x.id} className="prow" style={{ alignItems: 'flex-start' }}>
              <span className="dic" style={{ ['--t' as string]: (x.k === 'ann' ? CAT : ECOL)[x.category] }}><Icon n={x.k === 'ann' ? 'mega' : 'cal'} /></span>
              <div className="pi"><b>{x.title}</b><small>{x.k === 'ann' ? 'Njoftim' : 'Ngjarje'} · {x.category} · {fmt(new Date((x.starts || x.date) + 'T00:00'))}</small>
                {x.status !== 'published' ? <span className={`pst ${x.status}`} style={{ display: 'inline-block', marginTop: 6 }}>{x.status === 'pending' ? 'Në pritje' : 'Refuzuar'}</span> : <button className="lnk cbtn" type="button" onClick={() => openDetail(x.k, x.id)}><Icon n="chat" />Komentet</button>}
              </div>
            </article>
          )) : <p className="empty" style={{ textAlign: 'left', padding: '8px 0' }}>{mine ? 'Ende nuk ke shpallur njoftime ose ngjarje.' : 'Ende nuk ka postime.'}</p>}
        </div>
      </div>
    </section>
  );
}

/* ---------------- SHOKËT ---------------- */
export function FriendsPage() {
  const { user, authReady } = useApp();
  const [tab, setTab] = useState<'f' | 'r' | 's'>('f');
  const [list, setList] = useState<Fr[] | null>(null);
  const [q, setQ] = useState(''); const [found, setFound] = useState<Mini[] | null>(null);
  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.from('friendships').select(FSEL).or(`requester.eq.${user.id},addressee.eq.${user.id}`).order('created_at', { ascending: false });
    setList((data as any) || []);
  }, [user]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (tab !== 's') return;
    const v = q.trim().replace(/[%_,()]/g, '');
    const t = setTimeout(async () => {
      let qq = supabase.from('profiles').select('id,username,full_name,avatar_url,neighborhood').neq('id', user?.id || '00000000-0000-0000-0000-000000000000');
      if (v.length >= 2) qq = qq.or(`username.ilike.%${v}%,full_name.ilike.%${v}%,neighborhood.ilike.%${v}%`); else qq = qq.order('created_at', { ascending: false });
      const { data } = await qq.limit(24); setFound((data as any) || []);
    }, 250);
    return () => clearTimeout(t);
  }, [q, tab, user]);
  if (authReady && !user) return <section className="page"><PageHead crumb="Shokët" title="Shokët" /><NeedLogin what="shokët" /></section>;
  const other = (f: Fr) => (f.requester === user?.id ? f.a : f.r);
  const fr = (list || []).filter(f => f.status === 'accepted'), inc = (list || []).filter(f => f.status === 'pending' && f.addressee === user?.id), out = (list || []).filter(f => f.status === 'pending' && f.requester === user?.id);
  const Row = ({ p, extra }: { p: Mini; extra?: string }) => (
    <div className="prow">
      <a href={`#profili/${p.username}`}><Avatar name={dn(p)} url={p.avatar_url} size={48} id={p.id} /></a>
      <div className="pi"><a href={`#profili/${p.username}`}>{dn(p)}</a><small>@{p.username}{p.neighborhood ? ` · ${p.neighborhood}` : ''}{extra ? ` · ${extra}` : ''}</small></div>
      <div className="pa"><FriendButtons other={p} compact onChange={load} /></div>
    </div>
  );
  return (
    <section className="page">
      <PageHead crumb="Shokët" title="Shokët dhe qytetarët"><p>Gjej bashkëqytetarë, shto shokë dhe shkruaju mesazhe private.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(36px,6vw,64px)', maxWidth: 860 }}>
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'f'} onClick={() => setTab('f')}>Shokët{fr.length ? ` (${fr.length})` : ''}</button>
          <button type="button" role="tab" aria-selected={tab === 'r'} onClick={() => setTab('r')}>Kërkesat{inc.length ? ` (${inc.length})` : ''}</button>
          <button type="button" role="tab" aria-selected={tab === 's'} onClick={() => setTab('s')}><Icon n="search" />Gjej qytetarë</button>
        </div>
        {list === null ? <Spinner /> : tab === 'f' ? (
          <div className="plist">{fr.length ? fr.map(f => <Row key={f.id} p={other(f)} extra={`shokë që nga ${fmt(new Date(f.created_at))}`} />) : <div className="notice"><Icon n="info" /><span>Ende nuk ke shokë. Kliko <button className="lnk" type="button" onClick={() => setTab('s')}>Gjej qytetarë</button> për të gjetur njerëz që njeh.</span></div>}</div>
        ) : tab === 'r' ? (
          <div className="plist">
            <h3 style={{ fontSize: 18, margin: '6px 0' }}>Të ardhura</h3>
            {inc.length ? inc.map(f => <Row key={f.id} p={f.r} extra={ago(f.created_at)} />) : <p className="cnote">Asnjë kërkesë e re.</p>}
            <h3 style={{ fontSize: 18, margin: '18px 0 6px' }}>Të dërguara</h3>
            {out.length ? out.map(f => <Row key={f.id} p={f.a} extra={ago(f.created_at)} />) : <p className="cnote">Nuk ke kërkesa në pritje.</p>}
          </div>
        ) : (
          <div className="plist">
            <div className="sbx"><Icon n="search" /><label className="sr" htmlFor="pq">Kërko qytetarë</label><input id="pq" type="search" placeholder="Kërko sipas emrit, @përdoruesit ose lagjes" value={q} onChange={e => setQ(e.target.value)} autoComplete="off" /></div>
            {found === null ? <Spinner /> : found.length ? <>{q.trim().length < 2 && <p className="cnote">Anëtarët më të rinj:</p>}{found.map(p => <Row key={p.id} p={p} />)}</> : <p className="cnote">Asnjë qytetar me këtë emër.</p>}
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------- MESAZHET ---------------- */
interface Msg { id: number; sender: string; recipient: string; body: string; photo?: string | null; created_at: string; read_at: string | null }
export function MessagesPage({ param }: { param: string }) {
  const { user, authReady, refreshUnread } = useApp();
  const [friends, setFriends] = useState<Mini[] | null>(null);
  const [last, setLast] = useState<Record<string, Msg>>({});
  const [unr, setUnr] = useState<Record<string, number>>({});
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [txt, setTxt] = useState(''); const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const cur = useMemo(() => friends?.find(f => f.username === param.toLowerCase()) || null, [friends, param]);

  const loadList = useCallback(async () => {
    if (!user) return;
    const [f, m] = await Promise.all([
      supabase.from('friendships').select(FSEL).eq('status', 'accepted').or(`requester.eq.${user.id},addressee.eq.${user.id}`),
      supabase.from('messages').select('*').or(`sender.eq.${user.id},recipient.eq.${user.id}`).order('created_at', { ascending: false }).limit(400),
    ]);
    const fl = ((f.data as any) || []).map((x: Fr) => (x.requester === user.id ? x.a : x.r)) as Mini[];
    const L: Record<string, Msg> = {}, U: Record<string, number> = {};
    ((m.data as Msg[]) || []).forEach(x => { const o = x.sender === user.id ? x.recipient : x.sender; if (!L[o]) L[o] = x; if (x.recipient === user.id && !x.read_at) U[o] = (U[o] || 0) + 1; });
    fl.sort((a, b) => (L[b.id]?.created_at || '').localeCompare(L[a.id]?.created_at || ''));
    setFriends(fl); setLast(L); setUnr(U);
  }, [user]);
  useEffect(() => { loadList(); }, [loadList]);

  const loadChat = useCallback(async () => {
    if (!user || !cur) return;
    const { data } = await supabase.from('messages').select('*').or(`and(sender.eq.${user.id},recipient.eq.${cur.id}),and(sender.eq.${cur.id},recipient.eq.${user.id})`).order('created_at', { ascending: true }).limit(500);
    setMsgs((data as Msg[]) || []);
    await supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('recipient', user.id).eq('sender', cur.id).is('read_at', null);
    setUnr(u => ({ ...u, [cur.id]: 0 })); refreshUnread();
  }, [user, cur, refreshUnread]);
  useEffect(() => { setMsgs([]); loadChat(); }, [loadChat]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length, cur?.id]);

  /* mesazhet e reja në kohë reale */
  useEffect(() => {
    const f = (e: Event) => {
      const m = (e as CustomEvent).detail as Msg;
      if (cur && m.sender === cur.id) { setMsgs(x => (x.some(y => y.id === m.id) ? x : [...x, m])); supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('id', m.id).then(() => refreshUnread()); }
      else setUnr(u => ({ ...u, [m.sender]: (u[m.sender] || 0) + 1 }));
      setLast(l => ({ ...l, [m.sender]: m }));
    };
    addEventListener('fd:message', f); return () => removeEventListener('fd:message', f);
  }, [cur, refreshUnread]);

  const [ph, setPh] = useState<Ph>(null);
  const send = async () => {
    const body = txt.trim() || (ph ? '📷' : ''); if (!body || !cur || !user || busy) return;
    setBusy(true);
    let photo: string | null = null;
    try { photo = await phUpload(ph); } catch { setBusy(false); toast('Fotoja nuk u ngarkua.'); return; }
    const { data, error } = await supabase.from('messages').insert({ recipient: cur.id, body, photo }).select().single();
    setBusy(false);
    if (error) { toast('Mesazhi nuk u dërgua. Mund t\'u shkruash vetëm shokëve.'); return; }
    setTxt(''); setPh(null); setMsgs(x => [...x, data as Msg]); setLast(l => ({ ...l, [cur.id]: data as Msg }));
  };

  if (authReady && !user) return <section className="page"><PageHead crumb="Mesazhet" title="Mesazhet" /><NeedLogin what="mesazhet" /></section>;
  let lastDay = '';
  return (
    <section className="page">
      <PageHead crumb="Mesazhet" title="Mesazhet"><p>Biseda private me shokët e tu. Mesazhet i shihni vetëm ju të dy.</p></PageHead>
      <div className="w" style={{ paddingBottom: 'clamp(24px,5vw,56px)' }}>
        <div className={`chatw${cur ? ' open' : ''}`}>
          <div className="clist">
            <h2>Bisedat</h2>
            {friends === null ? <Spinner /> : friends.length ? friends.map(f => (
              <a key={f.id} className="citem" href={`#mesazhet/${f.username}`} aria-current={cur?.id === f.id ? 'page' : undefined}>
                <Avatar name={dn(f)} url={f.avatar_url} size={48} id={f.id} />
                <span className="ci"><b>{dn(f)}</b><small>{last[f.id] ? `${last[f.id].sender === user?.id ? 'Ti: ' : ''}${last[f.id].body}` : 'Shkruaj mesazhin e parë'}</small></span>
                {unr[f.id] ? <span className="dot" aria-label={`${unr[f.id]} të palexuara`} /> : null}
              </a>
            )) : <div className="cempty"><Icon n="users" /><p>Mesazhet janë vetëm mes shokëve.</p><a className="btn b-pri" href="#shoket">Gjej shokë</a></div>}
          </div>
          <div className="cpane">
            {cur ? <>
              <div className="chead">
                <a className="ib" href="#mesazhet" aria-label="Kthehu te bisedat" style={{ display: 'grid' }}><Icon n="back" /></a>
                <a href={`#profili/${cur.username}`}><Avatar name={dn(cur)} url={cur.avatar_url} size={40} id={cur.id} /></a>
                <a href={`#profili/${cur.username}`}><b>{dn(cur)}</b><small>@{cur.username}</small></a>
              </div>
              <div className="cmsgs" aria-live="polite">
                {msgs.length === 0 && <div className="cempty"><p>Ende nuk keni shkruar. Thuaj një përshëndetje.</p></div>}
                {msgs.map(m => {
                  const dd = fmt(new Date(m.created_at)); const show = dd !== lastDay; lastDay = dd;
                  return <div key={m.id} style={{ display: 'contents' }}>{show && <span className="cday">{dd}</span>}<div className={`msg ${m.sender === user?.id ? 'me' : 'them'}`}>{m.photo && <a href={m.photo} target="_blank" rel="noopener"><img className="mph" src={m.photo} alt="" loading="lazy" /></a>}{m.body !== '📷' && m.body}<time>{fmtTime(m.created_at)}{m.sender === user?.id && m.read_at ? ' · Parë' : ''}</time></div></div>;
                })}
                <div ref={end} />
              </div>
              <form className="csend" onSubmit={e => { e.preventDefault(); send(); }}>
                {ph && <div className="cphp"><img src={ph.url} alt="" /><button className="ib" type="button" aria-label="Hiq foton" onClick={() => setPh(null)}><Icon n="x" /></button></div>}
                <label className="ib camb" htmlFor="mph" aria-label="Shto foto"><Icon n="photo" /></label><input id="mph" className="sr" type="file" accept="image/*" onChange={async e => { const p = await phRead(e.target.files?.[0]); e.target.value = ''; if (p) setPh(p); }} />
                <label className="sr" htmlFor="mtxt">Shkruaj mesazh</label>
                <textarea id="mtxt" maxLength={2000} placeholder="Shkruaj mesazh…" value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
                <button className="btn b-pri" type="submit" disabled={busy || (!txt.trim() && !ph)} aria-label="Dërgo"><Icon n="send" /></button>
              </form>
            </> : param && friends ? <div className="cempty"><p>Mund t'i shkruash vetëm shokëve. Shto @{param} si shok fillimisht.</p><a className="btn b-pri" href={`#profili/${param}`}>Hap profilin</a></div>
              : <div className="cempty"><Icon n="chat" /><p>Zgjidh një bisedë nga lista.</p></div>}
          </div>
        </div>
      </div>
    </section>
  );
}
