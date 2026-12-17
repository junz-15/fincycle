// Membaca teks dari foto struk langsung di perangkat (tanpa mengirim foto ke server mana pun).
// Pustaka OCR (tesseract.js) dimuat hanya saat pertama kali dipakai supaya aplikasi tetap ringan,
// dan semua file pendukungnya dilayani dari situs sendiri (/ocr), bukan dari CDN.

import { parseReceipt } from './receipt'

const MAX_SIDE = 2400 // sisi terpanjang; lebih besar hanya memperlambat
const MIN_SIDE = 1400 // foto kecil diperbesar supaya huruf cukup tinggi

async function loadBitmap(file) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      // Safari lama: jatuh ke <img>
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Foto struk biasanya punya bayangan, pencahayaan tidak rata, dan kontras rendah. Langkah ini:
// 1) menyesuaikan ukuran, 2) membuat abu-abu, 3) membagi dengan "warna kertas" lokal
// (menghilangkan bayangan), 4) meregangkan kontras.
export async function prepareImage(file, { minSide = MIN_SIDE, maxScale = 2 } = {}) {
  const bitmap = await loadBitmap(file)
  const w0 = bitmap.width
  const h0 = bitmap.height
  const longest = Math.max(w0, h0)
  const scale = longest > MAX_SIDE ? MAX_SIDE / longest : longest < minSide ? Math.min(minSide / longest, maxScale) : 1
  const w = Math.max(1, Math.round(w0 * scale))
  const h = Math.max(1, Math.round(h0 * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close?.()

  const img = ctx.getImageData(0, 0, w, h)
  const px = img.data
  const gray = new Uint8ClampedArray(w * h)
  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    gray[j] = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8
  }

  // Perkiraan kecerahan latar: perkecil banyak, lalu perbesar lagi dengan interpolasi halus
  const bw = Math.max(1, Math.round(w / 24))
  const bh = Math.max(1, Math.round(h / 24))
  const small = document.createElement('canvas')
  small.width = bw
  small.height = bh
  const sctx = small.getContext('2d', { willReadFrequently: true })
  const grayCanvas = document.createElement('canvas')
  grayCanvas.width = w
  grayCanvas.height = h
  const gctx = grayCanvas.getContext('2d')
  const gimg = gctx.createImageData(w, h)
  for (let j = 0, i = 0; j < gray.length; j++, i += 4) {
    gimg.data[i] = gimg.data[i + 1] = gimg.data[i + 2] = gray[j]
    gimg.data[i + 3] = 255
  }
  gctx.putImageData(gimg, 0, 0)
  sctx.imageSmoothingQuality = 'high'
  sctx.drawImage(grayCanvas, 0, 0, bw, bh)
  const bgCanvas = document.createElement('canvas')
  bgCanvas.width = w
  bgCanvas.height = h
  const bctx = bgCanvas.getContext('2d', { willReadFrequently: true })
  bctx.imageSmoothingEnabled = true
  bctx.imageSmoothingQuality = 'high'
  bctx.drawImage(small, 0, 0, w, h)
  const bg = bctx.getImageData(0, 0, w, h).data

  const flat = new Uint8ClampedArray(w * h)
  const hist = new Uint32Array(256)
  for (let j = 0, i = 0; j < flat.length; j++, i += 4) {
    // Latar dianggap sedikit lebih terang dari rata-rata lokal (teks gelap menurunkan rata-rata)
    const paper = Math.max(40, Math.min(255, bg[i] * 1.08))
    const v = Math.min(255, (gray[j] * 255) / paper)
    flat[j] = v
    hist[flat[j]]++
  }

  // Regangkan kontras antara persentil 1 dan 99
  const total = flat.length
  let acc = 0
  let lo = 0
  let hi = 255
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= total * 0.01) { lo = v; break } }
  acc = 0
  for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= total * 0.01) { hi = v; break } }
  const range = Math.max(1, hi - lo)
  for (let j = 0, i = 0; j < flat.length; j++, i += 4) {
    const v = Math.max(0, Math.min(255, ((flat[j] - lo) * 255) / range))
    px[i] = px[i + 1] = px[i + 2] = v
    px[i + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

// Pratinjau kecil untuk ditampilkan di layar hasil (bukan untuk OCR)
export async function makeThumbnail(file, max = 360) {
  const bitmap = await loadBitmap(file)
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  return canvas.toDataURL('image/jpeg', 0.8)
}

const STATUS_TEXT = {
  'loading tesseract core': 'Menyiapkan pembaca struk',
  'initializing tesseract': 'Menyiapkan pembaca struk',
  'loading language traineddata': 'Mengunduh data bahasa (sekali saja)',
  'initializing api': 'Menyiapkan pembaca struk',
  'recognizing text': 'Membaca struk',
}

// Percobaan pertama cukup untuk kebanyakan foto. Kalau total/tanggal tidak ketemu,
// diulang sekali dengan foto diperbesar (membantu struk pudar atau foto beresolusi rendah).
const ATTEMPTS = [
  { minSide: MIN_SIDE, maxScale: 2, from: 45, to: 88, label: 'Membaca struk' },
  { minSide: 2000, maxScale: 3, from: 88, to: 99, label: 'Mencoba membaca lebih teliti' },
]

const LEVEL = { rendah: 0, sedang: 1, tinggi: 2 }
// Percobaan dianggap cukup hanya kalau total sudah cocok dengan bagian lain struk dan tanggal ketemu
const quality = (p) => (p.total ? 4 : 0) + (p.verified ? 3 : 0) + LEVEL[p.confidence] + (p.date ? 1 : 0)
const isGood = (p) => p.verified && Boolean(p.date)

const MIN_WORD_CONFIDENCE = 50

function flattenLines(data) {
  const out = []
  for (const block of data.blocks ?? []) {
    for (const paragraph of block.paragraphs ?? []) {
      for (const line of paragraph.lines ?? []) {
        const text = (line.text ?? '').trim()
        if (!text) continue
        // "clean": tanpa kata yang pembacanya ragu (biasanya noise di tepi struk)
        const words = line.words ?? []
        const clean = words.length
          ? words.filter((w) => (w.confidence ?? 100) >= MIN_WORD_CONFIDENCE).map((w) => w.text).join(' ')
          : text
        out.push({ text, clean })
      }
    }
  }
  // Kalau struktur blok tidak tersedia, pakai teks polos
  return out.length ? out : String(data.text ?? '').split(/\r?\n/).map((text) => ({ text, clean: text }))
}

const cancelled = () => new DOMException('Dibatalkan', 'AbortError')

// Janji yang langsung gagal begitu `signal` dibatalkan, walau pekerjaan di baliknya masih menggantung
// (misalnya pembaca masih diunduh lewat jaringan lambat).
function raceAbort(promise, signal) {
  if (!signal) return promise
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(cancelled())
    const onAbort = () => reject(cancelled())
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
  })
}

// Satu pemindaian utuh: foto -> teks -> total/tanggal/toko.
// `onProgress({ label, percent })`; `signal` untuk membatalkan kapan saja.
export async function scanReceipt(file, { onProgress, signal } = {}) {
  const report = (label, percent) => onProgress?.({ label, percent: Math.round(percent) })
  report('Menyiapkan foto', 3)
  const firstCanvas = await prepareImage(file, ATTEMPTS[0])
  if (signal?.aborted) throw cancelled()

  const { createWorker, PSM } = await raceAbort(import('tesseract.js'), signal)
  const base = new URL('/ocr', window.location.origin).href

  let attempt = ATTEMPTS[0]
  const creating = createWorker('ind', 1, {
    workerPath: `${base}/worker.min.js`,
    corePath: base,
    langPath: base,
    logger: (m) => {
      const label = STATUS_TEXT[m.status]
      if (!label) return
      const p = Math.max(0, Math.min(1, m.progress ?? 0))
      if (m.status === 'recognizing text') report(attempt.label, attempt.from + p * (attempt.to - attempt.from))
      else report(label, 5 + p * 40)
    },
  })
  // Pembaca yang baru selesai disiapkan SETELAH dibatalkan tetap harus dimatikan (hindari kebocoran memori)
  const stop = () => creating.then((w) => w.terminate()).catch(() => {})
  signal?.addEventListener('abort', stop, { once: true })

  try {
    const worker = await raceAbort(creating, signal)
    await raceAbort(worker.setParameters({
      // Hasil uji: mode blok jauh lebih andal daripada "satu kolom" untuk struk
      // (struk punya kolom nama barang dan kolom harga yang berjauhan).
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      preserve_interword_spaces: '1', // jaga jarak antara nama barang dan harga
      user_defined_dpi: '300',
    }), signal)

    let best = null
    for (let i = 0; i < ATTEMPTS.length; i++) {
      attempt = ATTEMPTS[i]
      const canvas = i === 0 ? firstCanvas : await prepareImage(file, attempt)
      const { data } = await raceAbort(worker.recognize(canvas, {}, { text: true, blocks: true }), signal)
      const parsed = parseReceipt(flattenLines(data))
      const result = { text: data.text ?? '', parsed }
      if (!best || quality(parsed) > quality(best.parsed)) best = result
      if (isGood(best.parsed)) break
    }
    report('Selesai', 100)
    return best
  } finally {
    signal?.removeEventListener('abort', stop)
    // Tanpa await: kalau pembaca masih menggantung, jangan menahan pembatalan
    void stop()
  }
}
