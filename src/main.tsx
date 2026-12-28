import { createRoot } from 'react-dom/client';
import '@fontsource-variable/playfair-display';
import '@fontsource-variable/manrope';
import './styles/globals.css';
import { App } from './App';
createRoot(document.getElementById('root')!).render(<App />);

declare const __ONE__: boolean;
// сайт відкривається й без інтернету, якщо його вже раз відкривали
if (!__ONE__ && import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => undefined); });
