import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { IconBack, IconBell, IconCopy, IconFace, IconKey, IconTrash } from '../components/Icons'
import { useToast } from '../components/Toast'
import { api, errorMessage } from '../lib/api'
import { shortDate } from '../lib/format'
import { registerFaceId, supportsFaceId } from '../lib/passkeys'
import { keys, useCategories, useMe } from '../lib/queries'
import type { ApiKey, Passkey } from '../lib/types'

const GUIDE_URL = 'https://github.com/JosDamQ/finanzas-api/blob/main/docs/ATAJOS.md'

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent)

function base64ToBytes(base64: string) {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

export default function Settings() {
  const me = useMe()
  const qc = useQueryClient()
  const navigate = useNavigate()

  const logout = async () => {
    await api.post('/users/logout').catch(() => {})
    qc.clear()
    navigate('/entrar', { replace: true })
  }

  return (
    <main className="screen">
      <div className="topbar">
        <button className="icon-btn" aria-label="Atrás" onClick={() => navigate(-1)}><IconBack /></button>
        <h1 className="title" style={{ flex: 1 }}>Ajustes</h1>
      </div>
      <div className="card row-between">
        <span className="row-main"><span>{me.data?.name}</span><span className="row-sub">{me.data?.email}</span></span>
        <button className="btn sm" onClick={logout} style={{ color: 'var(--warn)', background: 'var(--warn-soft)' }}>Cerrar sesión</button>
      </div>
      <FaceIdSection />
      <NotificationsSection />
      <ShortcutsSection />
      <CategoriesSection />
    </main>
  )
}

function FaceIdSection() {
  const toast = useToast()
  const list = useQuery({ queryKey: ['passkeys'], queryFn: () => api.get<Passkey[]>('/passkeys') })
  const add = async () => {
    try {
      if (await registerFaceId(isIOS() ? 'iPhone' : 'Este dispositivo')) {
        await list.refetch()
        toast('Face ID activado.')
      }
    } catch (e) {
      toast(errorMessage(e))
    }
  }
  const remove = async (p: Passkey) => {
    if (!window.confirm(`¿Quitar "${p.name}"? Vas a entrar con contraseña en ese dispositivo.`)) return
    await api.del(`/passkeys/${p._id}`).catch((e) => toast(errorMessage(e)))
    await list.refetch()
  }
  return (
    <section className="card stack" aria-labelledby="faceid">
      <h2 id="faceid" className="section-title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><IconFace size={20} />Face ID</h2>
      {list.data?.map((p) => (
        <div key={p._id} className="row-between">
          <span className="row-main"><span>{p.name}</span><span className="row-sub">Desde {shortDate(p.createdAt)}{p.lastUsedAt ? ` · usado ${shortDate(p.lastUsedAt)}` : ''}</span></span>
          <button className="icon-btn" aria-label={`Quitar ${p.name}`} onClick={() => remove(p)} style={{ color: 'var(--warn)', background: 'var(--surface-2)' }}><IconTrash size={18} /></button>
        </div>
      ))}
      {list.data?.length === 0 && <p className="muted" style={{ fontSize: 14 }}>Todavía no lo tenés activado.</p>}
      {supportsFaceId() ? (
        <button className="btn primary" onClick={add}>Activar en este dispositivo</button>
      ) : (
        <p className="muted" style={{ fontSize: 14 }}>Este navegador no permite Face ID.</p>
      )}
    </section>
  )
}

function NotificationsSection() {
  const toast = useToast()
  const status = useQuery({ queryKey: ['push-status'], queryFn: () => api.get<{ configured: boolean; devices: number }>('/notifications/status') })
  const [busy, setBusy] = useState(false)
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

  const enable = async () => {
    setBusy(true)
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') throw new Error('No diste permiso. Activalo en Ajustes del iPhone › Notificaciones › Finanzas.')
      const { publicKey } = await api.get<{ publicKey: string }>('/notifications/public-key')
      const reg = await navigator.serviceWorker.ready
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(publicKey) }))
      const json = sub.toJSON()
      await api.post('/notifications/subscribe', { endpoint: json.endpoint, expirationTime: json.expirationTime ?? null, keys: json.keys })
      await status.refetch()
      toast('Notificaciones activadas.')
    } catch (e) {
      toast(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const test = async () => {
    try {
      await api.post('/notifications/test')
      toast('Enviada. Debería llegarte en unos segundos.')
    } catch (e) {
      toast(errorMessage(e))
    }
  }

  return (
    <section className="card stack" aria-labelledby="push">
      <h2 id="push" className="section-title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><IconBell size={20} />Notificaciones</h2>
      <p className="muted" style={{ fontSize: 14 }}>Te aviso de pagos de tarjeta, cuando llevás 50 % o 90 % del límite y cuando empieza el mes.</p>
      {isIOS() && !isStandalone() ? (
        <p style={{ fontSize: 14 }}>En iPhone primero agregá la app a tu pantalla de inicio: en Safari tocá <strong>Compartir</strong> › <strong>Agregar a inicio</strong>, y abrila desde ese ícono.</p>
      ) : !supported ? (
        <p className="muted" style={{ fontSize: 14 }}>Este navegador no permite notificaciones.</p>
      ) : status.data && !status.data.configured ? (
        <p className="muted" style={{ fontSize: 14 }}>Las notificaciones todavía no están configuradas en el servidor.</p>
      ) : (
        <>
          {status.data && <p style={{ fontSize: 14 }}>{status.data.devices > 0 ? `Activas en ${status.data.devices} dispositivo${status.data.devices > 1 ? 's' : ''}.` : 'No están activas todavía.'}</p>}
          <div className="grid2">
            <button className="btn primary" onClick={enable} disabled={busy}>Activar aquí</button>
            <button className="btn" onClick={test} disabled={!status.data?.devices} style={{ background: 'var(--surface-2)' }}>Probar</button>
          </div>
        </>
      )}
    </section>
  )
}

function ShortcutsSection() {
  const toast = useToast()
  const list = useQuery({ queryKey: ['api-keys'], queryFn: () => api.get<ApiKey[]>('/api-keys') })
  const [fresh, setFresh] = useState<string | null>(null)

  const create = async () => {
    try {
      const res = await api.post<{ key: string }>('/api-keys', { name: 'Atajos del iPhone' })
      setFresh(res.key)
      await list.refetch()
    } catch (e) {
      toast(errorMessage(e))
    }
  }
  const remove = async (k: ApiKey) => {
    if (!window.confirm('¿Borrar esta llave? Los Atajos que la usan dejan de funcionar.')) return
    await api.del(`/api-keys/${k._id}`).catch((e) => toast(errorMessage(e)))
    await list.refetch()
  }
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast('Copiado.')
    } catch {
      toast('No se pudo copiar. Mantené presionado el texto para copiarlo.')
    }
  }

  return (
    <section className="card stack" aria-labelledby="atajos">
      <h2 id="atajos" className="section-title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><IconKey size={20} />Atajos de iPhone</h2>
      <p className="muted" style={{ fontSize: 14 }}>Registrá gastos con Apple Pay, con tu voz o con Siri sin abrir la app. Necesitás una llave para los Atajos.</p>
      {fresh && (
        <div style={{ background: 'var(--accent-soft)', borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>Copiala ahora: no se vuelve a mostrar.</span>
          <code style={{ wordBreak: 'break-all', fontSize: 13, userSelect: 'all' }}>{fresh}</code>
          <div className="grid2">
            <button className="btn sm primary" onClick={() => copy(fresh)}><IconCopy size={16} />Copiar llave</button>
            <button className="btn sm" onClick={() => copy(`${location.origin}/api/v1`)}>Copiar URL</button>
          </div>
        </div>
      )}
      {list.data?.map((k) => (
        <div key={k._id} className="row-between">
          <span className="row-main"><span>{k.name}</span><span className="row-sub">{k.prefix}… · {k.lastUsedAt ? `usada ${shortDate(k.lastUsedAt)}` : 'sin usar'}</span></span>
          <button className="icon-btn" aria-label={`Borrar ${k.name}`} onClick={() => remove(k)} style={{ color: 'var(--warn)', background: 'var(--surface-2)' }}><IconTrash size={18} /></button>
        </div>
      ))}
      <div className="grid2">
        <button className="btn primary" onClick={create}>Crear llave</button>
        <a className="btn" href={GUIDE_URL} target="_blank" rel="noreferrer" style={{ background: 'var(--surface-2)' }}>Ver la guía</a>
      </div>
    </section>
  )
}

function CategoriesSection() {
  const toast = useToast()
  const qc = useQueryClient()
  const { data = [] } = useCategories()
  const [name, setName] = useState('')
  const [icon, setIcon] = useState('')
  const custom = data.filter((c) => !c.isDefault)

  const add = async () => {
    if (!name.trim()) return
    try {
      await api.post('/categories', { name: name.trim(), icon: icon.trim() || '🏷️' })
      setName('')
      setIcon('')
      await qc.invalidateQueries({ queryKey: keys.categories })
    } catch (e) {
      toast(errorMessage(e))
    }
  }
  const remove = async (key: string, label: string) => {
    if (!window.confirm(`¿Borrar "${label}"? Sus movimientos pasan a Otros.`)) return
    await api.del(`/categories/${key}`).catch((e) => toast(errorMessage(e)))
    await qc.invalidateQueries({ queryKey: keys.categories })
  }

  return (
    <section className="card stack" aria-labelledby="cats">
      <h2 id="cats" className="section-title">Categorías</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {data.filter((c) => c.isDefault).map((c) => <span key={c.key} className="chip" style={{ background: 'var(--surface-2)', height: 32, fontSize: 13 }}>{c.icon} {c.name}</span>)}
      </div>
      {custom.map((c) => (
        <div key={c.key} className="row-between">
          <span>{c.icon} {c.name}</span>
          <button className="icon-btn" aria-label={`Borrar ${c.name}`} onClick={() => remove(c.key, c.name)} style={{ color: 'var(--warn)', background: 'var(--surface-2)' }}><IconTrash size={18} /></button>
        </div>
      ))}
      <div style={{ display: 'grid', gridTemplateColumns: '64px 1fr', gap: 8 }}>
        <input className="input" aria-label="Emoji" value={icon} onChange={(e) => setIcon(e.target.value)} placeholder="⚽" style={{ textAlign: 'center', fontSize: 20 }} />
        <input className="input" aria-label="Nombre de la categoría" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nueva categoría" />
      </div>
      <button className="btn" onClick={add} style={{ color: 'var(--accent)', background: 'var(--accent-soft)' }}>Agregar categoría</button>
    </section>
  )
}
