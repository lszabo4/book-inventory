import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { getThemeSettings } from './db/settings';
import { applyThemeColors } from './utils/theme';
import './index.css';

applyThemeColors(getThemeSettings());
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
