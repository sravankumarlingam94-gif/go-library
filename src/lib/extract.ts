// Reads an uploaded letter (PDF or photo) entirely in the browser and suggests register fields.
// Nothing is sent to any external service: PDF text is read with PDF.js and scanned pages / photos
// are recognised with Tesseract running locally (English + Telugu).
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export type Progress = (msg: string, pct?: number, page?: number, of?: number) => void
export type Extracted = { text: string; pages: number; ocr: boolean }

const MAX_PAGES = 60

// The OCR engine and language data are served from this site (public/ocr), so no letter
// content and no request leaves for any third-party server.
const ocrBase = () => new URL('ocr/', location.href).href
async function makeWorker(langs: string[], progress: Progress) {
  const { createWorker } = await import('tesseract.js')
  return createWorker(langs, 1, {
    workerPath: ocrBase() + 'worker.min.js', corePath: ocrBase(), langPath: ocrBase(), gzip: true,
    logger: (m: { status: string; progress: number }) => { if (m.status === 'recognizing text') progress('ocrRun', Math.round(m.progress * 100)) },
  })
}
const latinWords = (t: string) => (t.match(/[A-Za-z]{3,}/g) || []).length
const teluguChars = (t: string) => (t.match(/[\u0C00-\u0C7F]/g) || []).length

/** One English worker for the whole document; a Telugu+English worker is started only for pages that need it. */
class Reader {
  private eng: Awaited<ReturnType<typeof makeWorker>> | null = null
  private tel: Awaited<ReturnType<typeof makeWorker>> | null = null
  constructor(private progress: Progress) {}
  async page(c: HTMLCanvasElement): Promise<string> {
    if (!this.eng) { this.progress('ocrLoad', 0); this.eng = await makeWorker(['eng'], () => {}) }
    const a = (await this.eng.recognize(c)).data.text
    if (latinWords(a) >= 25) return a
    // Little English found: the page may be in Telugu.
    if (!this.tel) { this.progress('ocrLoad', 0); this.tel = await makeWorker(['tel', 'eng'], () => {}) }
    const b = (await this.tel.recognize(c)).data.text
    return teluguChars(b) > 60 ? b : a
  }
  async done() { await this.eng?.terminate(); await this.tel?.terminate() }
}
async function ocrCanvases(canvases: HTMLCanvasElement[], progress: Progress): Promise<string> {
  const r = new Reader(progress); const out: string[] = []
  try { for (let i = 0; i < canvases.length; i++) { progress('ocrPage', undefined, i + 1, canvases.length); out.push(await r.page(canvases[i])) } } finally { await r.done() }
  return out.join('\n\f\n')
}

function imageToCanvas(file: Blob, maxSide = 2400): Promise<HTMLCanvasElement> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file); const img = new Image()
    img.onload = () => {
      const s = Math.min(1, maxSide / Math.max(img.width, img.height))
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s)
      const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url); res(c)
    }
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('This image format cannot be read. Please use JPG, PNG or PDF.')) }
    img.src = url
  })
}

/** Photos are stored as JPEG (smaller, and accepted by the document store). */
export async function normaliseImage(file: File): Promise<File> {
  const c = await imageToCanvas(file)
  const blob: Blob = await new Promise((r, j) => c.toBlob(b => (b ? r(b) : j(new Error('Image conversion failed'))), 'image/jpeg', 0.85))
  const base = (file.name || 'letter').replace(/\.[^.]+$/, '')
  return new File([blob], base + '.jpg', { type: 'image/jpeg' })
}

async function pageText(pg: Awaited<ReturnType<Awaited<ReturnType<typeof pdfjs.getDocument>['promise']>['getPage']>>): Promise<string> {
  const tc = await pg.getTextContent(); let text = ''
  // Rebuild lines from positioned text pieces: group by baseline, order left to right, keep word gaps.
  const items = (tc.items as { str: string; transform: number[]; width: number }[]).filter(it => it.str !== undefined)
  const rows: { y: number; parts: { x: number; w: number; s: string }[] }[] = []
  for (const it of items) {
    const y = it.transform[5], x = it.transform[4]
    let r = rows.find(r => Math.abs(r.y - y) < 3)
    if (!r) { r = { y, parts: [] }; rows.push(r) }
    r.parts.push({ x, w: it.width || 0, s: it.str })
  }
  rows.sort((a, b) => b.y - a.y)
  for (const r of rows) {
    r.parts.sort((a, b) => a.x - b.x); let line = '', end = -1e9
    for (const p of r.parts) { if (line && p.x - end > 1.5 && !line.endsWith(' ') && !p.s.startsWith(' ')) line += ' '; line += p.s; end = p.x + p.w }
    if (line.trim()) text += line.trimEnd() + '\n'
  }
  return text
}

export async function extractFile(file: File, progress: Progress): Promise<Extracted> {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    progress('reading')
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
    const n = Math.min(doc.numPages, MAX_PAGES)
    const pages: string[] = []; let ocrUsed = false
    const reader = new Reader(progress)
    try {
      for (let i = 1; i <= n; i++) {
        progress('ocrPage', undefined, i, n)
        const pg = await doc.getPage(i)
        let text = await pageText(pg)
        // A page with little real text (a scan, or only a header stamp) is read from its image.
        if ((text.match(/[A-Za-z]{3,}/g) || []).length < 30 && (text.match(/[\u0C00-\u0C7F]/g) || []).length < 60) {
          const vp = pg.getViewport({ scale: 2.5 })
          const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height
          await pg.render({ canvasContext: c.getContext('2d')!, viewport: vp }).promise
          const o = await reader.page(c); c.width = c.height = 0
          if (o.replace(/\s/g, '').length > text.replace(/\s/g, '').length) { text = o; ocrUsed = true }
        }
        pages.push(text)
      }
    } finally { await reader.done() }
    const note = doc.numPages > n ? `\n\f\n[Only the first ${n} of ${doc.numPages} pages were read.]` : ''
    return { text: pages.join('\n\f\n') + note, pages: doc.numPages, ocr: ocrUsed }
  }
  progress('reading')
  const c = await imageToCanvas(file)
  return { text: await ocrCanvases([c], progress), pages: 1, ocr: true }
}

export { findDate, suggestFields } from './parse'
export type { Suggest } from './parse'

export async function sha256(file: Blob): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer())
  if (globalThis.crypto?.subtle) {
    const h = await crypto.subtle.digest('SHA-256', buf)
    return Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, '0')).join('')
  }
  return sha256js(buf)
}
// Plain SHA-256 for browsers that hide crypto.subtle (pages opened without https).
function sha256js(m: Uint8Array): string {
  const K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2])
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19])
  const l = m.length, n = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(n); b.set(m); b[l] = 0x80
  const dv = new DataView(b.buffer); dv.setUint32(n - 4, l * 8 >>> 0); dv.setUint32(n - 8, Math.floor(l / 0x20000000))
  const w = new Uint32Array(64), r = (x: number, k: number) => (x >>> k) | (x << (32 - k))
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4)
    for (let i = 16; i < 64; i++) { const a = w[i - 15], c = w[i - 2]; w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(c, 17) ^ r(c, 19) ^ (c >>> 10))) | 0 }
    let [a, bb, c, d, e, f, g, h] = H
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0
    }
    H[0] += a; H[1] += bb; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h
  }
  return Array.from(H).map(x => x.toString(16).padStart(8, '0')).join('')
}
