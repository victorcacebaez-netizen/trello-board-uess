import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Tldraw, createShapeId, getSnapshot, loadSnapshot } from 'tldraw'
import type { Editor, TLShapeId, TLStoreSnapshot } from 'tldraw'
import 'tldraw/tldraw.css'
import { KCardUtil, tagColor } from './KCardShape'
import type { KCardShape } from './KCardShape'

const shapeUtils = [KCardUtil]

const COLUMNS = [
  { name: 'Por hacer', status: 'todo' },
  { name: 'En progreso', status: 'doing' },
  { name: 'Hecho', status: 'done' },]

function seed(editor: Editor) {
  if (editor.getCurrentPageShapes().length > 0) return
  const day = 86400000
  const iso = (n: number) => new Date(Date.now() + n * day).toISOString().slice(0, 10)

  const frames = COLUMNS.map((c, i) => {
    const id = createShapeId(`col-${c.status}`)
    editor.createShape({ id, type: 'frame', x: i * 320, y: 0, props: { w: 290, h: 520, name: c.name } })
    return id
  })

  const card = (key: string, col: number, y: number, p: Partial<KCardShape['props']>) => {
    const id = createShapeId(key)
    editor.createShape<KCardShape>({
      id, type: 'kcard', parentId: frames[col], x: 35, y,
      props: { status: COLUMNS[col].status, ...p },
    })
    return id
  }

  const a = card('a', 0, 40, { title: 'Diseñar el login', tags: 'diseño,clerk', assignee: 'Victor', due: iso(3) })
  card('b', 0, 190, { title: 'Escribir el informe para el profesor', tags: 'entrega', assignee: 'Victor', due: iso(-1), h: 140 })
  const c = card('c', 1, 40, { title: 'Conectar Supabase', tags: 'backend', assignee: 'Ana', due: iso(1) })
  card('d', 2, 40, { title: 'Crear repo en GitHub', tags: 'setup', assignee: 'Victor', due: iso(-5) })

  // Conector entre tarjetas (flecha pegada: se mueve con ellas)
  const arrowId = createShapeId('arrow-ac')
  editor.createShape({ id: arrowId, type: 'arrow', x: 0, y: 0, props: { start: { x: 0, y: 0 }, end: { x: 100, y: 100 } } })
  for (const [terminal, target] of [['start', a], ['end', c]] as const) {
    editor.createBinding({
      type: 'arrow', fromId: arrowId, toId: target,
      props: { terminal, normalizedAnchor: { x: 0.5, y: 0.5 }, isExact: false, isPrecise: false },
    })
  }

  // El contenedor aún puede no tener tamaño al montar: ajustar el zoom un instante después.
  setTimeout(() => editor.zoomToFit({ animation: { duration: 300 } }), 150)
}

function CardModal({ editor, id, onClose }: { editor: Editor; id: TLShapeId; onClose: () => void }) {
  const shape = editor.getShape(id) as KCardShape | undefined
  const [, force] = useState(0)
  if (!shape) return null
  const p = shape.props
  const set = (patch: Partial<KCardShape['props']>) => {
    editor.updateShape<KCardShape>({ id, type: 'kcard', props: patch })
    force((n) => n + 1)
  }
  const tags = p.tags.split(',').map((t) => t.trim()).filter(Boolean)
  const col = COLUMNS.find((c) => c.status === p.status)?.name ?? p.status

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <span className="status-pill">{col}</span>
          <button className="x" onClick={onClose} aria-label="Cerrar">✕</button>
        </div>
        <input className="m-title" value={p.title} onChange={(e) => set({ title: e.target.value })} />
        <div className="m-tags">
          {tags.map((t) => <span key={t} style={{ background: tagColor(t) }}>{t}</span>)}
        </div>
        <label>Etiquetas (separadas por coma)
          <input value={p.tags} onChange={(e) => set({ tags: e.target.value })} />
        </label>
        <div className="m-row">
          <label>Asignado a
            <input value={p.assignee} onChange={(e) => set({ assignee: e.target.value })} />
          </label>
          <label>Vence
            <input type="date" value={p.due} onChange={(e) => set({ due: e.target.value })} />
          </label>
        </div>
        <label>Descripción
          <textarea rows={4} value={p.description} onChange={(e) => set({ description: e.target.value })}
            placeholder="Agrega más detalles…" />
        </label>
        <div className="m-img">🖼️ Imágenes: se subirán a Supabase Storage (fase siguiente)</div>
      </div>
    </div>
  )
}

export interface Persist {
  initial: TLStoreSnapshot | null
  save: (document: TLStoreSnapshot) => Promise<void>
}
type SaveState = 'idle' | 'saving' | 'saved' | 'error'
const SAVE_LABEL: Record<SaveState, string> = {
  idle: '', saving: 'Guardando…', saved: '✔ Guardado', error: '⚠ Sin guardar: reintenta',
}

type PersistRef = { current: Persist | undefined }

// El canvas vive aislado y NUNCA se vuelve a renderizar por cambios del tablero (modal, estado de
// guardado): en producción, un re-render del <Tldraw> con props nuevas desmontaba el editor y
// dejaba el lienzo vacío. Por eso todas sus props son estables y `persist` se lee desde una ref.
const Canvas = memo(function Canvas({ persistRef, onEditor, onSave }: {
  persistRef: PersistRef
  onEditor: (ed: Editor) => void
  onSave: (s: SaveState) => void
}) {
  const handleMount = useCallback((ed: Editor) => {
    const initial = persistRef.current?.initial
    onEditor(ed)
    ed.user.updateUserPreferences({ colorScheme: 'dark' })
    let loaded = false
    if (initial) {
      try {
        loadSnapshot(ed.store, { document: initial })
        loaded = true
        setTimeout(() => ed.zoomToFit({ animation: { duration: 300 } }), 150)
      } catch (e) {
        // Guardado ilegible (p. ej. de otra versión de tldraw): se parte de un tablero nuevo.
        console.error('No se pudo leer el tablero guardado; se crea uno nuevo.', e)
      }
    }
    if (!loaded) seed(ed)
    // Al soltar una tarjeta dentro de una zona, su estado cambia a la columna.
    ed.sideEffects.registerAfterChangeHandler('shape', (prev, next) => {
      if (next.type !== 'kcard' || prev.parentId === next.parentId) return
      const parent = ed.getShape(next.parentId as TLShapeId)
      if (parent?.type !== 'frame') return
      const name = (parent.props as { name: string }).name
      const status = COLUMNS.find((c) => c.name === name)?.status
      if (status) ed.updateShape<KCardShape>({ id: next.id, type: 'kcard', props: { status } })
    })

    // Autoguardado: espera 1.2 s sin cambios y envía el documento (Supabase o localStorage).
    if (!persistRef.current) return
    const save = async () => {
      try {
        await persistRef.current?.save(getSnapshot(ed.store).document)
        onSave('saved')
      } catch (e) {
        console.error(e)
        onSave('error')
      }
    }
    let timer: ReturnType<typeof setTimeout>
    const stop = ed.store.listen(
      () => {
        onSave('saving')
        clearTimeout(timer)
        timer = setTimeout(save, 1200)
      },
      { source: 'user', scope: 'document' },
    )
    // Tablero recién creado: guardar de inmediato las tarjetas de ejemplo.
    if (!loaded) void save()
    return () => { stop(); clearTimeout(timer) }
  }, [persistRef, onEditor, onSave])

  return <Tldraw shapeUtils={shapeUtils} onMount={handleMount} />
})

export default function Board({ persist }: { persist?: Persist }) {
  const persistRef = useRef(persist)
  persistRef.current = persist
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [editor, setEditor] = useState<Editor | null>(null)
  const [openId, setOpenId] = useState<TLShapeId | null>(null)

  useEffect(() => {
    const h = (e: Event) => setOpenId((e as CustomEvent<TLShapeId>).detail)
    window.addEventListener('open-card', h)
    return () => window.removeEventListener('open-card', h)
  }, [])

  return (
    <>
      <Canvas persistRef={persistRef} onEditor={setEditor} onSave={setSaveState} />
      {editor && (
        <button
          className="new-card"
          onClick={() => {
            const c = editor.getViewportPageBounds().center
            const id = createShapeId()
            editor.createShape<KCardShape>({
              id, type: 'kcard', x: c.x - 110, y: c.y - 60,
              props: { title: 'Nueva tarjeta', status: 'todo' },
            })
            editor.select(id)
            setOpenId(id)
          }}
        >
          + Nueva tarjeta
        </button>
      )}
      {saveState !== 'idle' &&<div className={`save-state ${saveState}`}>{SAVE_LABEL[saveState]}</div>}
      {editor && openId && <CardModal editor={editor} id={openId} onClose={() => setOpenId(null)} />}
    </>
  )
}
