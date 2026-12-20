# Ferizaj Digital

Portali qytetar i Ferizajt: njoftime, ngjarje, biznese, shërbime, raportimi i problemeve me pin në hartë 3D dhe Street View, profile, shokë, mesazhe private, komente dhe asistent AI.

## Teknologjia
- **React 18 + TypeScript**, ndërtuar me **Vite**
- **Supabase**: databaza (PostgreSQL me RLS), llogaritë (email dhe Google), fotot, mesazhet në kohë reale, funksioni `asistenti`
- **MapLibre GL** me OpenFreeMap (3D) dhe Esri (satelit); **Google Street View**
- **Gemini** për asistentin (`supabase/functions/asistenti`)
- Publikimi: **Netlify**, ndërtohet vetë nga ky repo (`netlify.toml`)

## Puno në kompjuter
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # krijon dist/
npm run typecheck
```

## Konfigurimi
- `src/lib/config.ts`: adresa e Supabase, çelësi publik (anon) dhe çelësi i Google Maps (i kufizuar te domenet e faqes).
- Supabase → Edge Functions → Secrets: `GEMINI_API_KEY` (opsionalisht `GEMINI_MODEL`, parazgjedhja `gemini-flash-latest`).

## Struktura
- `src/pages/`: Ballina, Harta 3D, Lajmëro, Raportimet, Njoftime, Ngjarje, Bizneset, Shërbime, Sponsorët, Admin, Profili, Shokët, Mesazhet
- `src/components/`: header me kërkim, dritaret, komentet, Street View, asistenti
- `src/lib/`: konfigurimi, databaza, hartat, kërkimi i rrugëve
- `public/`: politika e privatësisë dhe kushtet e përdorimit
