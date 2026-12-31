import { api } from './api.js';

/** Fetches the photo reader (about 10 MB) soon after the site opens, so the first photo does not have to wait for it. */
export function preloadReader() {
  const { saveData, effectiveType } = navigator.connection ?? {};
  // Admins and people only looking for a medicine read no photos. On a data saver or a very slow connection it waits until the Add medicine page.
  if (/^\/(admin|find)/.test(location.pathname) || saveData || /2g/.test(effectiveType)) return;
  const begin = async () => {
    const { onDevice } = await api('/reader');
    if (onDevice) await (await import('../agent/download.js')).download();
  };
  // The page itself comes first.
  const later = () => setTimeout(() => begin().catch(() => {}), 1500);
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
}
