const baseUrl = 'https://teveclub.hu'
const headers = {
  Origin: baseUrl,
  Referer: baseUrl,
}

const decoder = new TextDecoder('iso-8859-2')

// reverse mapping of characters to bytes for iso-8859-2 encoding
const byteByCharacter = new Map(
  Array.from({ length: 256 }, (_, byte) => [decoder.decode(Uint8Array.of(byte)), byte] as const),
)

const encodeIso88592 = (string: string) =>
  string.replace(/[^\w.~-]/g, (char) => {
    if (char === ' ') return '+'
    const byte = byteByCharacter.get(char)
    if (byte === undefined) {
      throw new Error(`Character out of iso-8859-2 range: ${char.charCodeAt(0)}`)
    }
    return `%${byte.toString(16).toUpperCase().padStart(2, '0')}`
  })

export const encodeObjectToIso88592FormData = (object: Record<string, string>) =>
  Object.entries(object)
    .map(([key, value]) => `${encodeIso88592(key)}=${encodeIso88592(value)}`)
    .join('&')

const url = (path: string) => new URL(path, baseUrl).toString()

export default () => {
  let sessionCookie = ''

  const login = async ({ tevenev, pass }: { tevenev: string, pass: string }) => {
    const response = await fetch(url('/'), {
      method: 'POST',
      redirect: 'manual',
      headers: {
        ...headers,
        'Content-type': 'application/x-www-form-urlencoded',
      },
      body: encodeObjectToIso88592FormData({
        tevenev,
        pass,
        x: '34',
        y: '33',
        login: 'Gyere!',
      }),
    })

    if (!/myteve\.pet/.test(response.headers.get('Location') ?? '')) {
      throw new Error('Login was unsuccessful')
    }

    const [, match] = response.headers.get('Set-cookie')?.match(/(SESSION_ID=.*);/) ?? []
    if (!match) {
      throw new Error('Could not retrieve session ID')
    }
    sessionCookie = match

    return decoder.decode(await response.arrayBuffer())
  }

  const get = async ({ path }: { path: string }) => {
    const response = await fetch(url(path), {
      method: 'GET',
      headers: {
        ...headers,
        Cookie: sessionCookie,
      },
    })

    if (!response.ok) {
      throw new Error(`GET ${url(path)} failed: ${response.status} ${response.statusText}`)
    }

    return decoder.decode(await response.arrayBuffer())
  }

  const post = async ({ path, data }: { path: string, data: Record<string, string> }) => {
    const response = await fetch(url(path), {
      method: 'POST',
      headers: {
        ...headers,
        Cookie: sessionCookie,
        'Content-type': 'application/x-www-form-urlencoded',
      },
      body: encodeObjectToIso88592FormData(data),
    })

    if (!response.ok) {
      throw new Error(`POST ${url(path)} failed: ${response.status} ${response.statusText}`)
    }

    if (response.url.includes('nosession.pet')) {
      throw new Error(`POST ${url(path)} failed: session error.`)
    }

    return decoder.decode(await response.arrayBuffer())
  }

  return {
    login,
    get,
    post,
  }
}
