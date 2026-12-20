import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { api, ApiError } from './api'
import type { User } from './types'

export const supportsFaceId = () => browserSupportsWebAuthn()

/** El usuario canceló el Face ID: no es un error que haya que mostrar fuerte. */
const cancelled = (e: unknown) => e instanceof Error && (e.name === 'NotAllowedError' || e.name === 'AbortError')

export async function loginWithFaceId(): Promise<User | null> {
  const { options, challengeId } = await api.post<{ options: Parameters<typeof startAuthentication>[0]['optionsJSON']; challengeId: string }>('/passkeys/login/options')
  let response
  try {
    response = await startAuthentication({ optionsJSON: options })
  } catch (e) {
    if (cancelled(e)) return null
    throw new ApiError(400, 'No se pudo usar Face ID en este dispositivo.')
  }
  const { user } = await api.post<{ user: User }>('/passkeys/login/verify', { challengeId, response })
  return user
}

export async function registerFaceId(name = 'iPhone'): Promise<boolean> {
  const { options, challengeId } = await api.post<{ options: Parameters<typeof startRegistration>[0]['optionsJSON']; challengeId: string }>('/passkeys/register/options')
  let response
  try {
    response = await startRegistration({ optionsJSON: options })
  } catch (e) {
    if (cancelled(e)) return false
    if (e instanceof Error && e.name === 'InvalidStateError') throw new ApiError(400, 'Este dispositivo ya tiene Face ID activado.')
    throw new ApiError(400, 'No se pudo activar Face ID en este dispositivo.')
  }
  await api.post('/passkeys/register/verify', { challengeId, response, name })
  return true
}
