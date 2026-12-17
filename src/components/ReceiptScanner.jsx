import { useEffect, useRef, useState } from 'react'
import { makeThumbnail, scanReceipt } from '../lib/ocr'
import { rupiah, tanggal } from '../lib/format'
import Icon from './Icons'
import { Button } from './ui'

const MAX_FILE_MB = 25

const CHECK_TEXT = {
  tunai: 'uang tunai dikurangi kembalian',
  barang: 'jumlah harga barang',
  pajak: 'subtotal ditambah pajak/biaya',
}
const MISMATCH_TEXT = {
  tunai: 'Uang tunai dikurangi kembalian',
  pajak: 'Subtotal ditambah pajak/biaya',
}

const GOOD = 'border-emerald-200 bg-emerald-50 text-emerald-800'
const WARN = 'border-amber-200 bg-amber-50 text-amber-900'

// Pesan keyakinan. "Yakin" hanya kalau total lolos hitungan dari angka-angka lain di struk.
// Angka yang sama muncul di beberapa baris TIDAK dihitung: salah baca cenderung terulang.
function describe(result) {
  if (result.mismatch) {
    return {
      tone: WARN,
      icon: 'alert',
      text: `${MISMATCH_TEXT[result.mismatch.kind]} = ${rupiah(result.mismatch.amount)}, tidak sama dengan total yang terbaca. Salah satu angka mungkin salah baca, cek di foto.`,
    }
  }
  if (result.verified) {
    const what = result.checks.map((c) => CHECK_TEXT[c]).filter(Boolean).join(' dan ')
    return { tone: GOOD, icon: 'check', text: `Total cocok dengan ${what}. Tetap lihat sekilas sebelum menyimpan.` }
  }
  if (result.confidence === 'sedang') {
    return {
      tone: WARN,
      icon: 'alert',
      text: 'Belum bisa dicocokkan lewat hitungan, jadi bisa saja salah baca. Cek angkanya langsung di foto.',
    }
  }
  return {
    tone: WARN,
    icon: 'alert',
    text: 'Total tidak ketemu dengan pasti, jadi kolom jumlah dikosongkan. Pilih angka yang benar di bawah atau isi sendiri.',
  }
}

// Foto penuh untuk mencocokkan angka. Ketuk gambar untuk memperbesar.
function PhotoLightbox({ src, onClose }) {
  const [zoomed, setZoomed] = useState(false)
  useEffect(() => {
    // Fase capture + stopPropagation: Esc hanya menutup foto, bukan form di belakangnya
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  return (
    <div role="dialog" aria-modal="true" aria-label="Foto struk" className="fade-in fixed inset-0 z-[80] flex flex-col bg-black/90">
      <div className="flex items-center justify-between gap-3 p-3 text-white">
        <p className="text-sm">Ketuk foto untuk {zoomed ? 'memperkecil' : 'memperbesar'}</p>
        <button type="button" onClick={onClose} aria-label="Tutup foto" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-white/15 hover:bg-white/25">
          <Icon name="close" className="h-5 w-5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-3 pb-6">
        <img
          src={src}
          alt="Foto struk ukuran penuh"
          onClick={() => setZoomed(!zoomed)}
          className={`mx-auto cursor-zoom-in rounded-lg ${zoomed ? 'w-[260%] max-w-none cursor-zoom-out' : 'max-h-full max-w-full object-contain'}`}
        />
      </div>
    </div>
  )
}

function friendlyError(err) {
  console.error('Scan struk gagal:', err)
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'Tidak ada internet. Scan pertama butuh internet untuk mengunduh data bahasa; setelah itu tersimpan di HP.'
  }
  return 'Struk gagal dibaca. Coba foto ulang: cahaya cukup, struk rata, dan memenuhi layar.'
}

// Tombol "Scan struk" + layar hasil. Tidak menyimpan apa pun: hasil dikirim ke form
// lewat onResult dan pengguna tetap memeriksa lalu menekan Simpan sendiri.
export default function ReceiptScanner({ amount, onResult, onPick }) {
  const [state, setState] = useState({ phase: 'idle' })
  const [lightbox, setLightbox] = useState(false)
  const inputRef = useRef(null)
  const abortRef = useRef(null)
  const photoUrlRef = useRef(null)
  // Pemindaian berjalan beberapa detik; hasilnya harus dikirim ke versi form TERBARU
  // (mis. daftar kategori yang baru selesai dimuat), bukan versi saat foto dipilih.
  const onResultRef = useRef(onResult)
  useEffect(() => { onResultRef.current = onResult })

  useEffect(() => () => {
    abortRef.current?.abort()
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current)
  }, [])

  async function handleFile(e) {
    const file = e.target.files?.[0]
    e.target.value = '' // supaya foto yang sama bisa dipilih lagi
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setState({ phase: 'error', message: 'Pilih file foto (JPG atau PNG).' })
      return
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setState({ phase: 'error', message: `Foto terlalu besar (maksimal ${MAX_FILE_MB} MB).` })
      return
    }

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current)
    photoUrlRef.current = URL.createObjectURL(file) // hanya di memori perangkat, tidak diunggah
    setLightbox(false)
    const thumb = await makeThumbnail(file).catch(() => null)
    setState({ phase: 'working', thumb, label: 'Menyiapkan foto', percent: 3 })
    try {
      const { text, parsed: result } = await scanReceipt(file, {
        signal: controller.signal,
        onProgress: ({ label, percent }) =>
          setState((s) => (s.phase === 'working' ? { ...s, label, percent } : s)),
      })
      setState({ phase: 'done', thumb, result, text })
      onResultRef.current(result)
    } catch (err) {
      if (err?.name === 'AbortError') setState({ phase: 'idle' })
      else setState({ phase: 'error', message: friendlyError(err) })
    }
  }

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      aria-label="Foto struk"
      data-testid="receipt-input"
      className="sr-only"
      onChange={handleFile}
    />
  )

  if (state.phase === 'working') {
    return (
      <div className="page-in flex gap-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-3" aria-live="polite">
        <div className="relative h-24 w-[4.5rem] shrink-0 overflow-hidden rounded-lg bg-slate-200">
          {state.thumb && <img src={state.thumb} alt="" className="h-full w-full object-cover opacity-80" />}
          <span className="scan-line" aria-hidden="true" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
          <p className="text-sm font-semibold text-ink">{state.label}…</p>
          <div
            role="progressbar"
            aria-label="Kemajuan scan"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={state.percent}
            className="h-2 overflow-hidden rounded-full bg-slate-200"
          >
            <div className="h-full rounded-full bg-brand-600 transition-[width] duration-300" style={{ width: `${state.percent}%` }} />
          </div>
          <p className="text-xs text-slate-500">Foto diproses di HP kamu, tidak diunggah ke mana pun.</p>
          <Button variant="link" className="self-start text-sm" onClick={() => abortRef.current?.abort()}>Batal</Button>
        </div>
      </div>
    )
  }

  if (state.phase === 'done') {
    const { result, thumb, text } = state
    const level = describe(result)
    return (
      <div className="page-in space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-3" aria-live="polite">
        {input}
        <div className="flex gap-3">
          {thumb && (
            <button type="button" onClick={() => setLightbox(true)} aria-label="Perbesar foto struk" className="group relative h-24 w-[4.5rem] shrink-0 cursor-zoom-in overflow-hidden rounded-lg border border-slate-200">
              <img src={thumb} alt="" className="h-full w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[10px] font-semibold text-white">Perbesar</span>
            </button>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-500">Hasil scan</p>
            <p className="truncate font-bold text-ink">{result.merchant ?? 'Nama toko tidak terbaca'}</p>
            <p className="text-sm text-slate-600">{result.date ? tanggal(result.date) : 'Tanggal tidak terbaca, dipakai hari ini'}</p>
            <p className="mt-1 text-lg font-extrabold text-ink">{amount ? rupiah(amount) : 'Total belum dipilih'}</p>
          </div>
        </div>

        <p className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${level.tone}`}>
          <Icon name={level.icon} className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{level.text}</span>
        </p>

        {result.candidates.length > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-600">
              {result.confidence === 'rendah' ? 'Mana totalnya?' : 'Bukan itu? Pilih angka yang benar:'}
            </p>
            <div className="flex flex-wrap gap-2">
              {result.candidates.map((c) => {
                const selected = Number(amount) === c.amount
                return (
                  <button
                    key={c.amount}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onPick(c.amount)}
                    className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm font-semibold transition active:scale-95 ${selected ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-surface text-slate-700 hover:border-brand-300'}`}
                  >
                    {rupiah(c.amount)}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-slate-600">Lihat teks yang terbaca</summary>
          <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-surface p-2.5 text-xs whitespace-pre-wrap text-slate-600">{text.trim() || '(tidak ada teks terbaca)'}</pre>
        </details>

        <Button variant="secondary" className="w-full" onClick={() => inputRef.current?.click()}>
          <span className="inline-flex items-center justify-center gap-1.5"><Icon name="scan" className="h-4 w-4" />Scan ulang</span>
        </Button>
        {lightbox && photoUrlRef.current && <PhotoLightbox src={photoUrlRef.current} onClose={() => setLightbox(false)} />}
      </div>
    )
  }

  return (
    <div>
      {input}
      {state.phase === 'error' && (
        <p role="alert" className="page-in mb-2 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.message}</span>
        </p>
      )}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50 p-3 text-left transition hover:border-brand-500 active:scale-[0.99]"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
          <Icon name="scan" className="h-6 w-6" />
        </span>
        <span className="min-w-0">
          <span className="block font-bold text-ink">Scan struk</span>
          <span className="block text-sm text-slate-600">Foto struk, lalu total dan tanggal terisi otomatis</span>
        </span>
      </button>
    </div>
  )
}
