// Mengurai teks hasil OCR struk belanja Indonesia menjadi: total, tanggal, nama toko.
// Murni fungsi teks (tanpa DOM), jadi bisa diuji di Node.
//
// Prinsip: OCR struk pasti sering salah. Fungsi ini tidak pernah menyembunyikan
// ketidakpastian: ia mengembalikan beberapa kandidat total plus tingkat keyakinan,
// dan antarmuka selalu meminta pengguna memeriksa sebelum menyimpan.

const MIN_AMOUNT = 100
const MAX_AMOUNT = 1_000_000_000
const ROUNDING_TOLERANCE = 50 // pembulatan ke ratusan terdekat menggeser paling banyak 50
const ROUNDING_LINE = /pembulatan|rounding/i

const MONTHS = {
  jan: 1, januari: 1, january: 1,
  feb: 2, februari: 2, february: 2, pebruari: 2,
  mar: 3, maret: 3, march: 3,
  apr: 4, april: 4,
  mei: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, ags: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oct: 10, oktober: 10, october: 10,
  nov: 11, nop: 11, november: 11, nopember: 11,
  des: 12, dec: 12, desember: 12, december: 12,
}

// Salah baca yang paling sering: O/o -> 0, l/I/| -> 1 di dalam angka.
// Hanya dipakai untuk token yang SUDAH mengandung minimal satu angka sungguhan.
function fixDigits(token) {
  if (!/\d/.test(token) || !/^[\dOoIl|.,]+$/.test(token)) return token
  return token.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1')
}

function cleanLine(line) {
  return line
    .replace(/\bt[0o]t[a4]l\b/gi, 'TOTAL')
    .replace(/\bsub\s*-?\s*total\b/gi, 'SUBTOTAL')
    .replace(/[\u00a0\t]+/g, ' ')
    .split(' ')
    .map(fixDigits)
    .join(' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

// "125.000" "125,000" "1.250.000" "125.000,00" "1,250.00" "125000" -> rupiah bulat
export function parseAmountToken(raw) {
  const token = raw.replace(/^[.,]+|[.,]+$/g, '')
  if (!/^\d[\d.,]*$/.test(token)) return null

  const separators = token.match(/[.,]/g) ?? []
  if (separators.length === 0) return Number(token)

  const lastIndex = Math.max(token.lastIndexOf('.'), token.lastIndexOf(','))
  const tail = token.slice(lastIndex + 1)
  const head = token.slice(0, lastIndex)
  const kinds = new Set(separators)

  let integer
  if (tail.length === 3) {
    // Pemisah ribuan: 125.000 / 1.250.000 / 1,250,000. Harus rapi dan satu jenis.
    if (kinds.size > 1 || !/^\d{1,3}([.,]\d{3})+$/.test(token)) return null
    integer = token.replace(/[.,]/g, '')
  } else if (tail.length === 1 || tail.length === 2) {
    // Pecahan sen: 125.000,00 / 1,250.00. Bagian depan: angka polos atau ribuan rapi.
    if (separators.length > 1 && !/^\d{1,3}([.,]\d{3})+$/.test(head)) return null
    integer = head.replace(/[.,]/g, '')
  } else {
    return null
  }
  const value = Number(integer)
  return Number.isFinite(value) ? value : null
}

// Semua angka rupiah yang masuk akal pada satu baris
export function amountsInLine(line) {
  const found = []
  for (const m of line.matchAll(/\d[\d.,]*/g)) {
    // Lewati angka yang bagian dari tanggal/jam/nomor (misal 12:30, 17/12/2026)
    const before = line[m.index - 1]
    const after = line[m.index + m[0].length]
    if (before === ':' || after === ':' || before === '/' || after === '/') continue
    const value = parseAmountToken(m[0])
    if (value == null || value < MIN_AMOUNT || value > MAX_AMOUNT) continue
    // Bilangan polos panjang (nomor struk, barcode, telepon) bukan harga
    const bare = !/[.,]/.test(m[0])
    if (bare && m[0].length > 7) continue
    // Bilangan polos tanpa "Rp"/pemisah di baris biasa terlalu ambigu hanya jika kecil
    found.push({ amount: value, bare, token: m[0] })
  }
  return found
}

const STRONG_TOTAL = /grand\s*total|total\s*bayar|total\s*belanja|total\s*pembayaran|total\s*tagihan|total\s*akhir|total\s*harga|total\s*amount|amount\s*due|jumlah\s*bayar|jumlah\s*total|jumlah\s*tagihan|total\s*yang\s*harus|harus\s*dibayar|tagihan|net\s*total|netto|total\s*net/i
const PLAIN_TOTAL = /\btotal\b|\bjumlah\b|\bttl\b/i
const WEAK_TOTAL = /\bbayar\b|\bpay(ment)?\b/i
const NOT_TOTAL = /sub\s*-?\s*total|subtotal|tunai|cash|kembali|change|ppn|pajak|\btax\b|pb\s*1|service|servis|diskon|discount|hemat|potongan|disc\b|debit|kredit|credit|kartu|card|qris|gopay|ovo|dana\b|shopeepay|linkaja|poin|point|jml\s*item|total\s*item|total\s*qty|\bqty\b|\bitem\b|diterima|dibayar|uang|voucher|rounding|pembulatan|saldo/i

// Cari total. Mengembalikan kandidat terurut dari yang paling mungkin.
export function findTotals(lines) {
  const scored = new Map() // amount -> { amount, score, line, keyword }
  const seen = new Map() // amount -> berapa kali muncul (total biasanya diulang di baris tunai/debit)

  const add = (amount, score, line, keyword) => {
    const prev = scored.get(amount)
    if (!prev || score > prev.score) scored.set(amount, { amount, score, line, keyword })
  }

  lines.forEach((line, i) => {
    const amounts = amountsInLine(line)
    for (const a of amounts) seen.set(a.amount, (seen.get(a.amount) ?? 0) + 1)

    const negative = NOT_TOTAL.test(line)
    const strong = STRONG_TOTAL.test(line) && !/sub\s*-?\s*total/i.test(line)
    const plain = PLAIN_TOTAL.test(line)
    const weak = WEAK_TOTAL.test(line)

    // Angka di baris sendiri, atau di baris sesudahnya kalau OCR memisahkan kolom
    let pool = amounts
    let carried = false
    if (!amounts.length && (strong || plain || weak) && !negative && lines[i + 1]) {
      pool = amountsInLine(lines[i + 1])
      carried = true
    }
    if (!pool.length) return

    const position = lines.length > 1 ? i / (lines.length - 1) : 1
    const hasRp = /\brp\b|rp\./i.test(line)
    for (const a of pool) {
      // Angka polos di baris tanpa kata kunci (tahun, kode, nomor) bukan kandidat harga
      if (a.bare && !hasRp && !strong && !plain && !weak) continue
      let score = 0
      let keyword = null
      if (strong && !negative) { score += 10; keyword = 'strong' }
      else if (strong && negative) { score += 4; keyword = 'strong' } // "TOTAL TUNAI" dsb.
      else if (plain && !negative) { score += 7; keyword = 'plain' }
      else if (weak && !negative) { score += 2; keyword = 'weak' }
      else if (negative) score -= 6
      if (hasRp) score += 1
      if (!a.bare) score += 1
      if (carried) score -= 1
      score += position * 2 // total ada di bagian bawah
      // Tanpa kata kunci, total paling mungkin angka terbesar (semua harga satuan lebih kecil)
      if (!keyword && !negative) score += Math.log10(a.amount) * 0.5
      add(a.amount, score, line, keyword)
    }
  })

  // Total biasanya muncul lagi sebagai jumlah tunai/debit; beri bonus kecil
  for (const c of scored.values()) {
    const times = seen.get(c.amount) ?? 1
    if (times > 1) c.score += Math.min(times - 1, 2) * 1.5
  }

  return [...scored.values()]
    .filter((c) => c.score > -3)
    .sort((a, b) => b.score - a.score || b.amount - a.amount)
    .slice(0, 6)
}

function validDate(y, m, d, now) {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null
  if (y < 100) y += 2000
  if (y < 2015 || y > now.getFullYear() + 1) return null
  const dt = new Date(y, m - 1, d)
  if (dt.getMonth() !== m - 1) return null // 31 Feb dsb.
  // Struk bertanggal di masa depan hampir pasti salah baca
  const limit = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  if (dt > limit) return null
  const pad = (n) => String(n).padStart(2, '0')
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`
}

export function findDate(text, now = new Date()) {
  const t = text.replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, '0')

  // 17 Des 2026 / 17-Des-26 / 17 Desember 2026
  for (const m of t.matchAll(/\b(\d{1,2})[\s./-]*([A-Za-z]{3,9})[\s./,-]*(\d{2,4})\b/g)) {
    const month = MONTHS[m[2].toLowerCase()]
    if (!month) continue
    const iso = validDate(Number(m[3]), month, Number(m[1]), now)
    if (iso) return iso
  }
  // Dec 17, 2026
  for (const m of t.matchAll(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/g)) {
    const month = MONTHS[m[1].toLowerCase()]
    if (!month) continue
    const iso = validDate(Number(m[3]), month, Number(m[2]), now)
    if (iso) return iso
  }
  // 2026-12-17 / 2026/12/17
  for (const m of t.matchAll(/\b(20\d{2})[/.-](\d{1,2})[/.-](\d{1,2})\b/g)) {
    const iso = validDate(Number(m[1]), Number(m[2]), Number(m[3]), now)
    if (iso) return iso
  }
  // 17/12/2026, 17-12-26, 17.12.2026 (urutan Indonesia: hari-bulan-tahun)
  for (const m of t.matchAll(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/g)) {
    const a = Number(m[1])
    const b = Number(m[2])
    const y = Number(m[3])
    const iso = validDate(y, b, a, now) ?? validDate(y, a, b, now)
    if (iso) return iso
  }
  return null
}

const NOT_MERCHANT = /struk|kasir|cashier|tanggal|\bdate\b|\bno\b|nomor|npwp|telp|\btel\b|phone|\bhp\b|jl\.|jalan|alamat|www\.|http|@|terima\s*kasih|thank|selamat|welcome|invoice|\bnota\b|\bbill\b|\btable\b|\bmeja\b|\border\b|\btrx\b|\btransaksi\b/i

const SHORT_BRAND = /^(kfc|bca|bri|bni|jne|xxi|cgv|bp|pln|mcd|kai|ace)\b/i

function titleCase(s) {
  return s
    .toLowerCase()
    .replace(/(^|[\s.-])([a-z])/g, (_, a, b) => a + b.toUpperCase())
}

// Nama toko biasanya baris pertama yang berupa huruf, di bagian paling atas
export function findMerchant(lines) {
  const options = []
  for (const raw of lines.slice(0, 7)) {
    const line = raw.replace(/[^A-Za-z0-9&'.\- ]/g, ' ').replace(/\s{2,}/g, ' ').trim()
    const letters = (line.match(/[A-Za-z]/g) ?? []).length
    const digits = (line.match(/\d/g) ?? []).length
    if (letters < 3 || digits > letters / 2) continue
    if (!/[A-Za-z]{4,}/.test(line) && !SHORT_BRAND.test(line)) continue // serpihan noise
    if (NOT_MERCHANT.test(line)) continue
    if (/\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/.test(line)) continue
    if (amountsInLine(raw).length) continue // baris barang/harga, bukan nama toko
    options.push(line)
  }
  // Nama badan hukum ("PT ...") sering muncul di atas merek; pakai merek kalau ada
  const brand = options.find((l) => !/^(pt|cv|ud|pd)\b/i.test(l))
  const chosen = brand ?? options[0]
  return chosen ? titleCase(chosen).slice(0, 60) : null
}

// Petunjuk kategori dari nama toko. Dicocokkan ke NAMA kategori milik pengguna,
// jadi hanya menyarankan kalau pengguna memang punya kategori yang cocok.
const HINTS = [
  {
    categoryName: /makan|food|kuliner|minum|resto|jajan/i,
    merchant: /resto|restoran|cafe|kafe|kopi|coffee|warung|warteg|bakso|mie|mi\s|ayam|geprek|nasi|sate|pizza|burger|kfc|mcd|mc\s*donald|starbucks|bakery|roti|donat|boba|teh|martabak|seafood|padang|kantin|bistro/i,
  },
  {
    categoryName: /belanja|shop|kebutuhan|rumah\s*tangga|groceries/i,
    merchant: /indomaret|alfamart|alfamidi|lawson|circle\s*k|superindo|super\s*indo|hypermart|giant|carrefour|transmart|lotte|ranch|farmers|yogya|mart\b|minimarket|swalayan|toko|supermarket|ace\s*hardware|miniso/i,
  },
  {
    categoryName: /transport|bensin|kendaraan|bbm/i,
    merchant: /pertamina|spbu|shell|\bbp\b|vivo\b|parkir|tol|grab|gojek|bluebird|kai\b|kereta|damri|transjakarta|mrt|lrt/i,
  },
  {
    categoryName: /kesehatan|health|obat|medis/i,
    merchant: /apotek|apotik|kimia\s*farma|guardian|century|k-?24|klinik|rumah\s*sakit|dokter|farma/i,
  },
  {
    categoryName: /tagihan|listrik|bill|utilitas/i,
    merchant: /pln|pdam|telkom|indihome|token|pulsa|biznet|firstmedia/i,
  },
  {
    categoryName: /hibur|entertain|bioskop/i,
    merchant: /cinema|bioskop|xxi|cgv|netflix|spotify|tiket|timezone|karaoke|wahana/i,
  },
]

export function suggestCategory(merchant, categories = []) {
  if (!merchant) return null
  for (const hint of HINTS) {
    if (!hint.merchant.test(merchant)) continue
    const match = categories.find((c) => c.type === 'pengeluaran' && hint.categoryName.test(c.name))
    if (match) return match
  }
  return null
}

const CASH_LINE = /\b(tunai|cash|dibayar|diterima|bayar)\b/i
const NOT_CASH_LINE = /total|debit|kredit|credit|kartu|card|qris|non\s*tunai|gopay|ovo|dana/i
const CHANGE_LINE = /\b(kembali|kembalian|change)\b/i

// Pemeriksaan silang: uang tunai dikurangi kembalian harus sama dengan total.
// Kalau tidak cocok, salah satu angka salah baca.
export function findCashCheck(lines) {
  let cash = null
  let change = null
  lines.forEach((line, i) => {
    const amountsHere = () => {
      const own = amountsInLine(line)
      return own.length ? own : amountsInLine(lines[i + 1] ?? '')
    }
    if (change == null && CHANGE_LINE.test(line)) {
      const found = amountsHere()
      if (found.length) change = found[0].amount
      else if (/\b0\b|0[.,]00/.test(line)) change = 0
    } else if (cash == null && CASH_LINE.test(line) && !NOT_CASH_LINE.test(line)) {
      const found = amountsHere()
      if (found.length) cash = found[0].amount
    }
  })
  if (cash == null || change == null || change > cash) return null
  return { cash, change, implied: cash - change }
}

const ANY_TOTAL = /subtotal|harga\s*jual|total|jumlah|grand|\bdpp\b/i
const SUBTOTAL_LINE = /subtotal|harga\s*jual|jumlah\s*harga|\bdpp\b/i
const EXTRA_PLUS = /ppn|pb\s*1|pajak|\btax\b|service|servis|biaya|ongkir|pengiriman|admin|pembulatan|rounding/i
const EXTRA_MINUS = /diskon|discount|potongan|voucher|hemat|promo/i
const PAYMENT_LINE = /debit|kredit|credit|kartu|card|qris|gopay|ovo|dana\b|shopeepay|linkaja|\bbayar\b/i
const NOT_ITEM_LINE = /tgl|tanggal|kasir|\bno\b|jam|telp|\bksr\b|struk|nota/i

// Angka terakhir di baris (harga ada di ujung kanan), atau null
function lastAmount(line) {
  const found = amountsInLine(line).filter((a) => !a.bare || /\brp\b/i.test(line))
  return found.length ? found[found.length - 1].amount : null
}

// Bukti yang KUAT = hasil hitungan dari angka-angka yang berbeda (tunai - kembali, jumlah barang,
// subtotal + pajak). Salah baca di satu angka hampir pasti merusak hitungan itu.
// Bukti yang LEMAH = angka yang sama muncul di baris lain (total = nominal QRIS = subtotal).
// Itu TIDAK independen: angka yang sama cenderung salah baca dengan cara yang sama,
// jadi bukti lemah saja tidak cukup untuk menyatakan "yakin".
const STRONG_REASONS = new Set(['tunai', 'barang', 'pajak'])

export function analyze(lines) {
  // Selisih sekecil apa pun bisa berarti satu digit salah baca (68.200 -> 68.209), jadi angka harus
  // SAMA PERSIS kecuali struk memang mencantumkan baris pembulatan.
  const tolerance = lines.some((l) => ROUNDING_LINE.test(l)) ? ROUNDING_TOLERANCE : 0
  const near = (a, b) => Math.abs(a - b) <= tolerance

  const firstTotalIdx = lines.findIndex((l) => ANY_TOTAL.test(l))
  const itemAmounts = []
  for (const line of lines.slice(0, firstTotalIdx === -1 ? 0 : firstTotalIdx)) {
    if (NOT_ITEM_LINE.test(line) || !/[A-Za-z]{2,}/.test(line)) continue
    const a = lastAmount(line)
    if (a != null) itemAmounts.push(a)
  }
  const itemSum = itemAmounts.reduce((x, y) => x + y, 0)

  const subIdx = lines.findIndex((l) => SUBTOTAL_LINE.test(l) && amountsInLine(l).length > 0)
  const subtotal = subIdx === -1 ? null : lastAmount(lines[subIdx])

  // Pajak/biaya/diskon yang tercantum di antara subtotal dan baris total
  let plus = 0
  let minus = 0
  if (subIdx !== -1) {
    for (let i = subIdx + 1; i < lines.length; i++) {
      const line = lines[i]
      if (ANY_TOTAL.test(line)) break
      const a = lastAmount(line)
      if (a == null) continue
      if (EXTRA_PLUS.test(line)) plus += a
      else if (EXTRA_MINUS.test(line)) minus += a
    }
  }

  const implied = []
  const cash = findCashCheck(lines)
  if (cash && cash.implied >= MIN_AMOUNT) implied.push({ kind: 'tunai', amount: cash.implied })
  if (subtotal != null && (plus > 0 || minus > 0)) {
    const parts = subtotal + plus - minus
    if (parts >= MIN_AMOUNT) implied.push({ kind: 'pajak', amount: parts })
  }

  function reasonsFor(candidate) {
    const reasons = []
    const amount = candidate.amount
    for (const imp of implied) if (near(amount, imp.amount)) reasons.push(imp.kind)
    if (itemAmounts.length >= 2 && near(amount, itemSum)) reasons.push('barang')
    // Nominal pembayaran non-tunai (debit/QRIS/e-wallet) yang sama persis dengan total
    const payment = lines.some((line, i) => {
      if (line === candidate.line || !PAYMENT_LINE.test(line) || CHANGE_LINE.test(line) || /total/i.test(line)) return false
      const found = amountsInLine(line)
      return (found.length ? found[0].amount : amountsInLine(lines[i + 1] ?? '')[0]?.amount) === amount
    })
    if (payment) reasons.push('pembayaran')
    if (subtotal != null && candidate.line !== lines[subIdx] && near(amount, subtotal)) reasons.push('subtotal')
    return reasons
  }

  return { reasonsFor, implied, near }
}

const LEVELS = ['rendah', 'sedang', 'tinggi']
const capLevel = (level, max) => LEVELS[Math.min(LEVELS.indexOf(level), LEVELS.indexOf(max))]

// Titik masuk. Terima teks mentah, atau daftar baris dari OCR: {text, clean?}
// di mana `clean` = teks baris tanpa kata yang pembacanya sendiri ragu (dipakai untuk nama toko).
export function parseReceipt(input, { now = new Date() } = {}) {
  const raw = Array.isArray(input)
    ? input.map((l) => ({ text: String(l.text ?? ''), clean: l.clean ?? l.text }))
    : String(input ?? '').split(/\r?\n/).map((text) => ({ text, clean: text }))
  const rows = raw
    .map((r) => ({ text: cleanLine(r.text), clean: cleanLine(String(r.clean ?? '')) }))
    .filter((r) => r.text.length > 0)
  const lines = rows.map((r) => r.text)

  const candidates = findTotals(lines)
  const { reasonsFor, implied, near } = analyze(lines)
  for (const c of candidates) {
    c.reasons = reasonsFor(c)
    c.strong = c.reasons.some((r) => STRONG_REASONS.has(r))
  }

  // Kalau angka teratas tidak lolos hitungan apa pun tapi ada TEPAT satu kandidat lain yang lolos,
  // kandidat itu hampir pasti yang benar (angka teratas salah baca).
  if (candidates[0] && !candidates[0].strong) {
    const proven = candidates.filter((c) => c.strong)
    if (proven.length === 1) {
      candidates.splice(candidates.indexOf(proven[0]), 1)
      candidates.unshift(proven[0])
    }
  }
  const best = candidates[0] ?? null

  // "tinggi" hanya kalau total lolos HITUNGAN (bukti kuat). Ada kata "TOTAL" atau angka yang sama
  // di baris lain tidak cukup: angkanya masih bisa salah baca dengan cara yang sama.
  let confidence = 'rendah'
  const checks = best?.reasons ?? []
  if (best) {
    const keyworded = ['strong', 'plain', 'cash'].includes(best.keyword)
    if (best.strong) confidence = 'tinggi'
    else if (keyworded) confidence = 'sedang'
  }

  // Hitungan ada tapi tidak cocok dengan total: salah satu angka salah baca.
  // Tawarkan hasil hitungan sebagai kandidat, tapi jangan menimpa total yang terbaca.
  const mismatches = implied.filter((imp) => !best || !near(best.amount, imp.amount))
  for (const m of mismatches) {
    if (!candidates.some((c) => near(c.amount, m.amount))) {
      candidates.splice(best ? 1 : 0, 0, { amount: m.amount, score: (best?.score ?? 0) - 0.5, line: m.kind, keyword: 'cash', reasons: [m.kind], strong: true })
    }
  }
  if (mismatches.length) confidence = best ? capLevel(confidence, 'sedang') : 'rendah'

  return {
    total: best?.amount ?? null,
    candidates: candidates.slice(0, 6),
    confidence,
    checks, // bukti yang cocok: tunai | barang | pajak (kuat) dan pembayaran | subtotal (lemah)
    verified: Boolean(best?.strong) && mismatches.length === 0, // bukti kuat tanpa konflik
    mismatch: mismatches[0] ?? null, // { kind: 'tunai'|'pajak', amount } hasil hitungan yang beda dari total
    date: findDate(lines.join('\n'), now),
    merchant: findMerchant(rows.map((r) => r.clean)),
    lines,
  }
}
