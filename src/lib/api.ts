// Cliente de la API. La sesión va en una cookie httpOnly (mismo dominio), por eso credentials: 'include'.
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Body = Record<string, unknown> | unknown[] | undefined

async function request<T>(method: string, path: string, body?: Body): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/v1${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Sin conexión. Revisá tu internet e intentá de nuevo.')
  }
  let json: { success?: boolean; message?: string; data?: T } = {}
  try {
    json = await res.json()
  } catch {
    // respuesta vacía o no JSON
  }
  if (!res.ok) {
    throw new ApiError(res.status, json.message || 'Algo salió mal. Intentá de nuevo.')
  }
  return json.data as T
}

/** Igual que request pero devuelve también el mensaje (para mostrarlo en un aviso). */
async function requestWithMessage<T>(method: string, path: string, body?: Body) {
  const res = await fetch(`/api/v1${path}`, {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new ApiError(0, 'Sin conexión. Revisá tu internet e intentá de nuevo.')
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, json.message || 'Algo salió mal. Intentá de nuevo.')
  return { data: json.data as T, message: json.message as string }
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: Body) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body: Body) => request<T>('PUT', path, body),
  patch: <T>(path: string, body: Body) => request<T>('PATCH', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
  postWithMessage: <T>(path: string, body?: Body) => requestWithMessage<T>('POST', path, body ?? {}),
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Algo salió mal.')
