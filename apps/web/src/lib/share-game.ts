// Qué dirección pasar cuando alguien quiere compartir el juego.

export const SHARE_TEXT = '¡Vení a jugar AGROPOLY BFA, el juego de mesa del Banco de Fomento Agropecuario!'

/** Lo que responde /api/network en la computadora que tiene el juego. */
export interface Network { addresses: string[]; name: string }

export const isLocalHost = (host: string): boolean =>
  host === 'localhost' || host.endsWith('.localhost') || host === '[::1]' || /^127\./.test(host)

/** Direcciones que solo abren dentro de una misma red: ahí WhatsApp e Internet no sirven. */
export function isPrivateHost(host: string): boolean {
  if (isLocalHost(host)) return true
  if (/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return true
  if (/^\[f[cde]/i.test(host)) return true
  if (!host.includes('.') && !host.includes(':')) return true   // nombre de computadora
  return /\.(local|lan|internal|intranet)$/i.test(host)
}

/**
 * La primera es la que se muestra; las demás, por si esa no abre. Desde "localhost" se cambia por las
 * direcciones de la computadora, que son las que sirven a los demás. Vacío: no hay qué compartir.
 */
export function shareUrls(
  page: { protocol: string; hostname: string; port: string },
  network: Network | null,
): string[] {
  const url = (host: string) => `${page.protocol}//${host}${page.port ? `:${page.port}` : ''}`
  if (!isLocalHost(page.hostname)) return [url(page.hostname)]
  if (!network?.addresses.length) return []
  // Con certificado (https) el navegador acepta el nombre de la computadora, no su IP
  const hosts = page.protocol === 'https:'
    ? [network.name, ...network.addresses]
    : [...network.addresses, network.name]
  return hosts.filter(Boolean).map(url)
}

export const whatsappUrl = (url: string): string =>
  `https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT} ${url}`)}`
