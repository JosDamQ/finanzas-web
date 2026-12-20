import { sectionMath } from './budget'
import { MONTHS } from './format'
import type { Budget } from './types'

/**
 * Imagen del presupuesto con el mismo formato de la app vieja:
 * fondo blanco, título del mes y un recuadro por quincena con sus gastos y totales.
 */
const W = 420 // ancho lógico; se dibuja a 3x para que se vea nítido
const SCALE = 3
const PAD = 24
const FONT = 'Manrope, -apple-system, system-ui, sans-serif'

const q = (n: number) => `Q ${n.toFixed(2)}`

const COLORS = { ink: '#000000', header: '#EEEEEE', red: '#D32F2F', green: '#2E7D32', blue: '#1565C0' }

export async function buildBudgetImage(budget: Budget): Promise<File> {
  await Promise.all([document.fonts.load(`700 16px Manrope`), document.fonts.load(`500 14px Manrope`)]).catch(() => {})

  const HEADER = 38
  const ROW = 26
  const FOOT = 26
  const boxH = (n: number) => HEADER + 1 + 8 + Math.max(1, n) * ROW + 8 + 1 + 8 + 4 * FOOT + 8
  const height = PAD + 34 + 24 + budget.sections.reduce((a, s) => a + boxH(s.expenses.length) + 24, 0) + PAD - 24

  const canvas = document.createElement('canvas')
  canvas.width = W * SCALE
  canvas.height = height * SCALE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Este navegador no puede armar la imagen.')
  ctx.scale(SCALE, SCALE)
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, W, height)
  ctx.textBaseline = 'middle'

  const text = (t: string, x: number, y: number, opts: { weight?: number; size?: number; color?: string; align?: CanvasTextAlign; max?: number } = {}) => {
    ctx.font = `${opts.weight ?? 500} ${opts.size ?? 14}px ${FONT}`
    ctx.fillStyle = opts.color ?? COLORS.ink
    ctx.textAlign = opts.align ?? 'left'
    let s = t
    if (opts.max) while (s.length > 1 && ctx.measureText(s).width > opts.max) s = s.slice(0, -2) + '…'
    ctx.fillText(s, x, y)
  }
  const hline = (y: number, x0: number, x1: number) => {
    ctx.fillStyle = COLORS.ink
    ctx.fillRect(x0, y, x1 - x0, 1)
  }

  let y = PAD
  text(`Presupuesto ${MONTHS[budget.month - 1].replace(/^./, (c) => c.toUpperCase())} ${budget.year}`, W / 2, y + 17, { weight: 800, size: 24, align: 'center' })
  y += 34 + 24

  const x0 = PAD
  const x1 = W - PAD
  for (const s of budget.sections) {
    const m = sectionMath(s)
    const top = y
    const h = boxH(s.expenses.length)

    // Encabezado gris: título y lo que entra
    ctx.fillStyle = COLORS.header
    ctx.fillRect(x0, y, x1 - x0, HEADER)
    text(s.title.toUpperCase(), x0 + 10, y + HEADER / 2, { weight: 800, max: 220 })
    text(q(m.income), x1 - 10, y + HEADER / 2, { weight: 800, align: 'right' })
    y += HEADER
    hline(y, x0, x1)
    y += 1 + 8

    // Gastos
    if (s.expenses.length === 0) {
      text('Sin gastos', x0 + 10, y + ROW / 2, { color: '#666666' })
      y += ROW
    }
    for (const e of s.expenses) {
      text(e.name, x0 + 10, y + ROW / 2, { max: 250 })
      text((Number(e.amount) || 0).toFixed(2), x1 - 10, y + ROW / 2, { align: 'right' })
      y += ROW
    }
    y += 8
    hline(y, x0, x1)
    y += 1 + 8

    // Totales
    const foot: [string, number, string][] = [
      ['TOTAL GASTOS', m.planned, COLORS.red],
      ['TOTAL QUE ME QUEDA', m.remaining, COLORS.green],
      ['AHORRO', m.savings, COLORS.ink],
      ['PISTO PARA GASTAR', m.toSpend, COLORS.blue],
    ]
    for (const [label, value, color] of foot) {
      text(label, x0 + 10, y + FOOT / 2, { weight: 800 })
      text(q(value), x1 - 10, y + FOOT / 2, { weight: 800, color, align: 'right' })
      y += FOOT
    }

    // Borde negro del recuadro
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 1
    ctx.strokeRect(x0 + 0.5, top + 0.5, x1 - x0 - 1, h - 1)
    y = top + h + 24
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('No se pudo armar la imagen.')
  return new File([blob], `presupuesto-${MONTHS[budget.month - 1]}-${budget.year}.png`, { type: 'image/png' })
}

/** Abre la hoja de compartir del iPhone; si no se puede, descarga la imagen. */
export async function shareFile(file: File) {
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] })
    return
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
