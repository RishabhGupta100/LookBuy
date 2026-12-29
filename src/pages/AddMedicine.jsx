import { Camera, ImagePlus, ScanLine, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router';
import MedicineForm, { unitFor } from '../components/MedicineForm.jsx';
import SavedMedicine from '../components/SavedMedicine.jsx';
import { Button, Notice, useToast } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { releaseWorker, runAgent, warmupAgent } from '../agent/index.js';
import { api, post } from '../lib/api.js';
import { useTitle } from '../lib/hooks.js';
import { shrinkPhoto } from '../lib/photos.js';

const MAX_PHOTOS = 3;

/** Cuts the printed expiry date out of the photo so it can sit beside the field. */
async function cropExpiry(url, box) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const { naturalWidth: w, naturalHeight: h } = image;
  const padX = Math.max(0.03, (box.right - box.left) * 0.25);
  const padY = Math.max(0.02, (box.bottom - box.top) * 0.6);
  const left = Math.max(0, box.left - padX) * w;
  const top = Math.max(0, box.top - padY) * h;
  const width = Math.min(1, box.right + padX) * w - left;
  const height = Math.min(1, box.bottom + padY) * h - top;
  const canvas = document.createElement('canvas');
  const scale = Math.min(3, 640 / width);
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.getContext('2d').drawImage(image, left, top, width, height, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export default function AddMedicine() {
  useTitle('Add medicine');
  const { user } = useAccount();
  const { refreshInbox } = useOutletContext();
  const navigate = useNavigate();
  const toast = useToast();
  const [photos, setPhotos] = useState([]);
  const [stage, setStage] = useState('capture');
  const [scan, setScan] = useState(null);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [round, setRound] = useState(0);
  const camera = useRef(null);
  const files = useRef(null);
  const request = useRef(null);
  const urls = useRef(new Set());
  const heading = useRef(null);

  useEffect(() => {
    warmupAgent();
    return () => {
      request.current?.abort();
      releaseWorker();
      urls.current.forEach((url) => URL.revokeObjectURL(url));
      urls.current.clear();
    };
  }, []);

  const addFiles = async (list) => {
    setError('');
    const chosen = [...list].filter((file) => file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name));
    if (!chosen.length) return list.length && setError('Choose a photo: JPG, PNG or WebP.');
    const room = MAX_PHOTOS - photos.length;
    if (chosen.length > room) setError(`You can use up to ${MAX_PHOTOS} photos of one medicine.`);
    const ready = await Promise.all(
      chosen.slice(0, room).map(async (file) => {
        const blob = await shrinkPhoto(file);
        const url = URL.createObjectURL(blob);
        urls.current.add(url);
        return { url, blob };
      }),
    );
    setPhotos((current) => [...current, ...ready].slice(0, MAX_PHOTOS));
  };

  const read = async () => {
    setStage('reading');
    setError('');
    const controller = new AbortController();
    request.current = controller;
    let agentLines = null;
    let agentError = '';
    try {
      const own = await runAgent(photos.map(({ blob }) => blob));
      if (controller.signal.aborted) return;
      agentLines = own.seen;
    } catch (failure) {
      if (controller.signal.aborted) return;
      agentError = failure?.message || 'Browser reader failed.';
    }
    const body = new FormData();
    photos.forEach(({ blob }, i) => body.append('photos', blob, `photo-${i + 1}.jpg`));
    if (agentLines) body.append('agentLines', JSON.stringify(agentLines));
    if (agentError) body.append('agentError', agentError.slice(0, 200));
    try {
      const result = await api('/scans', { method: 'POST', body, signal: controller.signal });
      const { fields } = result;
      let crop = null;
      if (fields?.expiryBox) crop = await cropExpiry(photos[fields.expiryPhoto].url, fields.expiryBox).catch(() => null);
      setScan({ ...result, crop });
      if (result.status === 'saved') refreshInbox();
      setStage(result.status === 'saved' ? 'saved' : 'form');
      window.scrollTo(0, 0);
      requestAnimationFrame(() => heading.current?.focus());
    } catch (failure) {
      if (failure.name === 'AbortError') return;
      setError(failure.message);
      setStage('capture');
    }
  };

  const reset = () => {
    setPhotos([]);
    setScan(null);
    setError('');
    setStage('capture');
    setRound((value) => value + 1);
    window.scrollTo(0, 0);
  };

  const save = async (form, action) => {
    await post('/medicines', { ...form, images: scan?.images ?? [], source: scan?.fields ? 'scan' : 'manual' });
    refreshInbox();
    toast(`${form.name} added to your shelf`);
    if (action === 'another') reset();
    else navigate('/app');
  };

  const inputs = (
    <>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }} />
      <input ref={files} type="file" accept="image/*" multiple hidden onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }} />
    </>
  );

  if (stage === 'saved') {
    return (
      <main className="page">
        <div className="review">
          <div className="review-photos">{photos.map(({ url }, i) => <img key={url} src={url} alt={`Your photo ${i + 1}`} />)}</div>
          <SavedMedicine
            key={scan.medicine.id}
            medicine={scan.medicine}
            defaultDays={user.reminders.daysBefore}
            headingRef={heading}
            onDone={(action) => { refreshInbox(); if (action === 'another') reset(); else navigate('/app'); }}
            onRemoved={() => { refreshInbox(); reset(); }}
          />
        </div>
      </main>
    );
  }

  if (stage === 'form') {
    const fields = scan?.fields;
    const initial = fields && {
      ...Object.fromEntries(['name', 'composition', 'form', 'manufacturer', 'batchNo', 'manufactureDate', 'expiryDate'].map((key) => [key, fields[key]])),
      mrp: fields.mrp ?? '',
      unit: unitFor[fields.form] ?? 'strips',
    };
    return (
      <main className={`page ${photos.length ? '' : 'narrow'}`}>
        <div className="page-head">
          <h1 ref={heading} tabIndex={-1} style={{ outline: 'none' }}>{fields ? 'Check the details' : 'Enter the details'}</h1>
          <Button variant="quiet" onClick={reset}>{photos.length ? 'Use other photos' : 'Use a photo'}</Button>
        </div>
        <div className={photos.length ? 'review' : ''}>
          {photos.length > 0 && <div className="review-photos">{photos.map(({ url }, i) => <img key={url} src={url} alt={`Your photo ${i + 1}`} />)}</div>}
          <div className="stack">
            {scan?.message && <Notice tone="warn">{scan.message}</Notice>}
            <div className="panel">
              <MedicineForm
                key={round}
                initial={initial}
                confirm={fields?.needsCheck ? { reasons: fields.reasons, crop: scan.crop } : null}
                defaultDays={user.reminders.daysBefore}
                submitLabel="Save to shelf"
                secondary="Save and add another"
                onSubmit={save}
              />
            </div>
          </div>
        </div>
      </main>
    );
  }

  const reading = stage === 'reading';
  return (
    <main className="page narrow">
      <div className="page-head"><h1>Add medicine</h1></div>
      {inputs}
      {photos.length === 0 ? (
        <div
          className={`drop ${dragging ? 'over' : ''}`}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files); }}
        >
          <ScanLine size={36} strokeWidth={1.6} aria-hidden="true" />
          <h2>Photograph the side with the expiry date</h2>
          <p className="muted">If the name is on the other side, add a second photo. Tilt foil strips slightly to avoid glare.</p>
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            <Button className="touch-only" onClick={() => camera.current.click()}><Camera size={18} /> Take a photo</Button>
            <Button className="from-files" variant="plain" onClick={() => files.current.click()}><ImagePlus size={18} /> Choose photos</Button>
          </div>
        </div>
      ) : (
        <div className="panel stack">
          <ul className={`shots ${reading ? 'reading' : ''}`}>
            {photos.map(({ url }, i) => (
              <li key={url}>
                <img src={url} alt={`Photo ${i + 1}`} />
                {!reading && <button type="button" className="shot-remove" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos(photos.filter((photo) => photo.url !== url))}><X size={16} /></button>}
              </li>
            ))}
            {!reading && photos.length < MAX_PHOTOS && (
              <li><button type="button" className="shot-add" onClick={() => files.current.click()}><ImagePlus size={22} aria-hidden="true" /> Another side</button></li>
            )}
          </ul>
          <div className="row wrap">
            <Button busy={reading} onClick={read}>{reading ? 'Reading the pack' : 'Read this medicine'}</Button>
            {reading && <Button variant="quiet" onClick={() => { request.current?.abort(); releaseWorker(); setStage('capture'); }}>Cancel</Button>}
          </div>
          <p className="sr-only" role="status">{reading ? 'Reading the pack' : ''}</p>
        </div>
      )}
      {error && <p className="error-text" role="alert" style={{ marginTop: 16 }}>{error}</p>}
      {!reading && <p style={{ marginTop: 24, textAlign: 'center' }}><button type="button" className="link-btn" onClick={() => { setPhotos([]); setScan(null); setStage('form'); }}>Type the details without a photo</button></p>}
    </main>
  );
}
