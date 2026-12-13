import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { initNative, hideNativeSplash } from './lib/native.ts';
import './index.css';

void initNative();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Fade the native splash once the first frame has actually painted.
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    void hideNativeSplash();
  });
});
