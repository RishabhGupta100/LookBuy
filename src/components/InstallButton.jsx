import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useToast } from './ui.jsx';

// Captured once at module level so navigating between pages never loses the browser's install prompt.
let deferredPrompt = null;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notify();
  });
}

const isInstalled = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true);

const isIos = () =>
  typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

/** Button that installs the React PWA onto the user's phone or desktop. Hidden once installed. */
export default function InstallButton({ className = 'install-btn', label = 'Install', iconSize = 17 }) {
  const toast = useToast();
  const [installed, setInstalled] = useState(isInstalled);
  const [ready, setReady] = useState(Boolean(deferredPrompt));

  useEffect(() => {
    const sync = () => {
      setInstalled(isInstalled());
      setReady(Boolean(deferredPrompt));
    };
    listeners.add(sync);
    const mq = window.matchMedia('(display-mode: standalone)');
    mq.addEventListener?.('change', sync);
    return () => {
      listeners.delete(sync);
      mq.removeEventListener?.('change', sync);
    };
  }, []);

  if (installed) return null;

  const install = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') deferredPrompt = null;
      notify();
      return;
    }
    if (isIos()) toast('Tap Share, then "Add to Home Screen"');
    else toast('Open browser menu and tap "Install app"');
  };

  return (
    <button
      type="button"
      className={`btn ${className}`}
      onClick={install}
      aria-label="Install PingPharma app"
      title={ready ? 'Install PingPharma app' : 'Download app'}
    >
      <Download size={iconSize} strokeWidth={2.2} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
