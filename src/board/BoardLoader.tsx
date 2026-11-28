import { useEffect, useMemo, useState } from 'react'
import type { TLStoreSnapshot } from 'tldraw'
import { useSupabase } from '../lib/supabase'
import Board from './Board'
import type { Persist } from './Board'

type Loaded = { id: string; initial: TLStoreSnapshot | null }

// Busca el tablero del usuario en Supabase (o crea uno) y monta el canvas con autoguardado.
export default function BoardLoader() {
  const supabase = useSupabase()
  const [board, setBoard] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const found = await supabase
        .from('boards')
        .select('id, layout')
        .order('created_at', { ascending: true })
        .limit(1)
      if (found.error) throw found.error
      let row = found.data[0]
      if (!row) {
        const created = await supabase
          .from('boards')
          .insert({ name: 'Mi tablero' })
          .select('id, layout')
          .single()
        if (created.error) throw created.error
        row = created.data
      }
      const layout = row.layout as { store?: unknown } | null
      if (!cancelled) setBoard({ id: row.id, initial: layout?.store ? (layout as TLStoreSnapshot) : null })
    })().catch((e) => !cancelled && setError(e?.message ?? String(e)))
    return () => { cancelled = true }
  }, [supabase])

  const persist = useMemo<Persist | undefined>(
    () =>
      board
        ? {
        initial: board.initial,
        save: async (document) => {
          const { error } = await supabase.from('boards').update({ layout: document }).eq('id', board.id)
          if (error) throw error
        },
      }
        : undefined,
    [board, supabase],
  )

  if (error) return <div className="setup-msg">No se pudo cargar el tablero: {error}</div>
  if (!persist) return <div className="setup-msg">Cargando tablero…</div>
  return <Board persist={persist} />
}
