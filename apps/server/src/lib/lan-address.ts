// Direcciones con las que otras computadoras de la red pueden entrar al juego.

import type { NetworkInterfaceInfo } from 'node:os'
import { isLoopback } from './client-ip'

// Redes que solo existen dentro de esta computadora: nadie más puede entrar por ellas
const HOST_ONLY = /default switch|wsl|virtualbox|vmware|docker/i
// Puede que sirvan (un servidor con Hyper-V puede tener ahí su única dirección): van al final
const DOUBTFUL = /virtual|vethernet|hyper-v|bluetooth|vpn|zerotier|tailscale/i

const rangeScore = (address: string): number =>
  address.startsWith('192.168.') ? 0
    : address.startsWith('10.') ? 1
      : /^172\.(1[6-9]|2\d|3[01])\./.test(address) ? 2 : 3

/** Las IPv4 de la computadora, la más probable primero. */
export function lanAddresses(interfaces: NodeJS.Dict<NetworkInterfaceInfo[]>): string[] {
  const found: { address: string; score: number; hostOnly: boolean }[] = []
  for (const [name, list] of Object.entries(interfaces)) {
    for (const { family, internal, address } of list ?? []) {
      // 169.254.x es la dirección que pone Windows cuando no hay red
      if (family !== 'IPv4' || internal || address.startsWith('169.254.')) continue
      const hostOnly = HOST_ONLY.test(name)
      found.push({ address, hostOnly, score: (hostOnly || DOUBTFUL.test(name) ? 10 : 0) + rangeScore(address) })
    }
  }
  const reachable = found.filter(f => !f.hostOnly)
  const list = reachable.length ? reachable : found
  return [...new Set(list.sort((a, b) => a.score - b.score).map(f => f.address))]
}

/**
 * Solo se le dice a quien abrió el juego en esta misma computadora como "localhost". Se mira también
 * el nombre pedido (detrás de Nginx la conexión es local pero el nombre es el público) y que el
 * servidor atienda a la red (con HOST=127.0.0.1 nadie más podría entrar por esas direcciones).
 */
export function canSeeAddresses(ip: string, hostname: string, bindHost: string | undefined): boolean {
  if (bindHost && (bindHost === 'localhost' || isLoopback(bindHost))) return false
  return isLoopback(ip) && ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
}
