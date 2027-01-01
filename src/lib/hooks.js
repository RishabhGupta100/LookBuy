import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · PingPharma` : 'PingPharma: Medicine Finder & Expiry Reminders';
  }, [title]);
}

/** Header gains a smooth scrolled state (border + subtle shadow) without fluctuating. */
export function useCompactHeader() {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      // Hysteresis prevents rapid toggling around the threshold.
      setCompact((current) => (current ? y > 8 : y > 24));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return compact;
}

/** Filter reflow: cards glide to their new place when the list changes. Children need data-flip="id". */
export function useReflow(signature) {
  const ref = useRef(null);
  const positions = useRef(new Map());
  useLayoutEffect(() => {
    const container = ref.current;
    if (!container) {
      positions.current = new Map();
      return;
    }
    const origin = container.getBoundingClientRect();
    const items = [...container.querySelectorAll('[data-flip]')];
    const previous = positions.current;
    const current = new Map(
      items.map((el) => {
        const box = el.getBoundingClientRect();
        return [el.dataset.flip, { x: box.left - origin.left, y: box.top - origin.top }];
      }),
    );
    positions.current = current;
    if (!previous.size || reducedMotion()) return;
    items.slice(0, 60).forEach((el) => {
      const from = previous.get(el.dataset.flip);
      const to = current.get(el.dataset.flip);
      const options = { duration: 320, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' };
      if (!from) el.animate([{ opacity: 0, transform: 'scale(0.97)' }, { opacity: 1, transform: 'none' }], options);
      else if (from.x !== to.x || from.y !== to.y) {
        el.animate([{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: 'none' }], options);
      }
    });
  }, [signature]);
  return ref;
}

/** Spotlight border: tells the card under the cursor where the cursor is. */
export function trackSpotlight(event) {
  const card = event.target.closest('.spotlight');
  if (!card) return;
  const box = card.getBoundingClientRect();
  card.style.setProperty('--x', `${event.clientX - box.left}px`);
  card.style.setProperty('--y', `${event.clientY - box.top}px`);
}

/** Staggered scroll reveal for direct .reveal-item descendants. */
export function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('seen');
        observer.unobserve(entry.target);
      }),
      { threshold: 0.15 },
    );
    ref.current?.querySelectorAll('.reveal-item').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  return ref;
}

/** Loads data, and exposes loading, error and retry in one place. */
export function useLoad(load, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const run = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const callback = useCallback(load, deps);
  const reload = useCallback(async () => {
    const id = ++run.current;
    setState((state) => ({ ...state, error: null, loading: true }));
    try {
      const data = await callback();
      if (id === run.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (id === run.current) setState((state) => ({ ...state, error, loading: false }));
    }
  }, [callback]);
  useEffect(() => {
    reload();
    return () => { run.current += 1; };
  }, [reload]);
  const setData = useCallback((change) => setState((state) => ({ ...state, data: typeof change === 'function' ? change(state.data) : change })), []);
  return { ...state, reload, setData };
}
