import { ChevronDown, CircleAlert, CircleCheck, Eye, EyeOff, Search, X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router';

export const Logo = ({ to = '/', suffix }) => (
  <Link to={to} className="logo">
    <img src="/icon-192.png" alt="" />
    <span className="logo-word">Ping<span className="logo-accent">Pharma</span></span>
    {suffix && <small>{suffix}</small>}
  </Link>
);

export const userInitials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || '').join('') || 'U';

export const ProfileLink = ({ user }) => (
  <NavLink to="/profile" className="profile-avatar" aria-label={`Profile (${user.name})`} title={user.name}>
    {userInitials(user.name)}
  </NavLink>
);

/** Public medicine search, in every header. Only the icon is shown where there is no room for the words. */
export const FindLink = () => (
  <NavLink to="/find" className="btn find-link" aria-label="Find medicine" title="Find medicine">
    <Search size={18} strokeWidth={2.2} aria-hidden="true" /> <span>Find medicine</span>
  </NavLink>
);

export function Button({ variant = 'primary', busy, block, className = '', children, ...props }) {
  return (
    <button type="button" className={`btn btn-${variant} ${block ? 'block' : ''} ${className}`} disabled={busy || props.disabled} aria-busy={busy || undefined} {...props}>
      {busy && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Field({ label, error, help, as: Tag = 'input', className = '', children, onChange, value, type, ...props }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isPassword = type === 'password';
  return (
    <div className={className}>
      <div className={`field ${error ? 'invalid' : ''}`}>
        <Tag
          id={id}
          placeholder={Tag === 'select' ? undefined : ' '}
          type={Tag === 'input' ? (isPassword && shown ? 'text' : type) : undefined}
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || help ? `${id}-note` : undefined}
          {...props}
        >
          {children}
        </Tag>
        <label htmlFor={id}>{label}</label>
        {Tag === 'select' && <ChevronDown className="chevron" size={18} aria-hidden="true" />}
        {isPassword && (
          <button type="button" className="icon-btn reveal" onClick={() => setShown(!shown)} aria-label={shown ? 'Hide password' : 'Show password'}>
            {shown ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
      {(error || help) && <p id={`${id}-note`} className={error ? 'error-text' : 'help'}>{error || help}</p>}
    </div>
  );
}

/** Day, month, year. Most packs print only month and year, so the day is optional. */
export function DateField({ label, value, onChange, error, inputRef }) {
  const split = (text) => {
    const [y = '', m = '', d = ''] = (text || '').split('-');
    return { d, m, y };
  };
  const [parts, setParts] = useState(() => split(value));
  const lastSent = useRef(value || '');
  const refs = { d: useRef(null), m: useRef(null), y: useRef(null) };
  const id = useId();

  useEffect(() => {
    if ((value || '') !== lastSent.current) {
      lastSent.current = value || '';
      setParts(split(value));
    }
  }, [value]);

  const change = (key, raw) => {
    const text = raw.replace(/\D/g, '').slice(0, key === 'y' ? 4 : 2);
    const next = { ...parts, [key]: text };
    setParts(next);
    const empty = !next.d && !next.m && !next.y;
    const joined = empty ? '' : [next.y, next.m.padStart(2, '0'), next.d && next.d.padStart(2, '0')].filter(Boolean).join('-');
    lastSent.current = joined;
    onChange(joined);
    if (text.length === 2 && key === 'd') refs.m.current.focus();
    if (text.length === 2 && key === 'm') refs.y.current.focus();
  };
  const back = (key) => (event) => {
    if (event.key !== 'Backspace' || parts[key]) return;
    event.preventDefault();
    refs[key === 'y' ? 'm' : 'd'].current.focus();
  };
  // "27" becomes 2027.
  const finishYear = () => /^\d{2}$/.test(parts.y) && change('y', `20${parts.y}`);
  const shared = { inputMode: 'numeric', autoComplete: 'off', 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? id : undefined };
  return (
    <fieldset className={`date-field ${error ? 'invalid' : ''}`}>
      <legend>{label}</legend>
      <div className="date-parts">
        <input {...shared} ref={refs.d} aria-label={`${label}: day, optional`} placeholder="DD" value={parts.d} onChange={(e) => change('d', e.target.value)} />
        <span aria-hidden="true">/</span>
        <input {...shared} ref={(el) => { refs.m.current = el; if (inputRef) inputRef.current = el; }} aria-label={`${label}: month`} placeholder="MM" value={parts.m} onChange={(e) => change('m', e.target.value)} onKeyDown={back('m')} />
        <span aria-hidden="true">/</span>
        <input {...shared} ref={refs.y} aria-label={`${label}: year`} placeholder="YYYY" value={parts.y} onChange={(e) => change('y', e.target.value)} onKeyDown={back('y')} onBlur={finishYear} />
      </div>
      {error && <p id={id} className="error-text">{error}</p>}
    </fieldset>
  );
}

export const Switch = ({ label, help, checked, onChange, disabled }) => (
  <label className="switch">
    <span>
      <span style={{ fontWeight: 600 }}>{label}</span>
      {help && <span className="muted small" style={{ display: 'block' }}>{help}</span>}
    </span>
    <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
  </label>
);

/** Six boxes that move on by themselves, accept a pasted code, and step back on Backspace. */
export function CodeInput({ value, onChange, error, autoFocus = true }) {
  const refs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i]?.trim() ?? '');
  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);
  const write = (index, text) => {
    const typed = text.replace(/\D/g, '');
    if (!typed && text) return;
    const next = [...digits];
    if (typed.length <= 1) next[index] = typed;
    else [...typed].slice(0, 6 - index).forEach((digit, i) => { next[index + i] = digit; });
    onChange(next.map((digit) => digit || ' ').join('').trimEnd());
    if (typed) refs.current[Math.min(index + typed.length, 5)]?.focus();
  };
  return (
    <div>
      <div className="code-input" role="group" aria-label="6-digit code">
        {digits.map((digit, i) => (
          <input
            key={i}
            ref={(el) => { refs.current[i] = el; }}
            value={digit}
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            aria-label={`Digit ${i + 1}`}
            aria-invalid={error ? true : undefined}
            onFocus={(event) => event.target.select()}
            onChange={(event) => write(i, event.target.value.length === 2 && digit ? event.target.value.replace(digit, '') || digit : event.target.value)}
            onPaste={(event) => { event.preventDefault(); write(i, event.clipboardData.getData('text')); }}
            onKeyDown={(event) => {
              if (event.key === 'Backspace' && !digit && i > 0) { event.preventDefault(); write(i - 1, ''); refs.current[i - 1].focus(); }
              if (event.key === 'ArrowLeft') refs.current[i - 1]?.focus();
              if (event.key === 'ArrowRight') refs.current[i + 1]?.focus();
            }}
          />
        ))}
      </div>
      {error && <p className="error-text" role="alert">{error}</p>}
    </div>
  );
}

/** Underline sweep: one line that slides between tabs. Mark the current child with class "active". */
export function Tabs({ children, active, label, as: Tag = 'nav', className = '' }) {
  const ref = useRef(null);
  const [line, setLine] = useState(null);
  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current?.querySelector('.active');
      setLine(el ? { x: el.offsetLeft + 12, w: el.offsetWidth - 24 } : null);
      // On phones the row scrolls sideways, so bring the current tab into view.
      if (el) ref.current.scrollLeft = el.offsetLeft - (ref.current.clientWidth - el.offsetWidth) / 2;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current);
    [...ref.current.children].forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [active]);
  return (
    <Tag ref={ref} className={`tabs ${className}`} aria-label={label} role={Tag === 'div' ? 'group' : undefined}>
      {children}
      {line && <span className="underline" aria-hidden="true" style={{ transform: `translateX(${line.x}px) scaleX(${line.w / 100})` }} />}
    </Tag>
  );
}

export function Sheet({ title, onClose, children }) {
  const ref = useRef(null);
  const id = useId();
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = ''; };
  }, []);
  const close = () => {
    if (closing) return;
    setClosing(true);
    setTimeout(onClose, 150);
  };
  return (
    <dialog
      ref={ref}
      className={`sheet ${closing ? 'closing' : ''}`}
      aria-labelledby={id}
      onCancel={(event) => { if (event.target === ref.current) { event.preventDefault(); close(); } }}
      onMouseDown={(event) => event.target === ref.current && close()}
    >
      <div onMouseDown={(event) => event.stopPropagation()}>
        <div className="sheet-head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="sheet-body">{typeof children === 'function' ? children(close) : children}</div>
      </div>
    </dialog>
  );
}

export function Accordion({ title, children, startOpen = false }) {
  const [open, setOpen] = useState(startOpen);
  const id = useId();
  return (
    <div className={`accordion ${open ? 'open' : ''}`}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {title} <ChevronDown size={20} aria-hidden="true" />
      </button>
      <div className="accordion-body" id={id}><div><div>{children}</div></div></div>
    </div>
  );
}

export const Notice = ({ tone = '', icon: Icon = CircleAlert, children, ...props }) => (
  <div className={`notice ${tone}`} {...props}>
    <Icon size={20} aria-hidden="true" />
    <div>{children}</div>
  </div>
);

export const LoadError = ({ error, onRetry }) => (
  <div className="empty panel" role="alert">
    <h2>This did not load</h2>
    <p>{error.message}</p>
    <Button variant="plain" onClick={onRetry}>Try again</Button>
  </div>
);

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const ref = useRef(null);
  const show = useCallback((message, tone = '') => {
    const id = Math.random();
    setToasts((list) => [...list.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts((list) => list.filter((toast) => toast.id !== id)), tone === 'bad' ? 6000 : 3500);
  }, []);
  // As a popover, toasts stay above an open sheet.
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    if (toasts.length) el.showPopover();
  }, [toasts]);
  return (
    <ToastContext value={useMemo(() => show, [show])}>
      {children}
      <div ref={ref} className="toasts" popover="manual" role="status">
        {toasts.map(({ id, message, tone }) => (
          <div key={id} className={`toast ${tone}`}>
            {tone === 'bad' ? <CircleAlert size={18} aria-hidden="true" /> : <CircleCheck size={18} aria-hidden="true" />} {message}
          </div>
        ))}
      </div>
    </ToastContext>
  );
}
