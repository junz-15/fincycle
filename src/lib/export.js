import { rupiah, tanggal, toDateString, TYPE_LABEL } from './format'

// Library ekspor dimuat saat dibutuhkan saja supaya aplikasi tetap ringan

export async function exportPdf({ rows, totals, periode }) {
  const { jsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')

  const doc = new jsPDF()
  doc.setFontSize(16)
  doc.text('Laporan Keuangan FinCycle', 14, 16)
  doc.setFontSize(10)
  doc.text(`Periode: ${periode}`, 14, 23)

  autoTable(doc, {
    startY: 28,
    head: [['Total Pemasukan', 'Total Pengeluaran', 'Total Cicilan', 'Selisih']],
    body: [[
      rupiah(totals.pemasukan),
      rupiah(totals.pengeluaran),
      rupiah(totals.cicilan),
      rupiah(totals.pemasukan - totals.pengeluaran - totals.cicilan),
    ]],
  })

  autoTable(doc, {
    head: [['Tanggal', 'Judul', 'Kategori', 'Jenis', 'Jumlah']],
    body: rows.map((r) => [
      tanggal(r.transaction_date),
      r.title,
      r.categories?.name ?? '-',
      TYPE_LABEL[r.type],
      rupiah(r.amount),
    ]),
    columnStyles: { 4: { halign: 'right' } },
  })

  doc.save('laporan-keuangan.pdf')
}

export async function exportExcel({ rows }) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const bold = (value) => ({ value, fontWeight: 'bold' })

  const columns = [
    {
      header: bold('Tanggal'),
      width: 14,
      // UTC supaya tanggal di Excel tidak bergeser
      cell: (r) => ({ value: new Date(`${r.transaction_date}T00:00:00Z`), type: Date, format: 'dd-mm-yyyy' }),
    },
    { header: bold('Judul'), width: 40, cell: (r) => ({ value: r.title, type: String }) },
    { header: bold('Kategori'), width: 18, cell: (r) => ({ value: r.categories?.name ?? '-', type: String }) },
    { header: bold('Jenis'), width: 14, cell: (r) => ({ value: TYPE_LABEL[r.type], type: String }) },
    { header: bold('Jumlah'), width: 18, cell: (r) => ({ value: Number(r.amount), type: Number, format: '#,##0' }) },
  ]

  await writeXlsxFile(rows, { columns, sheet: 'Transaksi' }).toFile('laporan-keuangan.xlsx')
}

const userRow = (u) => [u.name || '-', u.email, tanggal(toDateString(new Date(u.created_at))), u.is_active ? 'Aktif' : 'Nonaktif']
const USER_HEAD = ['Nama', 'Email', 'Tanggal daftar', 'Status']

export async function exportUsersPdf(users) {
  const { jsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')

  const doc = new jsPDF()
  doc.setFontSize(16)
  doc.text('Daftar User FinCycle', 14, 16)
  autoTable(doc, { startY: 22, head: [USER_HEAD], body: users.map(userRow) })
  doc.save('daftar-user.pdf')
}

export async function exportUsersExcel(users) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const widths = [28, 34, 18, 12]
  const columns = USER_HEAD.map((title, i) => ({
    header: { value: title, fontWeight: 'bold' },
    width: widths[i],
    cell: (u) => ({ value: userRow(u)[i], type: String }),
  }))

  await writeXlsxFile(users, { columns, sheet: 'User' }).toFile('daftar-user.xlsx')
}
