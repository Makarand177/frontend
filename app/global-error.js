'use client'

import { useEffect } from 'react'

export default function GlobalError({ error, reset }) {
  useEffect(() => {
    console.error('Global error boundary:', error)
  }, [error])

  const handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload()
    }
  }

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          background: '#f1f5f9',
          color: '#0f172a',
          fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px'
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 560,
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 18,
            padding: 28,
            boxShadow: '0 12px 30px rgba(15, 23, 42, 0.06)'
          }}
        >
          <h1 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Something went wrong</h1>
          <p style={{ marginTop: 8, fontSize: 14, color: '#475569' }}>
            The application could not load. Please try again or reload the page.
          </p>
          <pre
            style={{
              marginTop: 16,
              padding: '10px 12px',
              background: '#f8fafc',
              borderRadius: 8,
              fontSize: 12,
              color: '#334155',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word'
            }}
          >
            {error?.message || 'Unknown error'}
          </pre>
          <div style={{ marginTop: 20, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                background: '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: 8,
                padding: '8px 14px',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Try again
            </button>
            <button
              type="button"
              onClick={handleReload}
              style={{
                background: '#ffffff',
                color: '#334155',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                padding: '8px 14px',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Reload page
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
