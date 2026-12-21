import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { startI18n } from './lib/i18n';
import { startAnalytics } from './lib/analytics';

startI18n();
startAnalytics();

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

/* aplikacioni në telefon: punon pa internet të mirë dhe merr njoftime */
if ('serviceWorker' in navigator && import.meta.env.PROD && window.self === window.top) {
  addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}
