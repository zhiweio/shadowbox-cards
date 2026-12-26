import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
const params = new URLSearchParams(location.search);
const prints = params.get('view') === 'prints';
const App = prints
  ? lazy(() => import('./components/PrintAlbum'))
  : lazy(() => import('./App'));

// Unlock iOS Safari :active touch feedback
if (typeof document !== 'undefined') {
  document.addEventListener('touchstart', () => {}, { passive: true });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense><App /></Suspense>
  </StrictMode>,
);
