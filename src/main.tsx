// Safe localStorage sandboxing/polyfill for iframes and third-party-cookie-blocked browsers
try {
  const testKey = '__storage_test__';
  window.localStorage.setItem(testKey, testKey);
  window.localStorage.removeItem(testKey);
} catch (e) {
  console.warn("localStorage is blocked or disabled in this environment. Using secure in-memory backup to prevent crash.", e);
  const memoryStore: Record<string, string> = {};
  const mockStorage: Storage = {
    get length() {
      return Object.keys(memoryStore).length;
    },
    clear: () => {
      for (const k in memoryStore) {
        delete memoryStore[k];
      }
    },
    getItem: (key: string) => {
      return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null;
    },
    key: (index: number) => {
      return Object.keys(memoryStore)[index] || null;
    },
    removeItem: (key: string) => {
      delete memoryStore[key];
    },
    setItem: (key: string, value: string) => {
      memoryStore[key] = String(value);
    }
  };
  try {
    Object.defineProperty(window, 'localStorage', {
      value: mockStorage,
      writable: true,
      configurable: true,
      enumerable: true
    });
  } catch (err) {
    console.error("Could not override localStorage:", err);
  }
}

import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Capture beforeinstallprompt early so components never miss it
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    (window as any).__deferredPWAInstallPrompt = e;
    window.dispatchEvent(new CustomEvent('midad:pwa-install-available'));
  });

  window.addEventListener('appinstalled', () => {
    (window as any).__deferredPWAInstallPrompt = null;
  });

  if ('serviceWorker' in navigator) {
    const isDev = Boolean(import.meta.env.DEV);
    const hadController = Boolean(navigator.serviceWorker.controller);
    let swReloading = false;

    if (!isDev && hadController) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (swReloading) return;
        // Prevent any reload loop across rapid SW activations
        try {
          const lastReload = Number(window.sessionStorage.getItem('midad_sw_reload_at') || '0');
          if (Date.now() - lastReload < 15_000) return;
          window.sessionStorage.setItem('midad_sw_reload_at', String(Date.now()));
        } catch {
          // ignore storage restrictions
        }
        swReloading = true;
        window.location.reload();
      });
    }

    if (!isDev) {
      let lastSwUpdateAt = 0;
      window.addEventListener('load', () => {
        window.setTimeout(() => {
          navigator.serviceWorker
            .register('/sw.js', { scope: '/', updateViaCache: 'none' })
            .then((reg) => {
              document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible' && Date.now() - lastSwUpdateAt >= 30 * 60 * 1000) {
                  lastSwUpdateAt = Date.now();
                  reg.update().catch(() => {});
                }
              });
            })
            .catch(() => {
              // Ignore registration errors in restricted contexts
            });
        }, 4500);
      });
    }
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
