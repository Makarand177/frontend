'use client'

import { useEffect } from 'react'
import { AlertTriangle } from 'lucide-react'

export default function Error({ error, reset }) {
  useEffect(() => {
    console.error('App Router error boundary:', error)
  }, [error])

  const handleGoToDashboard = () => {
    if (typeof window !== 'undefined') {
      window.location.hash = 'dashboard'
    }
    reset()
  }

  const handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload()
    }
  }

  const message = error?.message || 'An unexpected error stopped this screen from loading.'

  return (
    <div className="erp-shell flex min-h-screen items-center justify-center p-6">
      <div className="erp-panel w-full max-w-xl rounded-2xl border border-border p-8">
        <div className="flex items-start gap-4">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border"
            style={{ borderColor: 'color-mix(in oklch, var(--destructive) 35%, transparent)', color: 'var(--destructive)' }}
          >
            <AlertTriangle size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold text-slate-900">Something went wrong</h1>
            <p className="mt-1 text-sm text-slate-600">
              We hit a problem while preparing this view. Your data is safe — try the action below to recover.
            </p>
            <p className="mt-4 break-words rounded-md bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
              {message}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => reset()}
                className="rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={handleGoToDashboard}
                className="rounded-md border border-border bg-card px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-secondary"
              >
                Go to Dashboard
              </button>
              <button
                type="button"
                onClick={handleReload}
                className="rounded-md border border-border px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-secondary"
              >
                Reload page
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
