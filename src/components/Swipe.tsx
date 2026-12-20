import type { ReactNode, TouchEvent } from 'react'
import { useRef, useState } from 'react'

const OPEN = 96 // ancho del botón cuando queda abierto
const FIRE = 140 // si se desliza más que esto, se ejecuta directo

/**
 * Deslizar a la izquierda para mostrar una acción (como la app vieja).
 * Deslizar largo la ejecuta; corto deja el botón a la vista. Sin `onAction` no hace nada.
 */
export function SwipeAction({ children, label, onAction }: { children: ReactNode; label: string; onAction?: () => void }) {
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const start = useRef<{ x: number; y: number; base: number; dir: 'h' | 'v' | null } | null>(null)
  const moved = useRef(false)

  if (!onAction) return <>{children}</>

  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0]
    start.current = { x: t.clientX, y: t.clientY, base: dx, dir: null }
    moved.current = false
  }
  const onTouchMove = (e: TouchEvent) => {
    const s = start.current
    if (!s) return
    const t = e.touches[0]
    const ddx = t.clientX - s.x
    const ddy = t.clientY - s.y
    if (!s.dir) {
      if (Math.abs(ddx) < 8 && Math.abs(ddy) < 8) return
      s.dir = Math.abs(ddx) > Math.abs(ddy) ? 'h' : 'v'
    }
    if (s.dir !== 'h') return
    moved.current = true
    setDragging(true)
    setDx(Math.min(0, Math.max(-FIRE - 40, s.base + ddx)))
  }
  const onTouchEnd = () => {
    const s = start.current
    start.current = null
    setDragging(false)
    if (!s || s.dir !== 'h') return
    if (dx <= -FIRE) {
      setDx(0)
      onAction()
    } else setDx(dx < -OPEN / 2 ? -OPEN : 0)
  }

  return (
    <div className="swipe" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}>
      <button className="swipe-action" style={{ width: Math.max(OPEN, -dx) }} tabIndex={dx ? 0 : -1} aria-hidden={dx ? undefined : true}
        onClick={() => { setDx(0); onAction() }}>
        {label}
      </button>
      <div
        className="swipe-front"
        style={{ transform: `translateX(${dx}px)`, transition: dragging ? 'none' : 'transform 0.2s ease-out' }}
        onClickCapture={(e) => {
          // Un deslizamiento no cuenta como toque; si estaba abierto, el toque lo cierra.
          if (moved.current || dx) {
            e.stopPropagation()
            e.preventDefault()
            moved.current = false
            setDx(0)
          }
        }}
      >
        {children}
      </div>
    </div>
  )
}
