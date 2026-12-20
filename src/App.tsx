import { lazy, Suspense, useEffect } from 'react';
import { AppProvider, useApp, useRoute, ROUTES } from './state';
import { Header, Footer, Toast, Snow } from './components/Layout';
import { Dialogs } from './components/Dialogs';
import { Assistant } from './components/Assistant';
import { Spinner } from './components/common';
import Home from './pages/Home';
import { XMAS } from './lib/util';

const MapPage = lazy(() => import('./pages/MapPage'));
const Report = lazy(() => import('./pages/Report'));
const Admin = lazy(() => import('./pages/Admin'));
const Lists = () => import('./pages/Lists');
const Reports = lazy(() => Lists().then(m => ({ default: m.Reports })));
const Announcements = lazy(() => Lists().then(m => ({ default: m.Announcements })));
const Events = lazy(() => Lists().then(m => ({ default: m.Events })));
const Businesses = lazy(() => Lists().then(m => ({ default: m.Businesses })));
const Info = () => import('./pages/Info');
const Services = lazy(() => Info().then(m => ({ default: m.Services })));
const Sponsors = lazy(() => Info().then(m => ({ default: m.Sponsors })));
const Social = () => import('./pages/Social');
const ProfilePage = lazy(() => Social().then(m => ({ default: m.ProfilePage })));
const FriendsPage = lazy(() => Social().then(m => ({ default: m.FriendsPage })));
const MessagesPage = lazy(() => Social().then(m => ({ default: m.MessagesPage })));

function Shell() {
  const { route, param } = useRoute();
  const { clearDlgs } = useApp();
  useEffect(() => {
    document.title = route === 'ballina' ? 'Ferizaj Digital · Portali qytetar i Ferizajt' : `${ROUTES[route]} · Ferizaj Digital`;
    scrollTo(0, 0);
    clearDlgs();
  }, [route, param]); // eslint-disable-line
  useEffect(() => { document.documentElement.classList.add('live'); document.documentElement.classList.toggle('noxmas', !XMAS); }, []);
  const page = (() => {
    switch (route) {
      case 'harta': return <MapPage />;
      case 'lajmero': return <Report />;
      case 'raportimet': return <Reports />;
      case 'njoftime': return <Announcements />;
      case 'ngjarje': return <Events />;
      case 'bizneset': return <Businesses />;
      case 'sherbime': return <Services />;
      case 'sponsore': return <Sponsors />;
      case 'admin': return <Admin />;
      case 'profili': return <ProfilePage param={param} />;
      case 'shoket': return <FriendsPage />;
      case 'mesazhet': return <MessagesPage param={param} />;
      default: return <Home />;
    }
  })();
  return (
    <>
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Kalo te përmbajtja</a>
      <Header route={route} />
      <main id="main" tabIndex={-1}><Suspense fallback={<Spinner />}>{page}</Suspense></main>
      <Footer />
      <Dialogs />
      <Assistant />
      <Toast />
      <Snow />
    </>
  );
}

export default function App() {
  return <AppProvider><Shell /></AppProvider>;
}
