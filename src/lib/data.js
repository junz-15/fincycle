import { useCallback, useEffect, useRef, useState } from 'react'

// supabase-js mengembalikan { data, error } dan tidak melempar error sendiri
export function unwrap({ data, error }) {
  if (error) throw error
  return data
}

// Supabase membatasi jumlah baris per permintaan, jadi ambil per halaman sampai habis
export async function fetchAll(buildQuery, size = 1000) {
  const rows = []
  for (let from = 0; ; from += size) {
    const page = unwrap(await buildQuery().range(from, from + size - 1))
    rows.push(...page)
    if (page.length < size) return rows
  }
}

const MESSAGES = [
  [/schema cache/i, 'Database belum diperbarui. Jalankan supabase/update-terbaru.sql di SQL Editor, lalu muat ulang.'],
  [/invalid login credentials/i, 'Email atau password salah.'],
  [/already registered/i, 'Email ini sudah terdaftar.'],
  [/email not confirmed/i, 'Email belum dikonfirmasi. Cek kotak masuk kamu.'],
  [/rate limit/i, 'Terlalu banyak percobaan. Coba lagi beberapa saat.'],
  [/not authorized/i, 'Server email Supabase belum boleh mengirim ke alamat ini (lihat README).'],
  [/different from the old/i, 'Password baru harus berbeda dari yang lama.'],
  [/failed to fetch/i, 'Tidak bisa terhubung ke server. Cek internet dan isi .env.local.'],
]

export function errorMessage(e) {
  if (!e) return ''
  if (e.code === '23505') return 'Data yang sama sudah ada.'
  const msg = e.message || String(e)
  return MESSAGES.find(([re]) => re.test(msg))?.[1] ?? msg
}

// Memuat data, dengan status loading/error dan fungsi reload
export function useLoad(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: '', loading: true })
  const latest = useRef(0)

  const reload = useCallback(async () => {
    const id = ++latest.current
    setState((s) => ({ ...s, loading: true }))
    try {
      const data = await loader()
      if (id === latest.current) setState({ data, error: '', loading: false })
    } catch (e) {
      if (id === latest.current) setState({ data: null, error: errorMessage(e), loading: false })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    reload()
  }, [reload])

  return { ...state, reload }
}

// Untuk tombol simpan/hapus: mencegah klik ganda dan menampilkan error
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(fn) {
    setBusy(true)
    setError('')
    try {
      await fn()
      return true
    } catch (e) {
      setError(errorMessage(e))
      return false
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, setError, run }
}
