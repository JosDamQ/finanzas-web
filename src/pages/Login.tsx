import { useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { IconFace } from '../components/Icons'
import { Loading } from '../components/States'
import { api, errorMessage } from '../lib/api'
import { loginWithFaceId, supportsFaceId } from '../lib/passkeys'
import { keys, useMe } from '../lib/queries'
import type { User } from '../lib/types'

export default function Login() {
  const me = useMe()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'face' | 'password' | null>(null)

  if (me.isLoading) return <Loading />
  if (me.data) return <Navigate to="/" replace />

  const done = (user: User, offerFaceId = false) => {
    qc.setQueryData(keys.me, user)
    navigate('/', { replace: true, state: { offerFaceId } })
  }

  const face = async () => {
    setError(null)
    setBusy('face')
    try {
      const user = await loginWithFaceId()
      if (user) done(user)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Escribí tu correo y tu contraseña.')
      return
    }
    setBusy('password')
    try {
      const { user } = await api.post<{ user: User }>('/users/login', { email: email.trim(), password })
      done(user, supportsFaceId())
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <main className="app screen full" style={{ alignItems: 'center', textAlign: 'center', paddingTop: 'calc(env(safe-area-inset-top) + 72px)' }}>
      {supportsFaceId() && (
        <>
          <button
            onClick={face}
            disabled={busy !== null}
            aria-label="Entrar con Face ID"
            style={{
              width: 120, height: 120, borderRadius: 36, border: 0, background: 'var(--accent)', color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 14px 30px rgba(43,78,230,0.30)',
            }}
          >
            <IconFace size={56} stroke={1.4} />
          </button>
          <h1 style={{ margin: '14px 0 0', fontSize: 30, fontWeight: 800, letterSpacing: -0.5 }}>Hola de nuevo</h1>
          <p className="muted">{busy === 'face' ? 'Esperando Face ID…' : 'Tocá para entrar con Face ID'}</p>
        </>
      )}
      {!supportsFaceId() && <h1 style={{ marginTop: 40, fontSize: 30, fontWeight: 800 }}>Finanzas</h1>}

      <div className="spacer" style={{ minHeight: 32 }} />

      <form onSubmit={submit} noValidate style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left' }}>
        <div className="field">
          <label htmlFor="email">Correo</label>
          <input id="email" className={`input${error ? ' error' : ''}`} type="email" inputMode="email" autoComplete="username webauthn" placeholder="tu@correo.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="password">Contraseña</label>
          <input id="password" className={`input${error ? ' error' : ''}`} type="password" autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div aria-live="assertive">{error && <p className="error-text" role="alert">{error}</p>}</div>
        <button className="btn primary big round" type="submit" disabled={busy !== null} style={{ marginTop: 6 }}>
          {busy === 'password' ? 'Entrando…' : 'Entrar'}
        </button>
        <p className="muted" style={{ textAlign: 'center', fontSize: 13 }}>Tu sesión dura 15 días.</p>
      </form>
    </main>
  )
}
