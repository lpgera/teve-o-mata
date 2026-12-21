import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { encodeObjectToIso88592FormData } from './teveclub-client.ts'

describe('encodeObjectToIso88592FormData', () => {
  it('returns an empty string for an empty object', () => {
    assert.equal(encodeObjectToIso88592FormData({}), '')
  })

  it('joins key-value pairs with = and &', () => {
    assert.equal(
      encodeObjectToIso88592FormData({ x: '34', y: '33', login: 'Gyere' }),
      'x=34&y=33&login=Gyere',
    )
  })

  it('keeps empty values', () => {
    assert.equal(encodeObjectToIso88592FormData({ a: '', b: 'c' }), 'a=&b=c')
  })

  it('leaves unreserved characters unencoded', () => {
    const unreserved = 'ABCXYZabcxyz0123456789-._~'
    assert.equal(encodeObjectToIso88592FormData({ v: unreserved }), `v=${unreserved}`)
  })

  it('encodes spaces as +', () => {
    assert.equal(encodeObjectToIso88592FormData({ login: 'Gyere ide!' }), 'login=Gyere+ide%21')
  })

  it('percent-encodes reserved ASCII characters with uppercase hex', () => {
    assert.equal(
      encodeObjectToIso88592FormData({ v: '+&=%/?#!*\'()' }),
      'v=%2B%26%3D%25%2F%3F%23%21%2A%27%28%29',
    )
  })

  it('percent-encodes control characters with two hex digits', () => {
    assert.equal(encodeObjectToIso88592FormData({ v: '\0\t\n\r\x7f' }), 'v=%00%09%0A%0D%7F')
  })

  it('encodes keys the same way as values', () => {
    assert.equal(encodeObjectToIso88592FormData({ 'a b&c': 'd' }), 'a+b%26c=d')
  })

  it('encodes Hungarian accented characters as single bytes', () => {
    assert.equal(
      encodeObjectToIso88592FormData({ v: 'áéíóöőúüűÁÉÍÓÖŐÚÜŰ' }),
      'v=%E1%E9%ED%F3%F6%F5%FA%FC%FB%C1%C9%CD%D3%D6%D5%DA%DC%DB',
    )
  })

  it('encodes a camel name the same way as the website', () => {
    // https://teveclub.hu/leltar.pet?tevenev=E.L.S.%D5
    assert.equal(encodeObjectToIso88592FormData({ tevenev: 'E.L.S.Ő' }), 'tevenev=E.L.S.%D5')
  })

  it('encodes the full 0x80-0xFF range', () => {
    const decoder = new TextDecoder('iso-8859-2')
    let input = ''
    let expected = ''
    for (let code = 0x80; code <= 0xff; code++) {
      input += decoder.decode(Uint8Array.of(code))
      expected += `%${code.toString(16).toUpperCase()}`
    }
    assert.equal(encodeObjectToIso88592FormData({ v: input }), `v=${expected}`)
  })

  it('matches URLSearchParams output for ASCII input', () => {
    const data = { tevenev: 'Pupos Teve', pass: 'jel+szo&=100%*~', login: 'Gyere!' }
    // The only ASCII differences: URLSearchParams leaves * unencoded and encodes ~
    assert.equal(
      encodeObjectToIso88592FormData(data),
      new URLSearchParams(data).toString().replaceAll('*', '%2A').replaceAll('%7E', '~'),
    )
  })

  it('round-trips through iso-8859-2 bytes', () => {
    const data = { tevenev: 'Púpos Tevő', pass: 'jel+szó&=100%ű', login: 'Gyere!' }
    const decodePart = (part: string) => new TextDecoder('iso-8859-2').decode(Buffer.from(
      part.replaceAll('+', '%20').replace(/%([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))),
      'latin1',
    ))
    const decoded = encodeObjectToIso88592FormData(data)
      .split('&')
      .map((pair) => pair.split('=').map(decodePart))
    assert.deepEqual(Object.fromEntries(decoded), data)
  })

  it('throws on characters outside the ISO-8859-2 range', () => {
    assert.throws(
      () => encodeObjectToIso88592FormData({ v: 'Tevõ' }),
      { message: 'Character out of iso-8859-2 range: 245' },
    )
    assert.throws(() => encodeObjectToIso88592FormData({ v: 'û' }), /out of iso-8859-2 range/)
    assert.throws(() => encodeObjectToIso88592FormData({ v: '€' }), /out of iso-8859-2 range/)
    assert.throws(() => encodeObjectToIso88592FormData({ v: '😀' }), /out of iso-8859-2 range/)
  })

  it('throws on invalid characters in keys too', () => {
    assert.throws(() => encodeObjectToIso88592FormData({ 'kulcs_õ': 'v' }), /out of iso-8859-2 range/)
  })
})
