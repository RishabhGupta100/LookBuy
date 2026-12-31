import { Pill } from 'lucide-react';
import { bucketOf, daysLeftText, packDate } from '../lib/dates.js';

export const quantityText = ({ quantity, unit }) => `${quantity} ${quantity === 1 ? unit.replace(/s$/, '') : unit}`;

export default function MedicineCard({ medicine, image, onOpen, className = '', style }) {
  const finished = medicine.status === 'finished';
  const tone = finished ? '' : bucketOf(medicine.daysLeft);
  const Tag = onOpen ? 'button' : 'div';
  return (
    <Tag type={onOpen ? 'button' : undefined} className={`med-card spotlight ${tone} ${className}`} style={style} data-flip={medicine.id} onClick={onOpen}>
      <span className="med-photo">{image ? <img src={image} crossOrigin="use-credentials" alt="" loading="lazy" decoding="async" /> : <Pill size={24} aria-hidden="true" />}</span>
      <span className="med-main">
        <strong className="med-name">{medicine.name}</strong>
        <span className="med-sub">{[finished ? null : quantityText(medicine), medicine.location, medicine.batchNo && `Batch ${medicine.batchNo}`].filter(Boolean).join(' · ') || 'No stock left'}</span>
        <span className="med-foot">
          <span className={`tag ${tone}`}>{finished ? 'Finished' : daysLeftText(medicine.daysLeft)}</span>
          <span className="med-exp num">{packDate(medicine.expiryDate, medicine.expiryPrecision)}</span>
        </span>
      </span>
    </Tag>
  );
}
