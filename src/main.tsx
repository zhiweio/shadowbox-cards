import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';

const params = new URLSearchParams(location.search);
const entry = params.get('view') === 'prints' ? import('./components/PrintAlbum') : import('./App');

// Unlock iOS Safari :active touch feedback
if (typeof document !== 'undefined') {
  document.addEventListener('touchstart', () => {}, { passive: true });
}

const root = createRoot(document.getElementById('root')!);
entry.then(({ default: App }) => {
  root.render(<StrictMode><App /></StrictMode>);
}).catch(error => {
  console.error(error);
  root.render(
    <main className="grid min-h-dvh place-content-center gap-4 p-6 text-center">
      <p role="alert">页面加载失败，请检查网络后重试。</p>
      <button type="button" className="px-4 py-3 underline" onClick={() => location.reload()}>
        重新加载页面
      </button>
    </main>,
  );
});
