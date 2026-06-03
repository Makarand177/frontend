'use client'

import { Component } from 'react'
import { AlertTriangle } from 'lucide-react'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
    this.handleReset = this.handleReset.bind(this)
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught an error:', error, info?.componentStack)
  }

  componentDidUpdate(prevProps) {
    // Allow callers to clear the error by changing resetKey (e.g. on tab change).
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null })
    }
  }

  handleReset() {
    this.setState({ hasError: false, error: null })
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    if (typeof this.props.fallback === 'function') {
      return this.props.fallback({ error: this.state.error, reset: this.handleReset })
    }

    const message = this.state.error?.message || 'Something unexpected happened while loading this section.'

    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="erp-panel w-full max-w-lg rounded-2xl border border-border p-7">
          <div className="flex items-start gap-4">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
              style={{ borderColor: 'color-mix(in oklch, var(--destructive) 35%, transparent)', color: 'var(--destructive)' }}
            >
              <AlertTriangle size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900">Something went wrong</h2>
              <p className="mt-1 text-sm text-slate-600">
                This module ran into a problem while rendering. Your other work is still safe.
              </p>
              <p className="mt-3 break-words rounded-md bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
                {message}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={this.handleReset}
                  className="rounded-md border border-border bg-card px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-secondary"
                >
                  Try again
                </button>
                <button
                  type="button"
                  onClick={() => { if (typeof window !== 'undefined') window.location.reload() }}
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
}

export default ErrorBoundary
