import { Images, X, Zap, ZapOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from './ui.jsx';

/** The camera inside the page, so the phone's camera app does not have to open. */
export const canUseCamera = () => Boolean(navigator.mediaDevices?.getUserMedia);

const PROBLEMS = {
  NotAllowedError: ['Camera access is off', 'Tap the icon beside the web address, open Permissions and allow the camera. Then try again.'],
  NotFoundError: ['No camera was found', 'Choose a photo you already have instead.'],
  NotReadableError: ['The camera is busy', 'Close other apps that use the camera, then try again.'],
};

/** onPhoto gets a JPEG file. onChoose opens saved photos, onPhoneCamera the phone's own camera app. */
export default function CameraView({ onPhoto, onClose, onChoose, onPhoneCamera }) {
  const dialog = useRef(null);
  const video = useRef(null);
  const stream = useRef(null);
  const [ready, setReady] = useState(false);
  const [taking, setTaking] = useState(false);
  const [light, setLight] = useState(null); // null when the camera has no light
  const [problem, setProblem] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = ''; };
  }, []);

  useEffect(() => {
    let current = 0;
    const stop = () => {
      current += 1;
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
      setReady(false);
      setLight(null);
    };
    const start = async () => {
      stop();
      const mine = current;
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        });
        // Closed, or started again, while the permission question was open.
        if (mine !== current) return media.getTracks().forEach((track) => track.stop());
        stream.current = media;
        video.current.srcObject = media;
        await video.current.play();
        const [track] = media.getVideoTracks();
        const able = track.getCapabilities?.() ?? {};
        if (able.focusMode?.includes('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        if (mine !== current) return;
        setLight(able.torch ? false : null);
        setReady(true);
      } catch (error) {
        if (mine !== current) return;
        stop();
        setProblem(PROBLEMS[error.name] ?? ['The camera did not start', 'Try again, or use your phone\'s camera app.']);
      }
    };
    // Phones stop the camera of a page in the background, so it is started again on return.
    const onVisibility = () => (document.hidden ? stop() : start());
    setProblem(null);
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => { document.removeEventListener('visibilitychange', onVisibility); stop(); };
  }, [attempt]);

  const take = async () => {
    setTaking(true);
    const { videoWidth: width, videoHeight: height } = video.current;
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width, height });
    canvas.getContext('2d').drawImage(video.current, 0, 0);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    canvas.width = 0; // Safari keeps the memory of a canvas until it is made empty.
    if (!blob) return setTaking(false);
    onPhoto(new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
  };

  const switchLight = async () => {
    try {
      await stream.current.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: !light }] });
      setLight(!light);
    } catch {
      setLight(null);
    }
  };

  return (
    <dialog ref={dialog} className="camera" aria-label="Camera" onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className="camera-bar">
        <button type="button" className="camera-btn" onClick={onClose} aria-label="Close camera"><X size={22} /></button>
        {light !== null && (
          <button type="button" className="camera-btn" onClick={switchLight} aria-label="Light" aria-pressed={light}>{light ? <Zap size={22} /> : <ZapOff size={22} />}</button>
        )}
      </div>
      <div className="camera-view">
        <video ref={video} playsInline muted hidden={Boolean(problem)} className={ready ? 'ready' : ''} />
        {!ready && !problem && <p role="status"><span className="spinner" aria-hidden="true" /> Starting the camera</p>}
        {problem && (
          <div className="camera-problem" role="alert">
            <h2>{problem[0]}</h2>
            <p>{problem[1]}</p>
            <Button variant="plain" onClick={() => setAttempt(attempt + 1)}>Try again</Button>
            <button type="button" className="link-btn" onClick={onPhoneCamera}>Use the phone's camera app</button>
          </div>
        )}
      </div>
      <p className="camera-tip">{ready ? 'Hold steady until the date looks sharp' : '\u00a0'}</p>
      <div className="camera-bar">
        <button type="button" className="camera-btn" onClick={onChoose} aria-label="Choose saved photos"><Images size={22} /></button>
        <button type="button" className="shutter" onClick={take} disabled={!ready || taking} aria-label="Take photo" />
        <span className="camera-btn" aria-hidden="true" style={{ visibility: 'hidden' }} />
      </div>
    </dialog>
  );
}
