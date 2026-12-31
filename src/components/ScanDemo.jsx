import { daysLeftText, packDate } from '../lib/dates.js';

const DOMES = Array.from({ length: 10 }, (_, i) => ({ x: 62 + (i % 5) * 94, y: i < 5 ? 74 : 222 }));

/** Dates for the example: made 16 months ago, expiring at the end of the month eight months ahead. */
export function exampleScan() {
  const now = new Date();
  const at = (months, day) => new Date(Date.UTC(now.getFullYear(), now.getMonth() + months, day));
  const expires = at(9, 0);
  return {
    made: at(-16, 1).toISOString().slice(0, 10),
    expires: expires.toISOString().slice(0, 10),
    daysLeft: Math.round((expires - at(0, now.getDate())) / 86_400_000),
  };
}

/** A drawn medicine strip, and what the app reads from it. Dates are passed in so the example never goes out of date. */
export default function ScanDemo({ made, expires, daysLeft }) {
  const print = (iso) => `${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
  const rows = [
    ['Medicine', 'Paracetamol 650'],
    ['Batch', 'PT4821'],
    ['Made', packDate(made, 'month')],
    ['Expires', packDate(expires, 'month')],
  ];
  return (
    <figure className="scan">
      <div className="scan-strips" aria-hidden="true">
        <svg className="strip strip-front" viewBox="0 0 500 296">
          <rect width="500" height="296" rx="22" fill="#047857" />
          {DOMES.map(({ x, y }) => (
            <g key={`${x}-${y}`}>
              <rect x={x - 32} y={y - 50} width="64" height="100" rx="32" fill="#065f46" />
              <rect x={x - 25} y={y - 43} width="50" height="86" rx="25" fill="#f6fbf9" />
              <path d={`M${x - 14} ${y}h28`} stroke="#cfe3dc" strokeWidth="3" strokeLinecap="round" />
            </g>
          ))}
        </svg>
        <svg className="strip strip-back" viewBox="0 0 500 296">
          <rect width="500" height="296" rx="22" fill="#d7e5df" />
          {DOMES.map(({ x, y }) => <rect key={`${x}-${y}`} x={x - 32} y={y - 50} width="64" height="100" rx="32" fill="#cbe0d7" stroke="#bdd4ca" strokeWidth="2" />)}
          <g fill="#0b3d2e">
            <text x="30" y="70" fontSize="37" fontWeight="750" letterSpacing="-0.8">Paracetamol</text>
            <text x="30" y="102" fontSize="22" fontWeight="550">Tablets IP 650 mg</text>
            <g fontSize="24" fontWeight="650">
              <text x="30" y="178">B.No.</text><text x="112" y="178">PT4821</text>
              <text x="30" y="214">MFG</text><text x="112" y="214">{print(made)}</text>
            </g>
          </g>
          <rect className="scan-mark" x="20" y="227" width="212" height="42" rx="8" fill="#fde047" />
          <g fill="#0b3d2e" fontSize="24" fontWeight="750">
            <text x="30" y="256">EXP</text><text x="112" y="256">{print(expires)}</text>
          </g>
          <rect className="scan-beam" x="-90" width="90" height="296" fill="#fff" opacity="0.55" />
        </svg>
      </div>
      <figcaption className="scan-card">
        <p className="small muted">Read from the photo</p>
        <dl>
          {rows.map(([label, value], i) => (
            <div key={label} style={{ '--i': i }}>
              <dt>{label}</dt>
              <dd className="num">{value}</dd>
            </div>
          ))}
        </dl>
        <span className="tag safe">{daysLeftText(daysLeft)}</span>
      </figcaption>
    </figure>
  );
}
