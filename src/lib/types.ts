export type Status = 'E pranuar' | 'Në proces' | 'E zgjidhur';
export interface Report {
  id: string; dbid: number; c: string; t: string; d: string; l: string; s: Status;
  lat: number | null; lng: number | null; ts: number; photos: string[];
  hist: { s: Status; ts: number }[]; v: 'pending' | 'ok' | 'rej'; name?: string; tel?: string; hood: string; by: string | null;
}
export interface AnnRow { id: number; category: string; title: string; body?: string | null; starts: string; ends?: string | null; hours?: string | null; status?: string; author_name?: string | null; created_by?: string | null; photo?: string | null; }
export interface EvRow { id: number; category: string; title: string; body?: string | null; place?: string | null; date: string; hours?: string | null; status?: string; author_name?: string | null; created_by?: string | null; photo?: string | null; }
export interface Ann { id: number; c: string; d: number; e: number; t: string; b: string; h: string; by?: string | null; ph?: string | null; }
export interface Ev { id: number; c: string; d: number; t: string; p: string; h: string; b: string; by?: string | null; ph?: string | null; }
export interface Profile { id: string; username: string; full_name: string; bio: string; neighborhood: string; avatar_url: string | null; created_at: string; }
export interface Biz { n: string; c: string; a: string; h: string; p?: number; d: string; lat?: number; lng?: number; }
