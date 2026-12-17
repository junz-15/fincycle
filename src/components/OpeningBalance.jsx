import { useState } from 'react'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import { unwrap, useAction, useLoad } from '../lib/data'
import { Alert, Button, Field, Loading } from './ui'

function Form({ initial, onSaved }) {
  const { user } = useAuth()
  const [amount, setAmount] = useState(initial)
  const [saved, setSaved] = useState(false)
  const action = useAction()

  function submit(e) {
    e.preventDefault()
    setSaved(false)
    action.run(async () => {
      unwrap(await supabase.from('opening_balances')
        .upsert({ user_id: user.id, amount: Number(amount) }, { onConflict: 'user_id' }))
      setSaved(true)
      onSaved?.(Number(amount))
    })
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Alert>{action.error}</Alert>
      <Alert type="success">{saved && 'Saldo awal disimpan.'}</Alert>
      <Field label="Saldo awal (Rp)">
        <input className="input" type="number" min="0" step="1" required value={amount} onChange={(e) => setAmount(e.target.value)} />
      </Field>
      <Button type="submit" className="w-full" disabled={action.busy}>Simpan saldo awal</Button>
    </form>
  )
}

export default function OpeningBalance({ onSaved }) {
  const { data, error, loading } = useLoad(async () => ({
    row: unwrap(await supabase.from('opening_balances').select('amount').maybeSingle()),
  }))

  return (
    <>
      <p className="mb-4 text-sm text-slate-500">
        Uang yang sudah kamu punya sebelum mulai mencatat. Menambah saldo, tapi tidak dihitung sebagai pemasukan.
      </p>
      <Alert>{error}</Alert>
      {loading && !data && <Loading />}
      {data && <Form initial={data.row?.amount ?? ''} onSaved={onSaved} />}
    </>
  )
}
