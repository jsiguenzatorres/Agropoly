import { describe, it, expect } from 'vitest'
import type { NetworkInterfaceInfo } from 'node:os'
import { canSeeAddresses, lanAddresses } from './lib/lan-address'
import networkRoutes from './api/network'

const ip = (address: string, internal = false) =>
  ({ address, family: 'IPv4', internal }) as NetworkInterfaceInfo

describe('direcciones para compartir', () => {
  it('pone primero la red de la oficina y deja fuera las redes internas de la computadora', () => {
    const found = lanAddresses({
      'vEthernet (WSL)': [ip('172.20.0.1')],
      'vEthernet (Externo)': [ip('172.21.0.2')],
      'Ethernet 2':      [ip('10.1.2.3')],
      'Wi-Fi':           [ip('192.168.1.20')],
      'Loopback':        [ip('127.0.0.1', true)],
      'Sin red':         [ip('169.254.10.10')],
    })
    expect(found).toEqual(['192.168.1.20', '10.1.2.3', '172.21.0.2'])
    // Si no hay otra, se muestra lo que haya antes que nada
    expect(lanAddresses({ 'vEthernet (WSL)': [ip('172.20.0.1')] })).toEqual(['172.20.0.1'])
  })

  it('solo se muestran a quien abrió el juego en la misma computadora', () => {
    expect(canSeeAddresses('127.0.0.1', 'localhost', undefined)).toBe(true)
    expect(canSeeAddresses('::1', '[::1]', undefined)).toBe(true)
    expect(canSeeAddresses('192.168.1.30', 'localhost', undefined)).toBe(false)
    // Detrás de Nginx (conexión local, nombre público) y con el servidor cerrado a la red
    expect(canSeeAddresses('127.0.0.1', 'juego.ejemplo.com', undefined)).toBe(false)
    expect(canSeeAddresses('127.0.0.1', 'localhost', '127.0.0.1')).toBe(false)
  })

  it('sin una conexión local comprobada, la ruta no existe', async () => {
    expect((await networkRoutes.request('http://localhost/')).status).toBe(404)
  })
})
