import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

declare global {
  interface Window {
    __kgPopStateActive?: boolean;
  }
}

function isBenignThirdPartyNoise(msg: string, filename?: string): boolean {
  const lower = (msg || '').toLowerCase();
  const src = (filename || '').toLowerCase();
  if (lower.includes('resizeobserver loop')) return true;
  if (lower.includes('aborterror') || lower.includes('the user aborted a request')) return true;
  if (lower.includes('script error.') && !window.__kgPopStateActive) return true;
  if (
    src &&
    !src.includes(window.location.host) &&
    (src.includes('quge5') || src.includes('monetag') || src.includes('adsterra'))
  ) {
    return true;
  }
  return false;
}

function shouldAutoRecoverFromGlobalError(msg: string, filename?: string): boolean {
  if (isBenignThirdPartyNoise(msg, filename)) return false;
  if (window.__kgPopStateActive) return true;
  const rootEl = typeof document !== 'undefined' ? document.getElementById('root') : null;
  if (!rootEl || rootEl.childElementCount === 0) return true;
  if (filename && filename.includes(window.location.host)) return true;
  const lower = (msg || '').toLowerCase();
  return (
    lower.includes('cannot read') ||
    lower.includes('is not defined') ||
    lower.includes('is not a function') ||
    lower.includes('chunk') ||
    lower.includes('history') ||
    lower.includes('audiocontext')
  );
}

function triggerGlobalFeedRecovery() {
  try {
    document.querySelectorAll('audio').forEach((el) => {
      try {
        el.pause();
      } catch {
        // Ignore audio pause errors
      }
    });
  } catch {
    // Ignore DOM audio lookup errors
  }

  try {
    window.dispatchEvent(new CustomEvent('kwentonggabi:stop-audio'));
    window.history.replaceState(
      { kwentongGabiFeed: true, kwentongGabiBase: true, kgNav: true, kind: 'base', tab: 'feed' },
      '',
      '/'
    );
    window.history.pushState(
      { kwentongGabiFeed: true, kwentongGabiGuard: true, kgNav: true, kind: 'feed_guard', tab: 'feed' },
      '',
      '/'
    );
    window.dispatchEvent(new CustomEvent('kwentonggabi:recover-feed'));
  } catch {
    // Ignore history/event errors in restricted browsers
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    const msg = event?.message || String(event?.error || '');
    if (!shouldAutoRecoverFromGlobalError(msg, event?.filename)) return;
    console.warn('KwentongGabi global error recovered:', msg);
    if (event?.cancelable) {
      event.preventDefault();
    }
    triggerGlobalFeedRecovery();
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    const msg = reason instanceof Error ? reason.message : String(reason || '');
    if (!shouldAutoRecoverFromGlobalError(msg)) return;
    console.warn('KwentongGabi unhandled rejection recovered:', msg);
    if (event?.cancelable) {
      event.preventDefault();
    }
    triggerGlobalFeedRecovery();
  });

  if ('serviceWorker' in navigator) {
    try {
      registerSW({
        immediate: true,
        onRegisterError(error) {
          console.warn('PWA service worker registration skipped:', error);
        },
      });
    } catch (err) {
      console.warn('PWA registration error:', err);
    }
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary autoRecover onRecoverToFeed={triggerGlobalFeedRecovery}>
    <App />
  </ErrorBoundary>
);
