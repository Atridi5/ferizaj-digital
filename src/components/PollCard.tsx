import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../state';
import { Icon } from './Icon';
import { supabase } from '../lib/supabase';
import { pollOpen, pollResults, type Poll } from '../lib/city';
import { fmt, toast } from '../lib/util';

export function PollCard({ p, compact }: { p: Poll; compact?: boolean }) {
  const { user, profile, requireAuth } = useApp();
  const [res, setRes] = useState<{ option: number; neighborhood: string; votes: number }[] | null>(null);
  const [mine, setMine] = useState<number | null | undefined>(undefined);
  const [byHood, setByHood] = useState(false);
  const load = useCallback(async () => {
    setRes(await pollResults(p.id));
    if (user) { const { data } = await supabase.from('poll_votes').select('option').eq('poll_id', p.id).eq('user_id', user.id).maybeSingle(); setMine(data ? data.option : null); } else setMine(null);
  }, [p.id, user]);
  useEffect(() => { load(); }, [load]);
  const open = pollOpen(p);
  const vote = (i: number) => requireAuth('Për të votuar duhet llogari (një votë për person).', async () => {
    const { error } = await supabase.from('poll_votes').insert({ poll_id: p.id, option: i, neighborhood: profile?.neighborhood || '' });
    if (error) toast(/duplicate|unique/i.test(error.message) ? 'Ke votuar tashmë.' : 'Vota nuk u regjistrua.'); else toast('Faleminderit për votën!');
    load();
  });
  const tot = (res || []).reduce((a, r) => a + Number(r.votes), 0);
  const per = p.options.map((_, i) => (res || []).filter(r => r.option === i).reduce((a, r) => a + Number(r.votes), 0));
  const show = mine != null || !open;
  const hoods = useMemo(() => {
    const m: Record<string, number[]> = {};
    (res || []).forEach(r => { const h = r.neighborhood || 'Pa lagje'; (m[h] ||= p.options.map(() => 0))[r.option] += Number(r.votes); });
    return Object.entries(m).sort((a, b) => b[1].reduce((x, y) => x + y, 0) - a[1].reduce((x, y) => x + y, 0)).slice(0, 8);
  }, [res, p.options]);
  return (
    <article className="poll">
      <div className="dh"><span className={`pst ${open ? 'published' : 'rejected'}`}>{open ? 'Hapur' : 'Mbyllur'}</span><small>{tot} vota{p.ends_at ? ` · ${open ? 'mbyllet' : 'u mbyll'} më ${fmt(new Date(p.ends_at + 'T00:00'))}` : ''}</small></div>
      <h3>{p.question}</h3>
      <div className="popts">{p.options.map((o, i) => show ? (
        <div key={i} className={`pres${mine === i ? ' me' : ''}`}><span className="pbar" style={{ width: `${tot ? (per[i] / tot) * 100 : 0}%` }} /><span className="pl">{o}{mine === i ? ' ✓' : ''}</span><b>{tot ? Math.round((per[i] / tot) * 100) : 0}%</b></div>
      ) : <button key={i} type="button" className="popt" disabled={mine === undefined} onClick={() => vote(i)}>{o}</button>)}</div>
      {!user && open && <p className="cnote" style={{ marginTop: 8 }}>Hyr për të votuar. Rezultatet shfaqen pas votës.</p>}
      {show && !compact && hoods.length > 0 && <>
        <button className="lnk" type="button" onClick={() => setByHood(!byHood)} style={{ marginTop: 10 }}><Icon n="pin" />{byHood ? 'Fshih' : 'Shiko'} rezultatet sipas lagjeve</button>
        {byHood && <div className="hoodres">{hoods.map(([h, v]) => { const t = v.reduce((a, b) => a + b, 0), top = v.indexOf(Math.max(...v)); return <div key={h}><b>{h}</b><span>{p.options[top]}</span><small>{Math.round((v[top] / t) * 100)}% · {t} vota</small></div>; })}</div>}
      </>}
    </article>
  );
}
