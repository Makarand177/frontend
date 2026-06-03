'use client'

const LEGACY_API_BASES = ['http://localhost:5000', 'http://127.0.0.1:5000']
const API_PATH_PREFIX = '/api'

function trimTrailingSlashes(value = '') {
  return String(value || '').trim().replace(/\/+$/, '')
}

function ensureLeadingSlash(value = '') {
  if (!value) {
    return '/'
  }

  return value.startsWith('/') ? value : `/${value}`
}

function isApiPath(pathname = '') {
  return pathname === API_PATH_PREFIX || pathname.startsWith(`${API_PATH_PREFIX}/`)
}

function getWindowOrigin() {
  return typeof window !== 'undefined' ? window.location.origin : ''
}

function parseUrl(value) {
  if (typeof value !== 'string' || !value) {
    return null
  }

  try {
    return new URL(value, getWindowOrigin() || 'http://localhost')
  } catch (_error) {
    return null
  }
}

function joinApiBase(base, path) {
  const normalizedBase = trimTrailingSlashes(base)
  const normalizedPath = ensureLeadingSlash(path)

  if (!normalizedBase) {
    return normalizedPath
  }

  const baseEndsWithApi = normalizedBase === API_PATH_PREFIX || normalizedBase.endsWith(API_PATH_PREFIX)
  if (baseEndsWithApi && isApiPath(normalizedPath)) {
    return `${normalizedBase}${normalizedPath.slice(API_PATH_PREFIX.length)}`
  }

  return `${normalizedBase}${normalizedPath}`
}

const configuredApiBase = trimTrailingSlashes(process.env.NEXT_PUBLIC_API_BASE)
const configuredApiRoot = joinApiBase(configuredApiBase, API_PATH_PREFIX)

export const API_BASE = configuredApiBase

export function isApiRequestUrl(url = '') {
  if (typeof url !== 'string' || !url) {
    return false
  }

  if (isApiPath(url)) {
    return true
  }

  if (LEGACY_API_BASES.some((legacyBase) => url.startsWith(legacyBase))) {
    return true
  }

  if (configuredApiRoot && url.startsWith(configuredApiRoot)) {
    return true
  }

  const parsedUrl = parseUrl(url)
  if (!parsedUrl) {
    return false
  }

  if (isApiPath(parsedUrl.pathname)) {
    return true
  }

  return false
}

export function normalizeApiRequestUrl(url = '') {
  if (typeof url !== 'string') {
    return url
  }

  if (isApiPath(url)) {
    return joinApiBase(API_BASE, url)
  }

  const matchingLegacyBase = LEGACY_API_BASES.find((legacyBase) => url.startsWith(legacyBase))
  if (matchingLegacyBase) {
    return joinApiBase(API_BASE, url.slice(matchingLegacyBase.length))
  }

  const parsedUrl = parseUrl(url)
  if (parsedUrl && parsedUrl.origin === getWindowOrigin() && isApiPath(parsedUrl.pathname)) {
    return joinApiBase(API_BASE, `${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`)
  }

  return url
}

export function buildApiUrl(path = '') {
  if (typeof path !== 'string') {
    return path
  }

  if (path.startsWith('http://') || path.startsWith('https://')) {
    return normalizeApiRequestUrl(path)
  }

  return joinApiBase(API_BASE, path)
}

function getStoredToken() {
  if (typeof window === 'undefined') {
    return null
  }

  return localStorage.getItem('mk_token')
}

function resolveAbsoluteUrl(path) {
  return buildApiUrl(path)
}

async function readResponseError(response) {
  const contentType = response.headers.get('Content-Type') || ''

  if (contentType.includes('application/json')) {
    try {
      const payload = await response.json()
      return payload?.error || payload?.message || `Request failed with status ${response.status}`
    } catch (_error) {
      return `Request failed with status ${response.status}`
    }
  }

  try {
    const text = await response.text()
    return text || `Request failed with status ${response.status}`
  } catch (_error) {
    return `Request failed with status ${response.status}`
  }
}

function extractFileName(response, fallbackName = 'download') {
  const disposition = response.headers.get('Content-Disposition') || ''
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    return decodeURIComponent(utf8Match[1])
  }

  const plainMatch = disposition.match(/filename="?([^";]+)"?/i)
  if (plainMatch?.[1]) {
    return plainMatch[1]
  }

  return fallbackName
}

function appendDownloadFlag(path) {
  return path.includes('?') ? `${path}&download=1` : `${path}?download=1`
}

export function buildAuthenticatedApiUrl(path) {
  return resolveAbsoluteUrl(path)
}

export async function fetchAuthenticatedApi(path, init = {}) {
  const headers = new Headers(init.headers || {})
  const token = getStoredToken()

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  return fetch(buildAuthenticatedApiUrl(path), {
    ...init,
    headers
  })
}

export async function fetchAuthenticatedObjectUrl(path, init = {}, fallbackName = 'download') {
  const response = await fetchAuthenticatedApi(path, init)
  if (!response.ok) {
    throw new Error(await readResponseError(response))
  }

  const blob = await response.blob()
  return {
    objectUrl: window.URL.createObjectURL(blob),
    fileName: extractFileName(response, fallbackName),
    contentType: response.headers.get('Content-Type') || blob.type || ''
  }
}

export function revokeObjectUrl(objectUrl) {
  if (typeof window !== 'undefined' && objectUrl) {
    window.URL.revokeObjectURL(objectUrl)
  }
}

function openLoadingWindow(target) {
  const popup = window.open('about:blank', target)

  if (popup) {
    try {
      popup.opener = null
    } catch (_error) {
      // Some browsers may block assigning opener; ignore and continue.
    }

    if (popup.document) {
      popup.document.title = 'Loading...'
      popup.document.body.innerHTML = '<p style="font-family: sans-serif; padding: 24px;">Loading document...</p>'
    }
  }

  return popup
}

function openObjectUrlFallback(objectUrl, target) {
  const link = document.createElement('a')
  link.href = objectUrl
  link.target = target
  link.rel = 'noopener noreferrer'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

export async function openAuthenticatedApiUrl(path, target = '_blank') {
  if (typeof window === 'undefined') {
    return null
  }

  const popup = openLoadingWindow(target)

  try {
    const { objectUrl } = await fetchAuthenticatedObjectUrl(path)
    if (popup && !popup.closed) {
      popup.location.replace(objectUrl)
    } else {
      openObjectUrlFallback(objectUrl, target)
    }

    window.setTimeout(() => revokeObjectUrl(objectUrl), 60_000)
    return popup
  } catch (error) {
    if (popup) {
      popup.close()
    }
    throw error
  }
}

export async function downloadAuthenticatedApiUrl(path, fallbackFileName = 'download') {
  if (typeof window === 'undefined') {
    return null
  }

  const { objectUrl, fileName } = await fetchAuthenticatedObjectUrl(
    appendDownloadFlag(path),
    {},
    fallbackFileName
  )

  const link = document.createElement('a')
  link.href = objectUrl
  link.download = fileName || fallbackFileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  window.setTimeout(() => revokeObjectUrl(objectUrl), 1000)
  return fileName
}

export function buildProtectedFileApiPath(resource, recordId, slot = '') {
  const encodedResource = encodeURIComponent(String(resource || '').trim())
  const encodedRecordId = encodeURIComponent(String(recordId || '').trim())
  const encodedSlot = slot ? `/${encodeURIComponent(String(slot).trim())}` : ''
  return `/api/files/${encodedResource}/${encodedRecordId}${encodedSlot}`
}

export async function openProtectedFile(resource, recordId, slot = '') {
  return openAuthenticatedApiUrl(buildProtectedFileApiPath(resource, recordId, slot))
}

export async function downloadProtectedFile(resource, recordId, slot = '', fallbackFileName = 'download') {
  return downloadAuthenticatedApiUrl(
    buildProtectedFileApiPath(resource, recordId, slot),
    fallbackFileName
  )
}

export async function fetchProtectedFileObjectUrl(resource, recordId, slot = '', fallbackFileName = 'download') {
  return fetchAuthenticatedObjectUrl(
    buildProtectedFileApiPath(resource, recordId, slot),
    {},
    fallbackFileName
  )
}
