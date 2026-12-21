// Membaca kalimat pendek menjadi satu transaksi: "beli jajan 5.000 pakai gopay".
// Murni fungsi teks (tanpa DOM, tanpa AI, tanpa jaringan), jadi bisa diuji di Node.
//
// Prinsip: tebakan harus MUDAH DIKOREKSI. Fungsi ini selalu mengembalikan juga alasan tiap tebakan
// (kata yang memicu jenis, kata yang memicu tanggal) supaya antarmuka bisa memperlihatkannya.

import { parseAmountToken } from './receipt.js'

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, jun: 6, jul: 7, agu: 8, sep: 9, okt: 10, nov: 11, des: 12 }
const MONTH_RE = 'jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|apr(?:il)?|mei|jun(?:i)?|jul(?:i)?|agu(?:stus)?|sep(?:t(?:ember)?)?|okt(?:ober)?|nov(?:ember)?|des(?:ember)?'
const MULTIPLIER = { rb: 1e3, ribu: 1e3, k: 1e3, jt: 1e6, juta: 1e6 }

const pad = (n) => String(n).padStart(2, '0')
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

// ---------- metode bayar ----------
const METHODS = [
  [/go-?pay|gojek\s*pay/, 'GoPay'],
  [/ovo/, 'OVO'],
  [/shopee\s*pay|spay/, 'ShopeePay'],
  [/link\s*aja/, 'LinkAja'],
  [/qris/, 'QRIS'],
  [/tunai|cash/, 'Tunai'],
]
// Yang ini hanya dianggap metode bayar kalau didahului "pakai/via/lewat":
// "dana" juga kata biasa ("dana darurat"), dan nama bank bisa bagian dari judul ("cicilan bca").
const METHODS_NEED_CONNECTOR = [
  [/dana/, 'DANA'],
  [/debit/, 'Debit'],
  [/kartu\s*kredit|kredit/, 'Kartu kredit'],
  [/bca/, 'BCA'],
  [/bni/, 'BNI'],
  [/bri/, 'BRI'],
  [/mandiri/, 'Mandiri'],
  [/jago/, 'Jago'],
  [/seabank/, 'SeaBank'],
  [/blu/, 'blu'],
  [/flip/, 'Flip'],
]
const CONNECTOR = '(?:pakai|pake|pakek|pk|via|lewat|dengan|menggunakan)'

function extractMethod(text) {
  for (const [re, name] of METHODS) {
    const m = new RegExp(`(?:${CONNECTOR}\\s+)?\\b(?:${re.source})\\b`, 'i').exec(text)
    if (m) return { name, start: m.index, end: m.index + m[0].length }
  }
  for (const [re, name] of METHODS_NEED_CONNECTOR) {
    const m = new RegExp(`${CONNECTOR}\\s+(?:${re.source})\\b`, 'i').exec(text)
    if (m) return { name, start: m.index, end: m.index + m[0].length }
  }
  return null
}

// ---------- tanggal ----------
function resolveDay(day, month, year, now) {
  // Tanggal tanpa bulan/tahun diartikan yang TERDEKAT di masa lalu (transaksi sudah terjadi)
  const t = dayStart(now)
  const build = (y, mth) => {
    const d = new Date(y, mth - 1, day)
    return d.getMonth() === mth - 1 && d.getDate() === day ? d : null
  }
  if (year) {
    const y = year < 100 ? 2000 + year : year
    const d = build(y, month)
    return d && d <= t ? d : null
  }
  if (month) {
    let d = build(t.getFullYear(), month)
    if (d && d > t) d = build(t.getFullYear() - 1, month)
    return d
  }
  let y = t.getFullYear()
  let m = t.getMonth() + 1
  for (let i = 0; i < 12; i++) {
    const d = build(y, m)
    if (d && d <= t) return d
    m -= 1
    if (m === 0) { m = 12; y -= 1 }
  }
  return null
}

function extractDate(text, now) {
  const t = dayStart(now)
  const shift = (n) => new Date(t.getFullYear(), t.getMonth(), t.getDate() - n)
  const rules = [
    [/\b(?:kemarin\s+lusa|lusa\s+kemarin)\b/i, () => shift(2)],
    [/\b(?:kemarin(?:\s+(?:pagi|siang|sore|malam))?|semalam|tadi\s+malam)\b/i, () => shift(1)],
    [/\b(\d{1,2})\s*hari\s*(?:yang\s*)?lalu\b/i, (m) => shift(Number(m[1]))],
    [/\b(?:seminggu|minggu)\s+lalu\b/i, () => shift(7)],
    [/\b(?:hari\s+ini|tadi\s+(?:pagi|siang|sore)|(?:pagi|siang|sore|malam)\s+ini|barusan|baru\s+saja|tadi)\b/i, () => shift(0)],
    [new RegExp(`\\b(\\d{1,2})\\s*(${MONTH_RE})\\b(?:\\s*(\\d{4}))?`, 'i'), (m) =>
      resolveDay(Number(m[1]), MONTHS[m[2].slice(0, 3).toLowerCase()], m[3] ? Number(m[3]) : null, now)],
    [/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2}|\d{4}))?\b/, (m) =>
      resolveDay(Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : null, now)],
    [/\b(?:tgl\.?|tanggal)\s*(\d{1,2})\b/i, (m) => resolveDay(Number(m[1]), null, null, now)],
  ]
  for (const [re, make] of rules) {
    const m = re.exec(text)
    if (!m) continue
    const date = make(m)
    if (date) return { iso: iso(date), label: m[0].trim(), start: m.index, end: m.index + m[0].length }
  }
  return null
}

// ---------- jumlah ----------
const MONEY_RE = /(?<![\w.,])(rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)(?:\s*(rb|ribu|k|jt|juta))?(?![\w])/gi

function findAmounts(text) {
  const found = []
  for (const m of text.matchAll(MONEY_RE)) {
    const [, rp, numeric, suffix] = m
    let amount
    if (suffix) {
      const n = Number(numeric.replace(',', '.'))
      amount = Number.isFinite(n) ? Math.round(n * MULTIPLIER[suffix.toLowerCase()]) : null
    } else {
      amount = parseAmountToken(numeric)
    }
    if (!amount || amount < 100 || amount > 1_000_000_000) continue
    const strong = Boolean(rp || suffix || /[.,]/.test(numeric) || amount >= 1000)
    found.push({ amount, strong, start: m.index, end: m.index + m[0].length })
  }
  // Angka kecil polos ("2" gelas, "500") hanya dianggap harga kalau tidak ada kandidat lain
  const strong = found.filter((f) => f.strong)
  return strong.length ? strong : found
}

// ---------- jenis ----------
// Kata penanda; yang PALING AWAL muncul menang ("bayar gaji karyawan" = pengeluaran,
// "gaji bulan ini masuk" = pemasukan), karena kata kerja biasanya di depan.
const INCOME_WORDS = /\b(gaji|gajian|dapat|dapet|terima|diterima|nerima|dikasih|dikirimi|dikirim|ditransfer|kiriman|bonus|thr|komisi|cashback|refund|dividen|bunga|honor|honorarium|upah|bayaran|angpao|hadiah|fee|pemasukan|income|pendapatan|untung|laba|jual|jualan|menjual|terjual|dibayar|masuk)\b|\buang\s+saku\b|\btransfer\s+(?:masuk|dari)\b/i
const EXPENSE_WORDS = /\b(beli|membeli|bayar|membayar|bayarin|jajan|makan|minum|ngopi|sarapan|belanja|isi|topup|langganan|sewa|ongkos|ongkir|parkir|bensin|servis|service|traktir|donasi|sedekah|infaq|zakat|denda|iuran|cicil|cicilan|pulsa|token|listrik|wifi|nonton|kirim|kasih|ngasih|memberi|keluar|pengeluaran|tagihan)\b|\btop\s+up\b|\btransfer\s+(?:ke|keluar)\b/i

function detectType(text) {
  const inc = INCOME_WORDS.exec(text)
  const exp = EXPENSE_WORDS.exec(text)
  if (inc && (!exp || inc.index < exp.index)) return { type: 'pemasukan', word: inc[0].trim(), at: inc.index }
  if (exp) return { type: 'pengeluaran', word: exp[0].trim(), at: exp.index }
  return { type: 'pengeluaran', word: null, at: -1 }
}

// ---------- kategori ----------
const EXPENSE_HINTS = [
  [/makan|food|kuliner|minum|jajan/i, /\b(makan|makanan|minum|jajan|jajanan|ngopi|kopi|sarapan|nasi|mie|bakso|ayam|snack|cemilan|camilan|roti|boba|teh|warteg|warung|resto|restoran|cafe|kafe|gofood|grabfood|shopeefood)\b/i],
  [/transport|bensin|kendaraan|bbm/i, /\b(bensin|pertalite|pertamax|parkir|tol|ojek|ojol|gojek|grab|angkot|bus|kereta|krl|mrt|lrt|transjakarta|taksi|taxi|travel|oli|servis|service)\b/i],
  [/tagihan|listrik|bill|utilitas/i, /\b(listrik|pln|token|air|pdam|wifi|internet|indihome|pulsa|kuota|bpjs|kos|kost|kontrakan|sewa|cicilan|tagihan|iuran|asuransi)\b/i],
  [/hibur|entertain|bioskop/i, /\b(nonton|bioskop|film|game|netflix|spotify|youtube|konser|liburan|wisata|karaoke|steam|playstation)\b/i],
  [/belanja|shop|kebutuhan|rumah\s*tangga/i, /\b(belanja|sabun|shampo|sampo|deterjen|skincare|baju|celana|sepatu|tas|indomaret|alfamart|supermarket|toko|pasar|sembako|galon|gas|tisu)\b/i],
  [/kesehatan|health|obat|medis/i, /\b(obat|apotek|dokter|klinik|vitamin|medis|periksa)\b/i],
  [/pendidikan|sekolah|kuliah|buku/i, /\b(buku|spp|ukt|kuliah|kursus|les|sekolah|atk|fotokopi|print)\b/i],
]
const INCOME_HINTS = [
  [/gaji|salary/i, /\b(gaji|gajian|salary|payroll)\b/i],
  [/bonus|thr/i, /\b(bonus|thr)\b/i],
  [/freelance|proyek|project/i, /\b(freelance|proyek|project|honor|fee)\b/i],
]

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function pickCategory(text, type, categories) {
  const cats = (categories ?? []).filter((c) => c.type === type)
  // 1. Nama kategori disebut langsung ("makanan", "hiburan"), nama terpanjang dulu
  for (const c of [...cats].sort((a, b) => b.name.length - a.name.length)) {
    if (c.name.length < 3 || /^lain/i.test(c.name)) continue
    if (new RegExp(`(?<![a-z])${escape(c.name.toLowerCase())}(?![a-z])`, 'i').test(text)) return c
  }
  // 2. Kata petunjuk, dicocokkan ke NAMA kategori milik pengguna
  for (const [nameRe, wordRe] of type === 'pemasukan' ? INCOME_HINTS : EXPENSE_HINTS) {
    if (!wordRe.test(text)) continue
    const match = cats.find((c) => nameRe.test(c.name))
    if (match) return match
  }
  return null
}

// ---------- judul ----------
const FILLER = /\b(sebesar|senilai|seharga|sejumlah|sebanyak|rupiah|rp)\b/gi

function cleanTitle(s) {
  let t = s.replace(FILLER, ' ').replace(/[,;:!?]+/g, ' ').replace(/\s{2,}/g, ' ').trim()
  // Sambungan yang menggantung di ujung ("beli jajan di", "pakai")
  t = t.replace(/^(?:di|ke|dari|untuk|buat|pakai|pake|via|lewat|dengan|dan|yang)\s+/i, '')
  t = t.replace(/\s+(?:di|ke|dari|untuk|buat|pakai|pake|via|lewat|dengan|dan|yang|jam|pukul|sekitar)$/i, '')
  t = t.replace(/\s{2,}/g, ' ').trim()
  if (!t) return ''
  // Huruf besar semua ("NETFLIX") dijadikan huruf kalimat; singkatan di tengah kalimat ("THR") dibiarkan
  if (t.length > 4 && t === t.toUpperCase()) t = t.toLowerCase()
  return t[0].toUpperCase() + t.slice(1)
}

// Titik masuk
export function parseQuick(input, { categories = [], now = new Date() } = {}) {
  const raw = String(input ?? '').replace(/\s+/g, ' ').trim()
  const lower = raw.toLowerCase()

  // Tiap bagian yang sudah dipahami "dihapus" dari teks kerja supaya tidak dihitung dua kali
  let work = lower
  let shown = raw // salinan dengan huruf asli, dipakai untuk judul
  const mask = (span) => {
    if (!span) return
    const gap = ' '.repeat(span.end - span.start)
    work = work.slice(0, span.start) + gap + work.slice(span.end)
    shown = shown.slice(0, span.start) + gap + shown.slice(span.end)
  }

  const method = extractMethod(work)
  mask(method)
  const date = extractDate(work, now)
  mask(date)
  // Jam ("jam 7", "pukul 19.30") bukan harga
  for (const m of work.matchAll(/\b(?:jam|pukul)\s*\d{1,2}(?:[.:]\d{2})?\b/g)) mask({ start: m.index, end: m.index + m[0].length })

  const amounts = findAmounts(work)
  const distinct = [...new Set(amounts.map((a) => a.amount))]
  const amount = distinct.length === 1 ? distinct[0] : null
  for (const a of amounts) mask(a)

  const { type, word, at } = detectType(lower)
  const category = pickCategory(lower, type, categories)

  let title = cleanTitle(shown)
  if (!title) title = category?.name ?? (type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran')

  return {
    text: raw,
    amount,
    amountOptions: distinct, // lebih dari satu = ambigu, minta pengguna memilih
    type,
    typeWord: word, // kata yang memicu jenis; null = tidak ada penanda (dianggap pengeluaran)
    title,
    description: method ? (method.name === 'Tunai' ? 'Tunai' : `Via ${method.name}`) : null,
    date: date?.iso ?? iso(dayStart(now)),
    dateWord: date?.label ?? null,
    category,
    // Potongan kalimat yang dipahami (untuk disorot di tampilan); koordinatnya mengikuti `text`
    marks: [
      ...(at >= 0 ? [{ start: at, end: at + word.length, kind: 'type' }] : []),
      ...amounts.map((a) => ({ start: a.start, end: a.end, kind: 'amount' })),
      ...(date ? [{ start: date.start, end: date.end, kind: 'date' }] : []),
      ...(method ? [{ start: method.start, end: method.end, kind: 'method' }] : []),
    ].sort((a, b) => a.start - b.start),
  }
}
