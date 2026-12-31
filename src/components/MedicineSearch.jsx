import { Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { api } from '../lib/api.js';

/** A search box that offers medicine names while typing. onPick runs when a name is chosen from the list. */
export default function MedicineSearch({ value, onChange, onPick, error, autoFocus }) {
  const id = useId();
  const input = useRef(null);
  const [names, setNames] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Only typing opens the list, not a value set from elsewhere.
  const typed = useRef(false);

  useEffect(() => {
    if (!typed.current || value.trim().length < 2) {
      setNames([]);
      return undefined;
    }
    const abort = new AbortController();
    const timer = setTimeout(() => {
      api(`/discover/suggest?q=${encodeURIComponent(value.trim())}`, { signal: abort.signal }).then(
        ({ suggestions }) => { setNames(suggestions); setActive(-1); },
        // Suggestions are a help, not a need: the search itself reports problems.
        () => {},
      );
    }, 160);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [value]);

  const shown = open && names.length > 0;
  const pick = (name) => {
    typed.current = false;
    setOpen(false);
    setNames([]);
    onChange(name);
    onPick(name);
  };
  const onKeyDown = (event) => {
    if (event.key === 'Escape' && shown) { event.preventDefault(); setOpen(false); }
    if (event.key === 'Enter') {
      if (shown && active >= 0) { event.preventDefault(); pick(names[active].name); }
      setOpen(false);
      typed.current = false;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(event.key) || !names.length) return;
    event.preventDefault();
    setOpen(true);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    setActive((active + step + names.length + (active < 0 && step < 0 ? 1 : 0)) % names.length);
  };

  return (
    <div className="find-field" onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
      <label htmlFor={id}>Medicine</label>
      <div className={`find-input ${error ? 'invalid' : ''}`}>
        <Search size={20} aria-hidden="true" />
        <input
          ref={input}
          id={id}
          value={value}
          autoFocus={autoFocus}
          placeholder="Dolo 650, Pan 40, insulin"
          maxLength={80}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          role="combobox"
          aria-expanded={shown}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={shown && active >= 0 ? `${id}-${active}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => { typed.current = true; setOpen(true); onChange(event.target.value); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {value && <button type="button" className="icon-btn" aria-label="Clear medicine" onClick={() => { onChange(''); input.current.focus(); }}><X size={18} /></button>}
      </div>
      <ul id={`${id}-list`} className="find-list" role="listbox" aria-label="Medicine names" hidden={!shown}>
        {names.map(({ name, composition }, index) => (
          <li
            key={`${name}|${composition}`}
            id={`${id}-${index}`}
            role="option"
            aria-selected={index === active}
            onPointerDown={(event) => event.preventDefault()}
            onPointerMove={() => setActive(index)}
            onClick={() => pick(name)}
          >
            <span>{name}</span>
            {composition && <small>{composition}</small>}
          </li>
        ))}
      </ul>
      {error && <p id={`${id}-error`} className="error-text" role="alert">{error}</p>}
    </div>
  );
}
