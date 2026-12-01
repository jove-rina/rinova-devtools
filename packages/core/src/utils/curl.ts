import type { NetworkEntry } from '../types'

const SHELL_UNSAFE = /[^\w@%+=:,./-]/

export function shellQuote(value: string): string {
  if (value === '') return "''"
  if (!SHELL_UNSAFE.test(value)) return value
  return `'${value.replace(/'/g, `'\\''`)}'`
}

/** 把一条网络记录转成可直接粘到终端的 cURL */
export function toCurl(entry: Pick<NetworkEntry, 'method' | 'url' | 'requestHeaders' | 'requestBody'>): string {
  let url = entry.url
  try {
    url = new URL(url, typeof document === 'undefined' ? undefined : document.baseURI).href
  } catch {
    // Keep the recorded URL if it cannot be resolved.
  }
  const glob = /[\[\]{}]/.test(url) ? ' --globoff' : ''
  const parts = [`curl${glob} --url ${shellQuote(url)}`]
  if (entry.method === 'HEAD') parts.push('--head')
  else if (entry.method && entry.method !== 'GET') parts.push(`-X ${shellQuote(entry.method)}`)

  for (const [key, value] of Object.entries(entry.requestHeaders ?? {})) {
    parts.push(`-H ${shellQuote(value === '' ? `${key};` : `${key}: ${value}`)}`)
  }

  if (entry.requestBody !== undefined) {
    parts.push(`--data-raw ${shellQuote(entry.requestBody)}`)
  }

  return parts.join(' \\\n  ')
}
