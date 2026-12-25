// Entrada del equipo BFA, para el editor de historias y el panel de datos.

import { useState } from 'react'
import { adminLogin, type LoginResult } from '../../lib/historias-api'

const FAILURES: Record<Exclude<LoginResult, 'ok'>, string> = {
  wrong: 'Contraseña incorrecta',
  wait:  'Demasiados intentos. Esperá 15 minutos.',
  off:   'El panel está desactivado: falta definir la contraseña en el servidor.',
}

export function AdminLogin({ intro, onSuccess }: { intro: string; onSuccess: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const result = await adminLogin(password)
      if (result === 'ok') onSuccess()
      else setError(FAILURES[result])
    } catch {
      setError('No se pudo conectar con el servidor')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="max-w-sm mx-auto glass-card p-6 mt-12">
      <p className="text-bfa-cream/70 text-sm mb-4">{intro}</p>
      <label className="block text-xs font-mono text-bfa-cream/50 uppercase tracking-wider mb-1">Contraseña</label>
      <input
        type="password" autoFocus
        value={password}
        onChange={e => setPassword(e.target.value)}
        className="w-full bg-bfa-deep/60 border border-bfa-cream/15 rounded-lg px-3 py-2 text-bfa-cream font-mono focus:border-bfa-gold-500/60 focus:outline-none"
        placeholder="••••••••"
      />
      {error && <p className="text-bfa-red text-xs mt-2 font-mono">{error}</p>}
      <button type="submit" disabled={busy || !password} className="btn-gold w-full mt-4 disabled:opacity-50">
        {busy ? 'Verificando…' : 'Ingresar'}
      </button>
      <p className="text-bfa-cream/30 text-[10px] mt-4 font-mono text-center">
        Es la variable <code className="text-bfa-gold-500/70">ADMIN_PASSWORD</code> del servidor. En la
        versión de red interna, si no está definida, la ventana del servidor muestra una temporal.
      </p>
    </form>
  )
}
