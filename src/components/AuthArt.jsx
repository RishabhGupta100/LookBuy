import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { packDate } from '../lib/dates.js';
import { exampleScan } from './ScanDemo.jsx';
import '../styles/auth.css';

/** Plays a crisp, pleasant two-tone notification chime via Web Audio API (no external MP3 needed). */
function playNotificationChime(ctx) {
  if (!ctx || ctx.state !== 'running') return false;
  const now = ctx.currentTime;
  const notes = [
    { freq: 880, start: 0, dur: 0.38, gain: 0.14 },
    { freq: 1318.5, start: 0.11, dur: 0.55, gain: 0.11 },
  ];
  for (const { freq, start, dur, gain } of notes) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + start);
    amp.gain.setValueAtTime(0.0001, now + start);
    amp.gain.exponentialRampToValueAtTime(gain, now + start + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now + start);
    osc.stop(now + start + dur + 0.02);
  }
  return true;
}

/* Every pack is drawn standing on y = 0 with its middle at x = 0, so a shelf only has to place it. */
const Shade = ({ x, y, w, h, rx = 0 }) => <rect x={x} y={y} width={w} height={h} rx={rx} fill="#052e22" opacity="0.13" />;
const Lines = ({ x, y, widths, color = '#9bb5ab' }) => widths.map((w, i) => <rect key={i} x={x} y={y + i * 11} width={w} height="4" rx="2" fill={color} />);
const Cross = ({ x, y, s, fill }) => <path d={`M${x - s / 6} ${y - s / 2}h${s / 3}v${s / 3}h${s / 3}v${s / 3}h${-s / 3}v${s / 3}h${-s / 3}v${-s / 3}h${-s / 3}v${-s / 3}h${s / 3}z`} fill={fill} />;

const PillBottle = ({ body = '#e8963a', cap = '#fdf8ee', name = 'Vitamin D3' }) => (
  <>
    <rect x="-54" y="-122" width="108" height="122" rx="16" fill={body} />
    <rect x="-46" y="-114" width="12" height="104" rx="6" fill="#fff" opacity="0.28" />
    <rect x="-54" y="-94" width="108" height="66" fill="#fffaf0" />
    <text x="-44" y="-71" fontSize="16" fontWeight="750" fill="#143a2d">{name}</text>
    <Lines x={-44} y={-58} widths={[70, 48]} />
    <Shade x={26} y={-122} w={28} h={122} rx={14} />
    <rect x="-48" y="-156" width="96" height="38" rx="8" fill={cap} />
    <path d="M-36-149v24M-24-149v24M-12-149v24M0-149v24M12-149v24M24-149v24M36-149v24" stroke="#052e22" strokeOpacity="0.14" strokeWidth="3" strokeLinecap="round" />
  </>
);
const Syrup = () => (
  <>
    <path d="M-16-196h32v26c0 14 28 18 28 46V-14a14 14 0 0 1-14 14h-60a14 14 0 0 1-14-14v-110c0-28 28-32 28-46z" fill="#8a4522" />
    <path d="M-34-118v98" stroke="#fff" strokeOpacity="0.25" strokeWidth="8" strokeLinecap="round" />
    <rect x="-44" y="-104" width="88" height="78" fill="#fdf3dd" />
    <rect x="-44" y="-104" width="88" height="24" fill="#d9573f" />
    <text x="-35" y="-86" fontSize="15" fontWeight="750" fill="#fff">Cough</text>
    <Lines x={-35} y={-70} widths={[62, 50, 34]} color="#c9ad86" />
    <Shade x={20} y={-124} w={24} h={124} rx={12} />
    <rect x="-22" y="-222" width="44" height="34" rx="6" fill="#fdf8ee" />
    <path d="M-12-215v20M-4-215v20M4-215v20M12-215v20" stroke="#052e22" strokeOpacity="0.14" strokeWidth="3" strokeLinecap="round" />
  </>
);
const Carton = ({ w = 120, h = 170, face = '#fdf8ee', band = '#0e8f6a', name, dose, ink = '#143a2d' }) => (
  <>
    <rect x={-w / 2} y={-h} width={w} height={h} rx="4" fill={face} />
    <rect x={-w / 2} y={-h * 0.42} width={w} height={h * 0.24} fill={band} />
    <circle cx={w / 2 - 34} cy={-h * 0.3} r={h * 0.075} fill="#fff" opacity="0.9" />
    <text x={-w / 2 + 12} y={-h + 34} fontSize="18" fontWeight="750" letterSpacing="-0.4" fill={ink}>{name}</text>
    <text x={-w / 2 + 12} y={-h + 54} fontSize="14" fill={ink} opacity="0.75">{dose}</text>
    <rect x={-w / 2 + 12} y="-18" width={w * 0.4} height="4" rx="2" fill={ink} opacity="0.3" />
    <Shade x={w / 2 - 14} y={-h} w={14} h={h} rx={3} />
  </>
);
const FlatBox = ({ y = 0, w = 170, h = 48, x = 0, color, name, ink = '#fff' }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x={-w / 2} y={-h} width={w} height={h} rx="4" fill={color} />
    <text x={-w / 2 + 14} y={-h / 2 + 6} fontSize="17" fontWeight="700" fill={ink}>{name}</text>
    <Shade x={w / 2 - 24} y={-h} w={24} h={h} rx={3} />
  </g>
);
const Vial = ({ x = 0, cap = '#d9573f' }) => (
  <g transform={`translate(${x} 0)`}>
    <path d="M-14-86h28v10c0 8 12 10 12 22V-10a10 10 0 0 1-10 10h-32a10 10 0 0 1-10-10v-44c0-12 12-14 12-22z" fill="#d8f1ea" opacity="0.92" />
    <path d="M-26-40h52v30a10 10 0 0 1-10 10h-32a10 10 0 0 1-10-10z" fill="#8fd3c0" />
    <rect x="-26" y="-46" width="52" height="28" fill="#fffaf0" />
    <Lines x={-19} y={-39} widths={[34, 22]} />
    <rect x="-17" y="-102" width="34" height="18" rx="3" fill="#c3d2cd" />
    <rect x="-19" y="-114" width="38" height="14" rx="4" fill={cap} />
  </g>
);
const Tube = () => (
  <>
    <path d="M-38-186h76l-8 150h-60z" fill="#fdf8ee" />
    <path d="M-35-130h70l-3 56h-64z" fill="#f0b03f" />
    <rect x="-40" y="-194" width="80" height="14" rx="3" fill="#dfe9e4" />
    <text x="-25" y="-97" fontSize="15" fontWeight="750" fill="#143a2d">Balm</text>
    <path d="M22-186h16l-8 150h-14z" fill="#052e22" opacity="0.12" />
    <rect x="-27" y="-38" width="54" height="38" rx="6" fill="#0e8f6a" />
  </>
);
const Dropper = () => (
  <>
    <path d="M-12-160q0-22 12-22t12 22v24h-24z" fill="#143a2d" />
    <rect x="-20" y="-140" width="40" height="24" rx="5" fill="#fdf8ee" />
    <rect x="-34" y="-116" width="68" height="116" rx="14" fill="#2f7fa3" />
    <rect x="-27" y="-106" width="8" height="94" rx="4" fill="#fff" opacity="0.28" />
    <rect x="-34" y="-84" width="68" height="50" fill="#f2fafd" />
    <text x="-26" y="-64" fontSize="14" fontWeight="750" fill="#174a60">Drops</text>
    <Lines x={-26} y={-54} widths={[44, 28]} color="#9cc0cf" />
    <Shade x={16} y={-116} w={18} h={116} rx={10} />
  </>
);
const Plant = () => (
  <>
    <g fill="none" stroke="#2fae83" strokeWidth="5" strokeLinecap="round"><path d="M0-66C0-120-8-150-20-176M0-66C4-110 22-128 40-146M0-66C-6-96-28-112-48-118" /></g>
    <g fill="#3cc497">
      <path d="M-20-172c-24-10-30-34-22-54 20 8 32 30 22 54z" /><path d="M38-142c0-24 18-40 40-40 2 22-14 42-40 40z" />
      <path d="M-44-116c-24 4-40-10-44-30 22-6 42 6 44 30z" /><path d="M-6-128c-4-22 8-40 28-46 8 20-4 42-28 46z" fill="#2fae83" />
    </g>
    <path d="M-42-72h84l-9 64a10 10 0 0 1-10 8h-46a10 10 0 0 1-10-8z" fill="#f4e4c8" />
    <rect x="-47" y="-80" width="94" height="18" rx="5" fill="#fdf3dd" />
    <path d="M22-62h18l-7 54a10 10 0 0 1-10 8h-8z" fill="#052e22" opacity="0.1" />
  </>
);
const Tin = () => (
  <>
    <path d="M-28-124v-16q0-10 10-10h36q10 0 10 10v16" fill="none" stroke="#dfe9e4" strokeWidth="9" />
    <rect x="-86" y="-126" width="172" height="126" rx="14" fill="#fdf8ee" />
    <path d="M-86-84h172" stroke="#052e22" strokeOpacity="0.14" strokeWidth="3" />
    <rect x="-13" y="-94" width="26" height="20" rx="4" fill="#c3d2cd" />
    <Cross x={0} y={-42} s={48} fill="#0e8f6a" />
    <Shade x={62} y={-126} w={24} h={126} rx={12} />
  </>
);
const Stack = () => (
  <>
    <FlatBox color="#2f7fa3" name="Amoxicillin" w={180} />
    <FlatBox color="#fdf8ee" name="Ibuprofen" y={-48} x={-6} w={164} ink="#143a2d" />
    <FlatBox color="#d9573f" name="Aspirin" y={-96} x={8} w={140} h={42} />
  </>
);

/** Days left as printed on the shelf edge, like a price label in a shop. */
const EdgeLabel = ({ x, y, text, tone = '#2fae83' }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="-57" y="0" width="114" height="32" rx="6" fill="#fffdf8" />
    <circle cx="-42" cy="16" r="5.5" fill={tone} />
    <text x="-30" y="21.5" fontSize="15.5" fontWeight="650" fill="#143a2d">{text}</text>
  </g>
);

const AMBER = '#eaa02c';
const TOP = [
  [-260, <Tin />, '3 years'], [-100, <PillBottle body="#2f7fa3" name="Zinc 50" />, '9 months'],
  [68, <Plant />], [222, <Stack />, '14 months'], [372, <PillBottle />, '8 months'], [494, <Dropper />, '40 days', AMBER],
  [616, <><Vial x={-32} /><Vial x={32} cap="#2f7fa3" /></>, '5 months'], [738, <Tube />, '2 years'],
  [872, <Carton name="Pantop" dose="40 mg" band="#2f7fa3" />, '7 months'], [1030, <Stack />, '1 year'],
];
const BOTTOM = [
  [-250, <Stack />, '10 months'], [-88, <Carton name="Ferrous" dose="100 mg" band="#8a4522" h={186} />, '6 months'],
  [58, <Syrup />, '55 days', AMBER], [180, <Carton name="Cetirizine" dose="10 mg" w={126} h={206} />, '11 months'],
  [318, <Carton name="Metformin" dose="500 mg" w={126} h={160} face="#cdebdf" band="#fdf8ee" />, '1 year'],
  null, [598, <PillBottle body="#0e8f6a" name="Calcium" />, '4 months'], [752, <Tin />, '2 years'],
  [912, <Syrup />, '8 months'], [1030, <PillBottle />, '1 year'],
];

const Shelf = ({ y, items, delay = 0 }) => (
  <>
    {items.map((item, i) => item && (
      <g key={item[0]} transform={`translate(${item[0]} ${y})`}>
        <ellipse cy="-1" rx="62" ry="6" fill="#02241a" opacity="0.35" />
        <g className="art-pack" style={{ '--i': i + delay }}>{item[1]}</g>
      </g>
    ))}
    <rect x="-1600" y={y} width="4000" height="10" fill="#f3dfbd" />
    <rect x="-1600" y={y + 10} width="4000" height="40" fill="#dfbf90" />
    <rect x="-1600" y={y + 50} width="4000" height="34" fill="url(#under)" />
    {items.map((item) => item?.[2] && <EdgeLabel key={item[0]} x={item[0]} y={y + 14} text={item[2]} tone={item[3]} />)}
  </>
);

/** Sign in: real shelf photo with an animated ringing notification bell pinned to the Insulin pack. */
export const ShelfArt = () => {
  const [ringing, setRinging] = useState(false);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef(null);
  const mutedRef = useRef(false);
  mutedRef.current = muted;

  const ensureAudio = useCallback(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioRef.current) audioRef.current = new AudioCtx();
    if (audioRef.current.state === 'suspended') {
      audioRef.current.resume().catch(() => {});
    }
    return audioRef.current;
  }, []);

  const triggerRing = useCallback((forceSound = false) => {
    setRinging(false);
    requestAnimationFrame(() => setRinging(true));
    if (mutedRef.current && !forceSound) return;
    const ctx = ensureAudio();
    if (ctx && ctx.state === 'running') playNotificationChime(ctx);
  }, [ensureAudio]);

  useEffect(() => {
    const firstRing = setTimeout(() => triggerRing(false), 900);
    const interval = setInterval(() => triggerRing(false), 4800);

    // Unlock audio cleanly on first user interaction (browser autoplay rule).
    const unlock = () => {
      const ctx = ensureAudio();
      if (ctx) {
        ctx.resume().then(() => {
          if (!mutedRef.current) playNotificationChime(ctx);
        }).catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    return () => {
      clearTimeout(firstRing);
      clearInterval(interval);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      if (audioRef.current) {
        audioRef.current.close().catch(() => {});
        audioRef.current = null;
      }
    };
  }, [ensureAudio, triggerRing]);

  const onBellClick = (event) => {
    event.stopPropagation();
    if (muted) setMuted(false);
    const ctx = ensureAudio();
    if (ctx) {
      ctx.resume().then(() => playNotificationChime(ctx)).catch(() => {});
    }
    setRinging(false);
    requestAnimationFrame(() => setRinging(true));
  };

  const toggleMute = (event) => {
    event.stopPropagation();
    setMuted((prev) => !prev);
  };

  return (
    <div className="shelf-photo-stage">
      <div className="shelf-photo-frame">
        <img
          src="/login%20page%20image.png"
          alt="Medicine shelf showing Insulin expiring in 5 days"
          className="shelf-photo-img"
        />
        <button
          type="button"
          className={`shelf-bell-pin ${ringing ? 'is-ringing' : ''}`}
          onClick={onBellClick}
          aria-label="Play notification bell sound"
          title="Click to ring notification alert"
        >
          <span className="shelf-bell-pulse" aria-hidden="true" />
          <span className="shelf-bell-pulse second" aria-hidden="true" />
          <svg viewBox="-20 -20 40 40" aria-hidden="true">
            <path
              d="M-9 5c3-3 3-6 3-10a6 6 0 0 1 12 0c0 4 0 7 3 10zM-3 9a3.4 3.4 0 0 0 6 0"
              fill="#fff"
              stroke="#fff"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
      <button
        type="button"
        className="shelf-sound-toggle"
        onClick={toggleMute}
        aria-label={muted ? 'Unmute notification sound' : 'Mute notification sound'}
        title={muted ? 'Sound off' : 'Sound on'}
      >
        {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
        <span>{muted ? 'Sound off' : 'Alert sound'}</span>
      </button>
    </div>
  );
};

const Capsule = ({ x, y, r, c = '#d9573f' }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <rect x="-34" y="-9" width="68" height="28" rx="14" fill="#0b4f3c" opacity="0.12" />
    <rect x="-34" y="-14" width="68" height="28" rx="14" fill="#fffdf8" />
    <path d="M0-14h20a14 14 0 0 1 0 28H0z" fill={c} />
    <rect x="-22" y="-9" width="44" height="5" rx="2.5" fill="#fff" opacity="0.5" />
  </g>
);

/** The carton on the table. Drawn twice: once on the table, once brighter through the phone's screen. */
const Table = ({ made, expires }) => (
  <>
    <rect x="-1600" y="-1000" width="4000" height="3000" fill="#bfe3d4" />
    <Capsule x={64} y={92} r={-24} /><Capsule x={730} y={128} r={38} c="#eaa02c" /><Capsule x={56} y={604} r={52} c="#eaa02c" /><Capsule x={716} y={610} r={-16} /><Capsule x={-150} y={330} r={12} /><Capsule x={950} y={420} r={70} c="#eaa02c" />
    <g transform="rotate(-7 400 350)">
      <rect x="62" y="186" width="704" height="372" rx="14" fill="#0b4f3c" opacity="0.2" />
      <path d="M50 508h700l-14 32a10 10 0 0 1-9 6H73a10 10 0 0 1-9-6z" fill="#d5cbb7" />
      <rect x="50" y="162" width="700" height="350" rx="8" fill="#fffaf0" />
      <path d="M50 402h700v102a8 8 0 0 1-8 8H58a8 8 0 0 1-8-8z" fill="#d9573f" />
      <text x="82" y="236" fontSize="64" fontWeight="800" letterSpacing="-2.4" fill="#143a2d">Amoxicillin</text>
      <text x="84" y="270" fontSize="23" fontWeight="550" fill="#4b635b">Capsules IP 500 mg</text>
      <g transform="translate(672 226) rotate(-38) scale(1.25)"><rect x="-34" y="-14" width="68" height="28" rx="14" fill="#f3c9bd" /><path d="M0-14h20a14 14 0 0 1 0 28H0z" fill="#d9573f" /></g>
      <text x="716" y="484" fontSize="24" fontWeight="650" textAnchor="end" fill="#fff">10 × 10</text>
      <text x="82" y="484" fontSize="24" fontWeight="650" fill="#fff">Keep below 25 °C</text>
      <g fontSize="23" fontWeight="700" fill="#143a2d">
        <text x="292" y="336">MFG</text><text x="368" y="336">{made}</text>
        <text x="292" y="378">EXP</text><text x="368" y="378">{expires}</text>
      </g>
    </g>
  </>
);

/** Sign up: the first thing a new person does, point the phone at a pack. */
export function PhoneArt() {
  const { made, expires } = exampleScan();
  const print = (iso) => `${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
  const table = <Table made={print(made)} expires={print(expires)} />;
  return (
    <svg className="auth-art" viewBox="0 0 800 700" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs><clipPath id="screen"><rect x="257" y="37" width="286" height="626" rx="38" /></clipPath></defs>
      {table}
      <rect x="-1600" y="-1000" width="4000" height="3000" fill="#0b4f3c" opacity="0.09" />
      <g className="art-phone">
        <rect x="252" y="42" width="312" height="652" rx="54" fill="#0b4f3c" opacity="0.28" />
        <rect x="244" y="24" width="312" height="652" rx="52" fill="#10231c" />
        <g clipPath="url(#screen)">
          {table}
          <rect className="art-flash" x="257" y="37" width="286" height="626" fill="#fff" />
          <g transform="rotate(-7 400 350)">
            <rect className="art-mark" x="282" y="353" width="188" height="36" rx="7" fill="#fcd34d" opacity="0.75" style={{ mixBlendMode: 'multiply' }} />
          </g>
          <path className="art-frame" d="M276 336v-20a14 14 0 0 1 14-14h20M490 302h20a14 14 0 0 1 14 14v20M524 394v20a14 14 0 0 1-14 14h-20M310 428h-20a14 14 0 0 1-14-14v-20" fill="none" stroke="#10231c" strokeWidth="6" strokeLinecap="round" />
          <g className="art-result">
            <path d="M257 494a28 28 0 0 1 28-28h230a28 28 0 0 1 28 28v240H257z" fill="#fff" />
            <rect x="380" y="477" width="40" height="5" rx="2.5" fill="#c8d8d1" />
            <text x="282" y="519" fontSize="21" fontWeight="750" fill="#11221c">Amoxicillin 500</text>
            <text x="282" y="545" fontSize="16" fill="#4b635b">Expires {packDate(expires, 'month')}</text>
            <circle cx="507" cy="522" r="17" fill="#047857" /><path className="art-tick" d="M499 522l6 6 11-12" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="277" y="567" width="246" height="58" rx="12" fill="#e6f6f0" />
            <text x="292" y="591" fontSize="15" fontWeight="650" fill="#11221c">Remind me</text>
            <text x="292" y="611" fontSize="14" fill="#4b635b">7 days before</text>
            <rect x="466" y="583" width="44" height="26" rx="13" fill="#047857" /><circle cx="497" cy="596" r="10" fill="#fff" />
          </g>
        </g>
        <rect x="362" y="50" width="76" height="22" rx="11" fill="#10231c" />
      </g>
    </svg>
  );
}
