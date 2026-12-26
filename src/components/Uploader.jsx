import { useRef, useState } from 'react'
import { ImagePlus, Video, X } from 'lucide-react'
import { uploadFile } from '../api/upload'
import { LIMITS } from '../lib/constants'
import { cx, IconButton, Photo } from './ui'

/** Photos (up to 8) plus one optional video. The first photo is the cover. */
export default function Uploader({ photos, video, onChange, folder, error }) {
  const input = useRef(null)
  const clip = useRef(null)
  const latest = useRef({ photos, video })
  latest.current = { photos, video }
  const [busy, setBusy] = useState(0)
  const [note, setNote] = useState('')
  const [over, setOver] = useState(false)

  const add = async (files) => {
    const problems = []
    let room = LIMITS.photos - photos.length
    let hasVideo = !!video
    const ok = [...files].filter((f) => {
      const isVideo = f.type.startsWith('video/')
      if (!isVideo && !/^image\/(jpeg|png|webp|avif)$/.test(f.type)) return problems.push(`${f.name} isn't a JPG, PNG, WebP or video.`) && false
      // Photos are made smaller before the upload, videos can't be.
      if (isVideo && f.size > LIMITS.videoMB * 1048576) return problems.push(`${f.name} is ${(f.size / 1048576).toFixed(1)} MB. Videos can be up to ${LIMITS.videoMB} MB, so trim it or record at a lower quality.`) && false
      if (f.size > 40 * 1048576) return problems.push(`${f.name} is too large.`) && false
      if (isVideo) { if (hasVideo) return problems.push('Only one video per listing.') && false; hasVideo = true; return true }
      if (room-- <= 0) return problems.push(`You can add up to ${LIMITS.photos} photos.`) && false
      return true
    })
    setNote([...new Set(problems)].join(' '))
    setBusy((n) => n + ok.length)
    for (const f of ok) {
      try {
        const url = await uploadFile(f, folder)
        const cur = latest.current
        const next = f.type.startsWith('video/') ? { ...cur, video: url } : { ...cur, photos: [...cur.photos, url] }
        latest.current = next
        onChange(next)
      } catch (e) {
        const why = `${f.name} ${e.message.startsWith('is still') ? e.message : "didn't upload. Try adding it again."}`
        setNote((n) => (n ? `${n} ${why}` : why))
      }
      setBusy((n) => n - 1)
    }
  }
  const tile = 'relative aspect-square overflow-hidden rounded-control'
  return (
    <div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="sr-only" tabIndex={-1} aria-label="Choose photos" onChange={(e) => { add(e.target.files); e.target.value = '' }} />
      <input ref={clip} type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" tabIndex={-1} aria-label="Choose a video" onChange={(e) => { add(e.target.files); e.target.value = '' }} />
      <div onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files) }} className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {photos.map((src, i) => (
          <div key={src} className={cx(tile, 'pop')}>
            <Photo src={src} alt={`Photo ${i + 1}`} width={200} className="size-full" />
            {i === 0 ? <span className="absolute bottom-2 left-2 rounded-full bg-white px-2.5 py-1 text-xs font-semibold">Cover</span>
              : <button type="button" onClick={() => onChange({ photos: [src, ...photos.filter((p) => p !== src)], video })} className="absolute bottom-2 left-2 rounded-full bg-ink/75 px-2.5 py-1 text-xs font-semibold text-white hover:bg-ink">Make cover</button>}
            <IconButton label={`Remove photo ${i + 1}`} onClick={() => onChange({ photos: photos.filter((p) => p !== src), video })} className="absolute right-1 top-1 !size-9 bg-white"><X size={17} /></IconButton>
          </div>
        ))}
        {video && <div className={cx(tile, 'pop bg-ink')}><video src={video} muted playsInline className="size-full object-cover" /><IconButton label="Remove video" onClick={() => onChange({ photos, video: null })} className="absolute right-1 top-1 !size-9 bg-white"><X size={17} /></IconButton></div>}
        {[...Array(busy)].map((_, i) => <div key={i} className={cx(tile, 'skeleton')} aria-label="Uploading" />)}
        {photos.length < LIMITS.photos && (
          <button type="button" onClick={() => input.current.click()} className={cx(tile, 'flex flex-col items-center justify-center gap-2 border border-dashed text-sm font-medium transition-colors hover:border-ink hover:bg-soft', over ? 'border-ink bg-sun-soft' : error ? 'border-bad' : 'border-ink-3')}>
            <ImagePlus size={24} aria-hidden />Add photos
          </button>
        )}
        {!video && (
          <button type="button" onClick={() => clip.current.click()} className={cx(tile, 'flex flex-col items-center justify-center gap-2 border border-dashed border-ink-3 text-sm font-medium transition-colors hover:border-ink hover:bg-soft')}>
            <Video size={24} aria-hidden />Add a video
          </button>
        )}
      </div>
      <p className={cx('mt-2 text-xs', note || error ? 'text-bad' : 'text-ink-2')} role={note || error ? 'alert' : undefined}>{note || error || `Up to ${LIMITS.photos} photos and 1 video of up to ${LIMITS.videoMB} MB. Large photos are made smaller for you.`}</p>
    </div>
  )
}
