import type { ReactNode } from 'react'
// Íconos de línea. Decorativos (aria-hidden); el botón que los usa lleva su aria-label.
type P = { size?: number; stroke?: number }
const svg = (d: ReactNode) =>
  function Icon({ size = 22, stroke = 2 }: P) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {d}
      </svg>
    )
  }

export const IconHome = svg(<path d="M4 11l8-7 8 7v9H4z" />)
export const IconList = svg(<path d="M5 7h14M5 12h14M5 17h9" />)
export const IconPlus = svg(<path d="M12 5v14M5 12h14" />)
export const IconChart = svg(<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />)
export const IconCard = svg(<><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18" /></>)
export const IconMic = svg(<><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>)
export const IconChevron = svg(<path d="M9 6l6 6-6 6" />)
export const IconBack = svg(<path d="M15 6l-6 6 6 6" />)
export const IconClose = svg(<path d="M6 6l12 12M18 6L6 18" />)
export const IconCheck = svg(<path d="M5 12l5 5 9-10" />)
export const IconGear = svg(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>)
export const IconFace = svg(<><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><path d="M9 9v1.5M15 9v1.5M12 9v4h-1M9.5 16c1.5 1 3.5 1 5 0" /></>)
export const IconTrash = svg(<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />)
export const IconEdit = svg(<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />)
export const IconContactless = svg(<path d="M8.5 7.5a6 6 0 0 1 0 9M12 5a10 10 0 0 1 0 14M15.5 3a13 13 0 0 1 0 18" />)
export const IconBell = svg(<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" />)
export const IconKey = svg(<><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M17 6l3 3" /></>)
export const IconCopy = svg(<><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a1 1 0 0 1 1-1h10" /></>)
export const IconShare = svg(<><path d="M12 15V3" /><path d="m7 8 5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></>)
