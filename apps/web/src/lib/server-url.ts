// Dónde está el servidor. Compilada sin variables, la web usa la misma dirección desde la que se
// abrió: el mismo paquete sirve en la red interna y en internet sin volver a compilar.

const dev = import.meta.env.DEV

/** Prefijo de la API; vacío = misma dirección. */
export const API_BASE: string = import.meta.env.VITE_API_URL || (dev ? 'http://localhost:2567' : '')

export const WS_URL: string = import.meta.env.VITE_COLYSEUS_URL
  || (dev ? 'ws://localhost:2567' : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`)
