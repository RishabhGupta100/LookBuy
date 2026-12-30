import { BellRing, Camera, CircleAlert, Hash, LayoutGrid, LogOut, Mail, Plus, Settings as SettingsIcon, User } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, NavLink } from 'react-router';
import Blister from '../components/Blister.jsx';
import MedicineCard from '../components/MedicineCard.jsx';
import ScanDemo from '../components/ScanDemo.jsx';
import { Accordion, Logo } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { BUCKETS, bucketOf, fullDate, packDate } from '../lib/dates.js';
import '../styles/landing.css';
import { trackSpotlight, useCompactHeader, useReflow, useReveal, useTitle } from '../lib/hooks.js';

const EXAMPLES = [
  ['Cetirizine 10', -4, 3, 'strips', 'Cabinet B'],
  ['Tetanus vaccine', 5, 6, 'vials', 'Fridge, top shelf'],
  ['Lidocaine 2%', 24, 12, 'vials', 'Cabinet A'],
  ['Amoxicillin 500', 45, 18, 'strips', 'Cabinet B'],
  ['Paracetamol 650', 204, 40, 'strips', 'Cabinet B'],
  ['Insulin glargine', 262, 5, 'boxes', 'Fridge, door'],
];
const REMINDER_DAYS = [90, 60, 30, 15, 7, 3, 1];
const EXAMPLE_EXPIRY = 120;

const STEPS = [
  [Camera, 'Photograph the pack', 'A strip, box or vial, up to 3 photos. Add the back if the dates are there.'],
  [Hash, 'Add how many you have', 'The name, batch and dates are read and saved for you. Add the quantity and, if you like, where it is kept.'],
  [BellRing, 'Get reminded in time', 'In the app and by email, 7 days before expiry unless you choose otherwise.'],
];
const PLACES = [
  ['Clinics and dental practices', 'Vaccines, anaesthetics and fillers cost a lot and are easy to forget at the back of a fridge. See which vial to use first.'],
  ['Medicine shops', 'Spot stock that is 30 to 60 days from expiry, while there may still be time to return it to the supplier.'],
  ['Nursing homes and labs', 'Record the batch and the cabinet, fridge or room for every item, then search for it when you need it.'],
  ['Homes', 'Keep the family medicine box in order, including the strip someone opened last year and put back.'],
];
const PRIVACY = [
  ['Your photos stay in your account', 'Other MedShelf users cannot open them. The pack is read by our own reader or, when that is switched on, by an outside AI service.'],
  ['No patient records', 'MedShelf keeps medicines, quantities and dates. It never asks who a medicine is for.'],
  ['Delete everything, any time', 'Deleting your account removes your medicines, photos and reminders for good.'],
];
const QUESTIONS = [
  ['Do I have to type anything?', 'Usually just the quantity. You can correct any detail before saving, and add the price, supplier, location or notes if they help you.'],
  ['The pack only shows a month and year. Which day counts?', 'The last day of that month. EXP 08/2027 is treated as 31 August 2027.'],
  ['What if a photo cannot be read?', 'You can take another one, or type the details from the pack yourself. The reminders work the same way.'],
  ['Can one medicine have its own reminder?', 'Yes. Set a different number of days when you add or edit it. Everything else keeps your usual setting.'],
  ['What happens when I use some of it?', 'Open the medicine and enter how much you used. The quantity goes down, and reminders stop when it is finished.'],
  ['Can I get reminders on WhatsApp?', 'Not yet. Reminders come in the app and by email today. WhatsApp is planned for later.'],
  ['Do I need to install an app?', 'No. MedShelf runs in the browser on your phone or computer.'],
];

function useExamples() {
  return useMemo(() => {
    const now = new Date();
    const at = (months, days) => new Date(Date.UTC(now.getFullYear(), now.getMonth() + months, days));
    const iso = (days) => at(0, now.getDate() + days).toISOString().slice(0, 10);
    const expires = at(9, 0); // last day of the month, eight months ahead
    return {
      iso,
      scan: {
        made: at(-16, 1).toISOString().slice(0, 10),
        expires: expires.toISOString().slice(0, 10),
        daysLeft: Math.round((expires - at(0, now.getDate())) / 86_400_000),
      },
      shelf: EXAMPLES.map(([name, daysLeft, quantity, unit, location]) => ({ id: name, name, daysLeft, quantity, unit, location, batchNo: '', status: 'active', expiryDate: iso(daysLeft), expiryPrecision: 'day' })),
    };
  }, []);
}

function ShelfDemo({ medicines, today }) {
  const [filter, setFilter] = useState(null);
  const shown = medicines.filter(({ daysLeft, expiryDate }) => !filter || bucketOf(daysLeft) === filter || (daysLeft >= 0 && expiryDate.startsWith(filter)));
  const cards = useReflow(filter);
  return (
    <section className="shelf-demo" aria-labelledby="shelf">
      <div className="section-head">
        <h2 id="shelf">See what needs using first</h2>
        <p className="muted">Each pocket is a month, and the number is how many medicines expire in it. This is an example shelf, so press a pocket or a group to try it.</p>
      </div>
      <Blister today={today} medicines={medicines} selected={filter} onSelect={setFilter} />
      <div className="chips" role="group" aria-label="Filter the example shelf">
        <button type="button" className="chip" aria-pressed={!filter} onClick={() => setFilter(null)}>All</button>
        {BUCKETS.map(({ id, label }) => (
          <button key={id} type="button" className={`chip ${id}`} aria-pressed={filter === id} onClick={() => setFilter(filter === id ? null : id)}>
            <span className="dot" aria-hidden="true" /> {label}
          </button>
        ))}
      </div>
      <div className="demo-cards" ref={cards} onPointerMove={trackSpotlight}>
        {shown.map((medicine) => <MedicineCard key={medicine.id} medicine={medicine} />)}
      </div>
    </section>
  );
}

function ReminderDemo({ iso }) {
  const [days, setDays] = useState([60, 30, 7]);
  const toggle = (day) => setDays(days.includes(day) ? days.filter((value) => value !== day) : [...days, day].sort((a, b) => b - a));
  const list = useReflow(days.join());
  return (
    <section className="split reminder-demo" aria-labelledby="reminders">
      <div className="split-text">
        <h2 id="reminders">Choose when you hear about it</h2>
        <p className="muted">Every account starts with one reminder, 7 days before expiry. Add earlier ones if you need time to use the stock or send it back.</p>
        <fieldset className="chips">
          <legend>Try it: days before expiry</legend>
          {REMINDER_DAYS.map((day) => {
            const on = days.includes(day);
            return <button key={day} type="button" className="chip num" aria-pressed={on} disabled={on ? days.length === 1 : days.length >= 6} onClick={() => toggle(day)}>{day}</button>;
          })}
        </fieldset>
      </div>
      <div className="panel plan">
        <h3>Tetanus vaccine</h3>
        <ol ref={list} aria-live="polite">
          {days.map((day) => (
            <li key={day} data-flip={day}>
              <Mail size={18} aria-hidden="true" />
              <strong className="num">{fullDate(iso(EXAMPLE_EXPIRY - day))}</strong>
              <span className="muted num">{day} {day === 1 ? 'day' : 'days'} before</span>
            </li>
          ))}
          <li className="plan-end" data-flip="end">
            <span className="dot expired" aria-hidden="true" />
            <strong className="num">{fullDate(iso(EXAMPLE_EXPIRY))}</strong>
            <span>Expires</span>
          </li>
        </ol>
      </div>
    </section>
  );
}

function UnclearDate({ expires }) {
  const printed = `EXP ${expires.slice(5, 7)}/${expires.slice(2, 4)}`;
  return (
    <section className="split flip" aria-labelledby="unclear">
      <div className="split-text">
        <h2 id="unclear">When a date is hard to read, it asks you</h2>
        <p className="muted">Some strips have the date pressed into shiny foil with no ink. Glare and curves make it worse.</p>
        <p className="muted">MedShelf does not quietly guess. It shows a close-up of the date beside what it read, and will not save until you confirm it.</p>
      </div>
      <figure className="panel unclear">
        <svg viewBox="0 0 420 150" role="img" aria-label={`Close-up of foil with ${printed} pressed into it without ink`}>
          <rect width="420" height="150" fill="#c8dbd3" />
          <path d="M-20 0h120L10 150h-120zM250 0h60l-90 150h-60z" fill="#d8e7e1" />
          <g fontSize="52" fontWeight="700" letterSpacing="3" textAnchor="middle">
            <text x="211.5" y="94.5" fill="#f1f7f5">{printed}</text>
            <text x="209" y="92" fill="#9cb5ab">{printed}</text>
            <text x="210" y="93" fill="#bdd0c8">{printed}</text>
          </g>
        </svg>
        <figcaption>
          <span>
            <span className="small muted">Expiry date</span>
            <strong className="num">{packDate(expires, 'month')}</strong>
          </span>
          <span className="tag watch"><CircleAlert size={16} aria-hidden="true" /> Waiting for you to confirm</span>
        </figcaption>
      </figure>
    </section>
  );
}

export default function Landing() {
  useTitle('');
  const { user, signOut } = useAccount();
  const compact = useCompactHeader();
  const { iso, scan, shelf } = useExamples();
  const page = useReveal();
  const start = user ? '/shelf' : '/register';
  const startLabel = user ? 'Open my shelf' : 'Start your shelf';
  return (
    <>
      <header className={`topbar ${compact ? 'compact' : ''}`}>
        <div className="topbar-inner">
          <Logo />
          {user === undefined ? (
            <nav className="landing-nav" aria-hidden="true" />
          ) : user ? (
            <nav className="landing-nav" aria-label="App navigation">
              <NavLink to="/" end className="active">Home</NavLink>
              <NavLink to="/shelf">Shelf</NavLink>
              <NavLink to="/reminders">Reminders</NavLink>
              <NavLink to="/settings">Settings</NavLink>
            </nav>
          ) : (
            <nav className="landing-nav" aria-label="On this page">
              <a href="#how">How it works</a>
              <a href="#reminders">Reminders</a>
              <a href="#who">Who it is for</a>
              <a href="#faq">Questions</a>
            </nav>
          )}
          <div className="topbar-end">
            {user === undefined ? null : user ? (
              <>
                <Link className="btn btn-primary" to="/add"><Plus size={18} /> Add medicine</Link>
                <button type="button" className="icon-btn" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={19} /></button>
              </>
            ) : (
              <Link className="btn login-pill" to="/login"><User size={18} strokeWidth={2.2} aria-hidden="true" /> Login</Link>
            )}
          </div>
        </div>
      </header>
      <main ref={page}>
        <section className="hero">
          <div className="landing-wrap hero-grid">
            <div className="hero-text">
              <h1>Know what expires before it does</h1>
              <p>Photograph a medicine pack. MedShelf reads the name and dates, keeps your shelf in order, and reminds you in time to use or return it.</p>
              <div className="hero-actions">
                <Link className="btn btn-light btn-large" to={start}><Camera size={20} /> {startLabel}</Link>
                <a className="btn btn-ghost btn-large" href="#how">See how it works</a>
              </div>
            </div>
            <ScanDemo {...scan} />
          </div>
        </section>
        <div className="landing-wrap">
          <section className="steps" aria-labelledby="how">
            <h2 id="how">From pack to reminder in three steps</h2>
            <ol>
              {STEPS.map(([Icon, title, text], i) => (
                <li key={title} className="reveal-item" style={{ '--i': i }}>
                  <Icon size={28} strokeWidth={1.8} aria-hidden="true" />
                  <h3>{title}</h3>
                  <p className="muted">{text}</p>
                </li>
              ))}
            </ol>
          </section>
          <ShelfDemo medicines={shelf} today={iso(0)} />
          <UnclearDate expires={scan.expires} />
          <ReminderDemo iso={iso} />
        </div>
        <section className="who" aria-labelledby="who">
          <div className="landing-wrap">
            <h2 id="who">For any shelf with medicine on it</h2>
            <dl>
              {PLACES.map(([place, text], i) => (
                <div key={place} className="reveal-item" style={{ '--i': i }}>
                  <dt>{place}</dt>
                  <dd className="muted">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
        <div className="landing-wrap">
          <section className="privacy" aria-labelledby="privacy">
            <h2 id="privacy">Your stock is your business</h2>
            <ul>
              {PRIVACY.map(([title, text], i) => (
                <li key={title} className="reveal-item" style={{ '--i': i }}>
                  <h3>{title}</h3>
                  <p className="muted">{text}</p>
                </li>
              ))}
            </ul>
          </section>
          <section className="faq" aria-labelledby="faq">
            <h2 id="faq">Good to know</h2>
            <div>{QUESTIONS.map(([question, answer]) => <Accordion key={question} title={question}><p className="muted">{answer}</p></Accordion>)}</div>
          </section>
        </div>
        <section className="closing">
          <div className="landing-wrap">
            <h2>Start with the medicine nearest to you</h2>
            <Link className="btn btn-light btn-large" to={start}><Camera size={20} /> {startLabel}</Link>
          </div>
        </section>
      </main>
      <footer className="footer">
        <Logo />
        <p className="small muted">MedShelf helps you track stock. It does not give medical advice. Always check the pack before use.</p>
      </footer>
      {user && (
        <nav className="bottom-nav" aria-label="Main">
          <NavLink to="/shelf" end><LayoutGrid size={21} /> Shelf</NavLink>
          <NavLink to="/add" className="add"><Plus size={20} /> Add medicine</NavLink>
          <NavLink to="/settings"><SettingsIcon size={21} /> Settings</NavLink>
        </nav>
      )}
    </>
  );
}
