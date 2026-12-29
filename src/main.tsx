import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';

// GitHub Pages 404.html 이 넘겨준 ?redirect=/booking... 경로를 복원한다.
const base = (import.meta.env.BASE_URL ?? '/').replace(/\/$/, '');
const params = new URLSearchParams(window.location.search);
const redirect = params.get('redirect');
if (redirect && redirect.startsWith('/') && !redirect.startsWith('//')) {
  window.history.replaceState(null, '', `${base}${redirect}`);
}

const basename = base || '/';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
