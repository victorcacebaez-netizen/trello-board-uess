import { BaseBoxShapeUtil, HTMLContainer, T, Rectangle2d } from 'tldraw'
import type { RecordProps, TLShape } from 'tldraw'

export interface KCardProps {
  w: number
  h: number
  title: string
  description: string
  tags: string
  assignee: string
  due: string
  status: string
}

declare module 'tldraw' {
  interface TLGlobalShapePropsMap {
    kcard: KCardProps
  }
}

export type KCardShape = TLShape<'kcard'>

const TAG_COLORS = ['#cf6a2a', '#c9a227', '#8fa05a', '#a65a4a', '#8c8a7a']

export function tagColor(tag: string) {
  let h = 0
  for (const c of tag) h = (h * 31 + c.charCodeAt(0)) % TAG_COLORS.length
  return TAG_COLORS[h]
}

function dueInfo(due: string) {
  if (!due) return null
  const days = Math.ceil((new Date(due).getTime() - Date.now()) / 86400000)
  const label = new Date(due).toLocaleDateString('es', { day: 'numeric', month: 'short' })
  if (days < 0) return { label, bg: '#8e1f1a', fg: '#ffd9cf' }
  if (days <= 1) return { label, bg: '#c9a227', fg: '#12100d' }
  return { label, bg: '#3a322a', fg: '#d9cfb6' }
}

export class KCardUtil extends BaseBoxShapeUtil<KCardShape> {
  static override type = 'kcard' as const
  static override props: RecordProps<KCardShape> = {
    w: T.number,
    h: T.number,
    title: T.string,
    description: T.string,
    tags: T.string,
    assignee: T.string,
    due: T.string,
    status: T.string,
  }

  getDefaultProps(): KCardProps {
    return { w: 220, h: 120, title: 'Nueva tarjeta', description: '', tags: '', assignee: '', due: '', status: 'todo' }
  }

  override getGeometry(shape: KCardShape) {
    return new Rectangle2d({ width: shape.props.w, height: shape.props.h, isFilled: true })
  }

  override component(shape: KCardShape) {
    const { title, tags, assignee, due, w, h } = shape.props
    const d = dueInfo(due)
    const tagList = tags.split(',').map((t) => t.trim()).filter(Boolean)
    return (
      <HTMLContainer>
        <div className="kcard" style={{ width: w, height: h }}>
          <div className="kcard-tags">
            {tagList.map((t) => (
              <span key={t} style={{ background: tagColor(t) }}>{t}</span>
            ))}
          </div>
          <div className="kcard-title">{title}</div>
          <div className="kcard-foot">
            {d ? <span className="kcard-due" style={{ background: d.bg, color: d.fg }}>📅 {d.label}</span> : <span />}
            {assignee && <span className="kcard-avatar" title={assignee}>{assignee.slice(0, 2).toUpperCase()}</span>}
          </div>
        </div>
      </HTMLContainer>
    )
  }

  override getIndicatorPath(shape: KCardShape) {
    const path = new Path2D()
    path.roundRect(0, 0, shape.props.w, shape.props.h, 3)
    return path
  }

  override onDoubleClick(shape: KCardShape) {
    window.dispatchEvent(new CustomEvent('open-card', { detail: shape.id }))
  }
}
