import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useApp } from '../state';
import { Avatar } from './common';
import { Icon } from './Icon';
import { ago, toast } from '../lib/util';

interface Cm { id: number; body: string; created_at: string; user_id: string; hidden: boolean; profiles: { username: string; full_name: string; avatar_url: string | null } | null; }

export function Comments({ type, id }: { type: 'report' | 'announcement' | 'event'; id: number }) {
  const { user, isAdmin, requireAuth } = useApp();
  const [list, setList] = useState<Cm[] | null>(null);
  const [txt, setTxt] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data } = await supabase.from('comments').select('id,body,created_at,user_id,hidden,profiles(username,full_name,avatar_url)')
      .eq('target_type', type).eq('target_id', id).order('created_at', { ascending: true }).limit(200);
    setList((data as any) || []);
  };
  useEffect(() => { setList(null); load(); }, [type, id]); // eslint-disable-line

  const send = async () => {
    const body = txt.trim(); if (!body) return;
    if (!user) { requireAuth('Për të komentuar duhet llogari. Hyr me Google ose me email.', () => {}); return; }
    setBusy(true);
    const { error } = await supabase.from('comments').insert({ target_type: type, target_id: id, body });
    setBusy(false);
    if (error) { toast('Komenti nuk u dërgua. Provo përsëri.'); return; }
    setTxt(''); load();
  };
  const del = async (c: Cm) => {
    const { error } = await supabase.from('comments').delete().eq('id', c.id);
    if (error) toast('Komenti nuk u fshi.'); else setList(l => (l || []).filter(x => x.id !== c.id));
  };
  const hide = async (c: Cm) => {
    const { error } = await supabase.from('comments').update({ hidden: !c.hidden }).eq('id', c.id);
    if (error) toast('Ndryshimi nuk u ruajt.'); else load();
  };

  return (
    <section className="cmts" aria-label="Komentet">
      <h3>Komentet{list && list.length ? ` (${list.length})` : ''}</h3>
      {list === null ? <p className="cnote">Duke u ngarkuar…</p> : list.length === 0 ? <p className="cnote">Ende nuk ka komente. Shkruaj i pari.</p> :
        list.map(c => (
          <div className="cmt" key={c.id} style={c.hidden ? { opacity: .55 } : undefined}>
            <a href={c.profiles ? `#profili/${c.profiles.username}` : undefined}><Avatar name={c.profiles?.full_name || c.profiles?.username} url={c.profiles?.avatar_url} size={32} id={c.user_id} /></a>
            <div className="bub">
              <header>{c.profiles ? <a href={`#profili/${c.profiles.username}`}>{c.profiles.full_name || '@' + c.profiles.username}</a> : <b>Qytetar</b>}<small>{ago(c.created_at)}{c.hidden ? ' · i fshehur' : ''}</small></header>
              <p>{c.body}</p>
              {(user?.id === c.user_id || isAdmin) && (
                <span style={{ display: 'flex', gap: 12 }}>
                  <button className="lnk nob" type="button" onClick={() => del(c)}>Fshi</button>
                  {isAdmin && <button className="lnk" type="button" onClick={() => hide(c)}>{c.hidden ? 'Shfaq' : 'Fshih'}</button>}
                </span>
              )}
            </div>
          </div>
        ))}
      <form className="cform" onSubmit={e => { e.preventDefault(); send(); }}>
        <label className="sr" htmlFor={`cm-${type}-${id}`}>Shkruaj koment</label>
        <textarea id={`cm-${type}-${id}`} value={txt} maxLength={1000} placeholder={user ? 'Shkruaj një koment…' : 'Hyr për të komentuar…'}
          onFocus={() => { if (!user) requireAuth('Për të komentuar duhet llogari. Hyr me Google ose me email.', () => {}); }}
          onChange={e => setTxt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button className="btn b-pri" type="submit" disabled={busy || !txt.trim()} aria-label="Dërgo komentin"><Icon n="send" /></button>
      </form>
    </section>
  );
}
