'use client'

import * as AlertDialog from '@radix-ui/react-alert-dialog'

/**
 * ConfirmDialog
 * Headless Radix AlertDialog wrapped with the sage palette.
 *
 * Props:
 *  - open (boolean): controls visibility
 *  - title (string)
 *  - message (string|node)
 *  - danger (boolean): swap confirm to dusty rose
 *  - confirmText (string)
 *  - cancelText (string)
 *  - onConfirm (fn)
 *  - onCancel  (fn)
 */
export default function ConfirmDialog({
  open,
  title = 'Confirm',
  message = '',
  danger = false,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
}) {
  const handleOpenChange = (next) => {
    // Radix calls this with `false` when the user dismisses via Esc or backdrop.
    if (!next && onCancel) onCancel()
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={handleOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay
          className="fixed inset-0 z-[100] bg-slate-950/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0"
          style={{ animationDuration: '160ms' }}
        />
        <AlertDialog.Content
          onEscapeKeyDown={() => onCancel && onCancel()}
          className="fixed left-1/2 top-1/2 z-[101] w-[calc(100vw-2rem)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95"
          style={{ animationDuration: '180ms' }}
        >
          <div
            className="rounded-2xl bg-[var(--bg-surface)] p-6 shadow-[0_24px_60px_rgba(32,36,34,0.22)] ring-1 ring-[var(--line-subtle)]"
          >
            <AlertDialog.Title className="text-lg font-semibold text-[var(--text-primary)]">
              {title}
            </AlertDialog.Title>
            {message ? (
              <AlertDialog.Description className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {message}
              </AlertDialog.Description>
            ) : null}

            <div className="mt-6 flex items-center justify-end gap-2">
              <AlertDialog.Cancel asChild>
                <button
                  type="button"
                  onClick={() => onCancel && onCancel()}
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-[var(--line-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-alt)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  {cancelText}
                </button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <button
                  type="button"
                  onClick={() => onConfirm && onConfirm()}
                  className={
                    danger
                      ? 'inline-flex h-10 items-center justify-center rounded-xl bg-[var(--danger)] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:brightness-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--danger)] focus-visible:ring-offset-2'
                      : 'inline-flex h-10 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--text-on-accent)] shadow-sm transition-colors hover:bg-[var(--accent-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-hover)] focus-visible:ring-offset-2'
                  }
                >
                  {confirmText}
                </button>
              </AlertDialog.Action>
            </div>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
