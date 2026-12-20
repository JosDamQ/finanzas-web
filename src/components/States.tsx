import { errorMessage } from '../lib/api'

export const Loading = () => <div className="spinner" role="status" aria-label="Cargando" />

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className="empty" role="alert">
      <span>{errorMessage(error)}</span>
      {retry && <button className="btn sm primary" onClick={retry}>Reintentar</button>}
    </div>
  )
}
