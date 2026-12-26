import { LIMITS } from '../lib/constants'
import { http, IS_DEMO } from './client'

/** Draws a photo smaller. Browsers that can't make WebP (Safari) get a JPEG instead of a huge PNG. */
async function draw(file, max, quality) {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k)
  c.height = Math.round(bmp.height * k)
  const g = c.getContext('2d')
  g.fillStyle = '#fff' // JPEG has no transparency
  g.fillRect(0, 0, c.width, c.height)
  g.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  const make = (type) => new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('encode'))), type, quality))
  const webp = await make('image/webp')
  return webp.type === 'image/webp' ? webp : make('image/jpeg')
}
/** Shrinks photos before the upload, so a 6 MB phone photo still fits the limit and goes fast on hostel Wi-Fi. */
async function compress(file) {
  for (const [max, quality] of IS_DEMO ? [[900, 0.7]] : [[1920, 0.82], [1600, 0.7], [1280, 0.6]]) {
    const blob = await draw(file, max, quality)
    if (blob.size <= LIMITS.photoMB * 1048576) return blob
  }
  throw new Error(`is still over ${LIMITS.photoMB} MB after shrinking. Choose another photo.`)
}

const toDataUrl = (blob) =>
  new Promise((ok, fail) => {
    const r = new FileReader()
    r.onload = () => ok(r.result)
    r.onerror = fail
    r.readAsDataURL(blob)
  })

/**
 * Uploads one photo or video and returns its public URL.
 * Real API: POST /uploads/presign -> { uploadUrl, publicUrl }, then PUT the file straight to R2.
 */
export async function uploadFile(file, folder) {
  const isVideo = file.type.startsWith('video/')
  const blob = isVideo ? file : await compress(file)
  // Demo mode: photos are kept in this browser, videos only until the page is reloaded.
  if (IS_DEMO) return isVideo ? URL.createObjectURL(blob) : toDataUrl(blob)

  const { data } = await http.post('/uploads/presign', { folder, contentType: blob.type, size: blob.size })
  const res = await fetch(data.uploadUrl, { method: 'PUT', body: blob, headers: { 'Content-Type': blob.type } })
  if (!res.ok) throw new Error('upload')
  return data.publicUrl
}
