'use client'

import { toast } from 'sonner'
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import ConfirmDialog from '@/components/ui/ConfirmDialog'

export { toast }

// Promise-based confirm. Mounts a ConfirmDialog into a temporary div.
// Usage: const ok = await confirm({ title, message, danger, confirmText, cancelText })
export function confirm({ title = 'Confirm', message = '', danger = false, confirmText = 'Confirm', cancelText = 'Cancel' } = {}) {
  return new Promise((resolve) => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)

    const cleanup = () => {
      setTimeout(() => {
        try { root.unmount() } catch (_e) { /* ignore */ }
        if (container.parentNode) container.parentNode.removeChild(container)
      }, 200)
    }

    const handleResolve = (value) => {
      resolve(value)
      cleanup()
    }

    root.render(createElement(ConfirmDialog, {
      open: true,
      title,
      message,
      danger,
      confirmText,
      cancelText,
      onConfirm: () => handleResolve(true),
      onCancel: () => handleResolve(false)
    }))
  })
}
