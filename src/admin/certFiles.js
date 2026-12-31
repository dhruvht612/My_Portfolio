import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { originalOf, previewPath, sniff } from './certData'
import { safeName, uploadToBucket } from '../lib/admin/storage'
import { fileName, MAX_MB } from './profileData'

const BUCKET = 'cert-images'
const LONGEST = 2000 /* px: sharp when zoomed, still small as WebP */
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'application/pdf': '.pdf' }
export const ACCEPT = 'image/png,image/jpeg,application/pdf'

const fit = (w, h, max) => max / Math.max(w, h)
function canvasOf(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w)
  canvas.height = Math.round(h)
  return canvas
}

async function drawPdf(bytes) {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc
  const task = pdfjs.getDocument({ data: bytes })
  try {
    const page = await (await task.promise).getPage(1)
    const { width, height } = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: fit(width, height, LONGEST) })
    const canvas = canvasOf(viewport.width, viewport.height)
    await page.render({ canvas, viewport }).promise
    return canvas
  } catch (e) {
    throw new Error(e.name === 'PasswordException' ? 'That PDF is locked with a password. Save an unlocked copy and add that.' : 'That PDF could not be opened. It may be damaged.')
  } finally {
    task.destroy()
  }
}

async function drawImage(blob) {
  const img = await createImageBitmap(blob).catch(() => { throw new Error('That picture could not be opened. It may be damaged.') })
  const scale = Math.min(1, fit(img.width, img.height, LONGEST))
  const canvas = canvasOf(img.width * scale, img.height * scale)
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  img.close()
  return canvas
}

/** Stores the original and a picture of it. Returns the picture's address, which goes on the record.
    ponytail: replaced files stay in storage so undo works; add a clean-up if space ever matters. */
export async function storeCertificate(file) {
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`Choose a file under ${MAX_MB} MB.`)
  const bytes = await file.arrayBuffer()
  const type = sniff(bytes)
  if (!type) throw new Error('Choose a JPG, PNG or PDF.')
  const original = new Blob([bytes], { type })
  /* PDF.js takes the buffer over, so it gets a copy. */
  const canvas = type === 'application/pdf' ? await drawPdf(bytes.slice(0)) : await drawImage(original)
  const preview = await new Promise((done) => canvas.toBlob(done, 'image/webp', 0.88))
  if (!preview) throw new Error('A preview could not be made from that file.')
  const base = file.name.replace(/\.[^.]*$/, '') || 'certificate'
  const path = `${crypto.randomUUID()}/${safeName(base + EXT[type])}`
  await uploadToBucket(BUCKET, original, { path })
  return (await uploadToBucket(BUCKET, preview, { path: previewPath(path) })).publicUrl
}

export const originalName = (image) => fileName(originalOf(image))

/** Storage sends a file to save, under its own name, when asked with ?download. Other sites are just opened. */
export const downloadUrl = (image) => {
  const url = originalOf(image)
  return url.includes('/storage/v1/object/public/') ? `${url}?download=${encodeURIComponent(originalName(image))}` : url
}
