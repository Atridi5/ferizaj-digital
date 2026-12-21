import { Icon } from './Icon';
import { shrink, toast } from '../lib/util';
import { uploadReportPhoto } from '../lib/db';

/* Një foto për postime: njoftime, ngjarje, punë, oferta, mesazhe. */
export type Ph = { url: string; blob?: Blob } | null;
export const phFrom = (url?: string | null): Ph => (url ? { url } : null);
export async function phUpload(p: Ph): Promise<string | null> {
  if (!p) return null;
  return p.blob ? await uploadReportPhoto(p.blob) : p.url;
}
export async function phRead(file?: File): Promise<Ph> {
  if (!file) return null;
  try { const blob = await shrink(file); return { blob, url: URL.createObjectURL(blob) }; }
  catch { toast('Kjo foto nuk u lexua.'); return null; }
}

export function PhotoPick({ value, onChange, label = 'Foto', hint = 'Bëj foto ose zgjidh nga galeria' }: { value: Ph; onChange: (p: Ph) => void; label?: string; hint?: string }) {
  return (
    <div className="f"><label>{label}</label>
      {value ? <div className="ophp" style={{ backgroundImage: `url("${value.url}")` }}><button className="btn b-soft" type="button" onClick={() => onChange(null)}><Icon n="x" />Hiq foton</button></div>
        : <label className="drop"><input className="sr" type="file" accept="image/*" onChange={async e => { const p = await phRead(e.target.files?.[0]); e.target.value = ''; if (p) onChange(p); }} /><Icon n="photo" /><b>Shto foto</b><span>{hint}</span></label>}
    </div>
  );
}
