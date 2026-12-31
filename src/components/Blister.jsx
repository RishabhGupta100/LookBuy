import { monthShort, nextMonths } from '../lib/dates.js';

/** The next 12 months as a blister strip. A filled pocket holds the number of medicines expiring that month. */
export default function Blister({ today, medicines, selected, onSelect, animated = false }) {
  const months = nextMonths(today, 12);
  const counts = new Map();
  for (const { expiryDate, daysLeft } of medicines) {
    if (daysLeft >= 0) counts.set(expiryDate.slice(0, 7), (counts.get(expiryDate.slice(0, 7)) ?? 0) + 1);
  }
  const Pocket = onSelect ? 'button' : 'span';
  return (
    <div className="blister" role="group" aria-label="Medicines expiring in the next 12 months">
      {months.map((month, i) => {
        const count = counts.get(month) ?? 0;
        const name = monthShort(`${month}-01`);
        const tone = i === 0 ? 'soon' : i < 3 ? 'watch' : 'safe';
        const interactive = onSelect && {
          type: 'button',
          disabled: !count && selected !== month,
          'aria-pressed': selected === month,
          'aria-label': `${name} ${month.slice(0, 4)}: ${count} expiring`,
          onClick: () => onSelect(selected === month ? null : month),
        };
        return (
          <Pocket
            key={month}
            className={`pocket ${tone} ${count ? 'full' : ''} ${animated ? 'shelf-enter' : ''}`}
            style={animated ? { '--i': i } : undefined}
            {...interactive}
          >
            <span className="pill num">{count || ''}</span>
            <span className="pocket-month">{name}{(i === 0 || month.endsWith('-01')) && <small> {month.slice(2, 4)}</small>}</span>
          </Pocket>
        );
      })}
    </div>
  );
}
