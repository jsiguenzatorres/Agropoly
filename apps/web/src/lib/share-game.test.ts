import { describe, it, expect } from 'vitest'
import { isPrivateHost, shareUrls, whatsappUrl } from './share-game'

const network = { addresses: ['192.168.1.20', '10.0.0.5'], name: 'PC-JUEGO' }

describe('compartir el juego', () => {
  it('en la web comparte la dirección con la que se abrió', () => {
    expect(shareUrls({ protocol: 'https:', hostname: 'juego.ejemplo.com', port: '' }, null))
      .toEqual(['https://juego.ejemplo.com'])
  })

  it('desde localhost usa las direcciones de la computadora, con el mismo puerto', () => {
    const page = { protocol: 'http:', hostname: 'localhost', port: '2567' }
    expect(shareUrls(page, network)).toEqual([
      'http://192.168.1.20:2567', 'http://10.0.0.5:2567', 'http://PC-JUEGO:2567',
    ])
    expect(shareUrls({ ...page, protocol: 'https:' }, network)[0]).toBe('https://PC-JUEGO:2567')
  })

  it('desde localhost y sin red no ofrece un enlace que no sirve', () => {
    const page = { protocol: 'http:', hostname: '127.0.0.1', port: '2567' }
    expect(shareUrls(page, null)).toEqual([])
    expect(shareUrls(page, { addresses: [], name: 'PC-JUEGO' })).toEqual([])
  })

  it('distingue las direcciones de una red interna de las públicas', () => {
    for (const host of ['localhost', '192.168.1.20', '10.0.0.5', '172.31.0.1', 'PC-JUEGO', 'juego.local']) {
      expect(isPrivateHost(host), host).toBe(true)
    }
    for (const host of ['juego.ejemplo.com', '172.32.0.1', '8.8.8.8']) {
      expect(isPrivateHost(host), host).toBe(false)
    }
  })

  it('el mensaje de WhatsApp lleva el enlace', () => {
    expect(decodeURIComponent(whatsappUrl('https://juego.ejemplo.com'))).toMatch(/AGROPOLY.*https:\/\/juego\.ejemplo\.com$/)
  })
})
