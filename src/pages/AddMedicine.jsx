import { Archive, Camera, ImagePlus, ScanLine, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router';
import CameraView, { canUseCamera } from '../components/CameraView.jsx';
import MedicineForm, { unitFor } from '../components/MedicineForm.jsx';
import SavedMedicine from '../components/SavedMedicine.jsx';
import { Button, Notice, useToast } from '../components/ui.jsx';
import { useAccount } from '../lib/account.jsx';
import { download, getProgress } from '../agent/download.js';
import { prepare, readPhoto, releaseWorker } from '../agent/reader.js';
import { api, post } from '../lib/api.js';
import { useLoad, useTitle } from '../lib/hooks.js';
import { shrinkPhoto } from '../lib/photos.js';

const MAX_PHOTOS = 3;
// The shortest time the first bar shows, in ms: with the reader already on the phone, and while it still downloads.
const BAR_TIME = { ready: 1500, downloading: 3000 };
// The bar runs quickly to 80%, then spends the rest of the wait on the last 20%.
const FAST = { work: 0.3, shown: 0.8 };
/** How full the bar looks when this share of the wait is over. Both go from 0 to 1. */
const barAt = (share) => (share < FAST.work
  ? (share / FAST.work) * FAST.shown
  : FAST.shown + ((share - FAST.work) / (1 - FAST.work)) * (1 - FAST.shown));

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
  // Asked again after each medicine, since that one may have taken the last place.
  const { data: access } = useLoad(() => api('/plans/access'), [round]);
  const camera = useRef(null);
  const files = useRef(null);
  const request = useRef(null);
  const urls = useRef(new Set());
  // Reading starts as soon as a photo is added, so most of the wait is over when the button is pressed. url -> lines found
  const readings = useRef(new Map());
  // The admin can choose an outside AI service instead. Then nothing is read on the phone.
  const onDevice = useRef(null);
  const open = useRef(false);
  // The first of the two bars. It covers the reader's download, and photos are already being read behind it.
  const [progress, setProgress] = useState(null); // 0 to 1, null when not shown
  const bar = useRef({ timer: 0, done: Promise.resolve(), finish: () => {} });
  const [adding, setAdding] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const heading = useRef(null);

  useEffect(() => {
    onDevice.current = api('/reader').then((data) => data.onDevice, () => true);
    const started = readings.current;
    open.current = true;
    onDevice.current.then((yes) => {
      if (!open.current) return;
      if (!yes) return;
      download().catch(() => {}); // A photo tries again and shows the problem.
      prepare(() => open.current);
    });
    return () => {
      open.current = false;
      stopBar();
      request.current?.abort();
      started.clear();
      releaseWorker();
      urls.current.forEach((url) => URL.revokeObjectURL(url));
      urls.current.clear();
    };
  }, []);

  const stopBar = () => {
    clearInterval(bar.current.timer);
    bar.current.finish();
    setProgress(null);
  };
  const startBar = async () => {
    stopBar();
    let finish;
    const done = new Promise((resolve) => { finish = resolve; });
    const mine = { timer: 0, done, finish };
    bar.current = mine;
    setProgress(0);
    let waiting = await onDevice.current;
    if (bar.current !== mine || !open.current) return;
    // A failed download must not hold the bar. The reading itself reports the problem.
    if (waiting) download().catch(() => { waiting = false; });
    const least = waiting && getProgress() < 1 ? BAR_TIME.downloading : BAR_TIME.ready;
    const began = performance.now();
    mine.timer = setInterval(() => {
      const value = Math.min((performance.now() - began) / least, waiting ? getProgress() : 1);
      if (value >= 1) stopBar();
      else setProgress(barAt(value));
    }, 50);
  };

  const startReading = ({ url, blob }) => {
    if (readings.current.has(url)) return;
    const looks = onDevice.current.then((yes) => (yes ? readPhoto(blob, () => readings.current.has(url)) : null));
    looks.catch(() => {}); // Shown when the user presses Read.
    readings.current.set(url, looks);
  };
  const removePhoto = (url) => {
    readings.current.delete(url);
    setPhotos((current) => current.filter((photo) => photo.url !== url));
  };

  const addFiles = async (list) => {
    setError('');
    const chosen = [...list].filter((file) => file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name));
    if (!chosen.length) return list.length && setError('Choose a photo: JPG, PNG or WebP.');
    const room = MAX_PHOTOS - photos.length;
    if (chosen.length > room) setError(`You can use up to ${MAX_PHOTOS} photos of one medicine.`);
    // One at a time: several full-size photos open at once can be too much for a phone.
    setAdding(true);
    startBar();
    for (const file of chosen.slice(0, room)) {
      const blob = await shrinkPhoto(file);
      if (!open.current) return;
      const photo = { url: URL.createObjectURL(blob), blob };
      urls.current.add(photo.url);
      setPhotos((current) => [...current, photo].slice(0, MAX_PHOTOS));
      startReading(photo);
    }
    setAdding(false);
  };

  // Browsers allow the camera in a page only over https. Without it, the phone's camera app opens.
  const openCamera = () => (canUseCamera() ? setCameraOpen(true) : camera.current.click());
  // Same rule as .touch-only in app.css.
  const addSide = () => (window.matchMedia('(hover: hover) and (pointer: fine)').matches ? files.current.click() : openCamera());

  const read = async () => {
    setStage('reading');
    setError('');
    const controller = new AbortController();
    request.current = controller;
    let agentLines = null;
    let agentError = '';
    try {
      photos.forEach(startReading);
      const looks = await Promise.all(photos.map(({ url }) => readings.current.get(url)));
      await bar.current.done;
      if (controller.signal.aborted) return;
      if (looks.every(Boolean)) agentLines = looks;
    } catch (failure) {
      if (controller.signal.aborted) return;
      readings.current.clear();
      agentError = failure?.message || 'The photo reader failed.';
    }
    releaseWorker();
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
    stopBar();
    readings.current.clear();
    releaseWorker();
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
    else navigate('/shelf');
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
            onDone={(action) => { refreshInbox(); if (action === 'another') reset(); else navigate('/shelf'); }}
            onRemoved={() => { refreshInbox(); reset(); }}
          />
        </div>
      </main>
    );
  }

  if (access && access.shelf.used >= access.shelf.limit && !photos.length) {
    return (
      <main className="page narrow">
        <div className="empty panel">
          <Archive size={32} strokeWidth={1.6} aria-hidden="true" />
          <h1>Your shelf is full</h1>
          <p>It has room for {access.shelf.limit} medicine{access.shelf.limit === 1 ? '' : 's'}. Finish or delete one you no longer have, or choose a bigger plan.</p>
          <div className="row wrap" style={{ justifyContent: 'center' }}><Link className="btn btn-primary" to="/plans">See plans</Link><Link className="btn btn-plain" to="/shelf">Open my shelf</Link></div>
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
                doubt={fields?.needsCheck ? { reasons: fields.reasons, crop: scan.crop } : null}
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
  const gettingReady = progress !== null;
  const step = gettingReady ? 'Uploading your photo' : 'Reading the medicine';
  return (
    <main className="page narrow">
      <h1 className="sr-only">Add medicine</h1>
      {inputs}
      {cameraOpen && (
        <CameraView
          onClose={() => setCameraOpen(false)}
          onPhoto={(file) => { setCameraOpen(false); addFiles([file]); }}
          onChoose={() => { setCameraOpen(false); files.current.click(); }}
          onPhoneCamera={() => { setCameraOpen(false); camera.current.click(); }}
        />
      )}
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
            <Button className="touch-only" onClick={openCamera}><Camera size={18} /> Take a photo</Button>
            <Button className="from-files" variant="plain" onClick={() => files.current.click()}><ImagePlus size={18} /> Choose photos</Button>
          </div>
        </div>
      ) : (
        <div className="panel stack">
          <ul className={`shots ${reading ? 'reading' : ''}`}>
            {photos.map(({ url }, i) => (
              <li key={url}>
                <img src={url} alt={`Photo ${i + 1}`} />
                {!reading && <button type="button" className="shot-remove" aria-label={`Remove photo ${i + 1}`} onClick={() => removePhoto(url)}><X size={16} /></button>}
              </li>
            ))}
            {!reading && photos.length < MAX_PHOTOS && (
              <li><button type="button" className="shot-add" onClick={addSide}><ImagePlus size={22} aria-hidden="true" /> Another side</button></li>
            )}
          </ul>
          {(reading || gettingReady) && (
            <div className="progress">
              <p><span>{step}</span>{gettingReady && <span>{Math.floor(progress * 100)}%</span>}</p>
              <progress className={gettingReady ? '' : 'moving'} max="1" value={gettingReady ? progress : 1} aria-label={step} />
            </div>
          )}
          <div className="row wrap">
            <Button busy={reading || adding} onClick={read}>{reading ? 'Please wait' : 'Read this medicine'}</Button>
            {reading && <Button variant="quiet" onClick={() => { request.current?.abort(); setStage('capture'); }}>Cancel</Button>}
          </div>
          <p className="sr-only" role="status">{reading ? step : ''}</p>
        </div>
      )}
      {error && <p className="error-text" role="alert" style={{ marginTop: 16 }}>{error}</p>}
      {!reading && (
        <div className="drop-alt">
          <span aria-hidden="true">or</span>
          <button type="button" className="btn btn-plain" onClick={() => { setPhotos([]); setScan(null); setStage('form'); }}>Type the details without a photo</button>
        </div>
      )}
    </main>
  );
}
