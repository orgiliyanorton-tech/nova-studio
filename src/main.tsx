import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './studio.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

const ensureMeta = (attr: 'property' | 'name', key: string, content: string) => {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
};

ensureMeta('property', 'og:url', window.location.href);
ensureMeta('property', 'og:image', new URL('./favicon.svg', window.location.href).href);

if (location.protocol !== 'file:' && 'serviceWorker' in navigator && location.port !== '5173') {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .catch(() => console.warn('Offline cache unavailable in this browser.'));
  });
}
