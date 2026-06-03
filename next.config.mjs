import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const configuredApiBase = String(process.env.NEXT_PUBLIC_API_BASE || '').trim().replace(/\/+$/, '')
const isDevelopment = process.env.NODE_ENV !== 'production'
const devProxyApiBase = (() => {
  const configuredProxyBase = String(
    process.env.INTERNAL_API_BASE || process.env.NEXT_PUBLIC_API_BASE || ''
  ).trim().replace(/\/+$/, '')

  if (configuredProxyBase && !configuredProxyBase.startsWith('/')) {
    return configuredProxyBase
  }

  return ''
})()
let apiConnectSrc = ''

if (configuredApiBase && !configuredApiBase.startsWith('/')) {
  try {
    apiConnectSrc = new URL(configuredApiBase).origin
  } catch (_error) {
    apiConnectSrc = ''
  }
}

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${apiConnectSrc ? ` ${apiConnectSrc}` : ''}${isDevelopment ? " ws: http://localhost:3000 http://127.0.0.1:3000 ws://localhost:3005 http://localhost:3005 ws://127.0.0.1:3005 http://127.0.0.1:3005" : ''}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'"
].join('; ')

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    if (!devProxyApiBase) {
      return []
    }

    return [
      {
        source: '/api/:path*',
        destination: `${devProxyApiBase}/api/:path*`
      }
    ]
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=()' }
        ]
      }
    ]
  },
  turbopack: {
    root: __dirname
  }
}

export default nextConfig;
