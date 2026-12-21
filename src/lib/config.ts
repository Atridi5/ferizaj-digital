/** Konfigurimi i Ferizaj Digital.
 *  - supabaseUrl/supabaseKey: databaza (çelësi "anon" është publik me qëllim, të dhënat i mbron RLS).
 *  - googleKey: çelësi i Google Maps JavaScript API (i kufizuar te domenet e faqes). Me të, pini vendoset brenda Street View.
 *  - mapStyle/satTiles: harta 3D (OpenFreeMap) dhe imazhet satelitore (Esri).
 */
export const CONFIG = {
  supabaseUrl: 'https://tygnmwvqwvzrfveetbvd.supabase.co',
  supabaseKey:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR5Z25td3Zxd3Z6cmZ2ZWV0YnZkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc3NzUxMzQsImV4cCI6MjExMzM1MTEzNH0.cbYdJ_B3-TOVPson2AQ85Yam0vlbiSFgFt6ewe5d788',
  googleKey: (import.meta.env.VITE_GOOGLE_MAPS_KEY as string | undefined) || 'AIzaSyCq-deCOiGZrytRqbSg0HkjGWLztnBzOoc',
  googleClientId: '665321333401-dtl4j31gb7sf9uf3grr7cf5mrr328ajt.apps.googleusercontent.com',
  mapStyle: 'https://tiles.openfreemap.org/styles/liberty',
  center: [21.15329, 42.36830] as [number, number], // Sheshi Adem Jashari
  bounds: [[20.85, 42.15], [21.45, 42.58]] as [[number, number], [number, number]],
  satTiles: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  satAttr: 'Imazhet satelitore: Esri, Maxar, Earthstar Geographics',
  video: 'OLt-4Un_fDY',
  videoStart: 125,
};
