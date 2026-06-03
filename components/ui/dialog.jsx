"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

const DialogContext = React.createContext(null)

const FOCUSABLE_SELECTOR = [
    'a[href]',
    'area[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
].join(',')

function getFocusableElements(container) {
    if (!container) return []
    return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => {
        if (el.hasAttribute('disabled')) return false
        if (el.getAttribute('aria-hidden') === 'true') return false
        return true
    })
}

const Dialog = ({ open, onOpenChange, children }) => {
    const titleId = React.useId()
    const descriptionId = React.useId()
    const containerRef = React.useRef(null)
    const previouslyFocused = React.useRef(null)
    const onOpenChangeRef = React.useRef(onOpenChange)

    React.useEffect(() => {
        onOpenChangeRef.current = onOpenChange
    }, [onOpenChange])

    // Stable identity so the focus-trap effect below doesn't re-run on every parent render
    // when consumers pass an inline `onOpenChange={(open) => ...}` lambda.
    const handleClose = React.useCallback(() => {
        const handler = onOpenChangeRef.current
        if (typeof handler === 'function') handler(false)
    }, [])

    React.useEffect(() => {
        if (!open) return undefined

        previouslyFocused.current = typeof document !== 'undefined' ? document.activeElement : null

        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'

        const focusFirstElement = () => {
            const container = containerRef.current
            if (!container) return
            const focusables = getFocusableElements(container)
            if (focusables.length > 0) {
                focusables[0].focus()
            } else {
                container.setAttribute('tabindex', '-1')
                container.focus()
            }
        }

        const rafId = typeof window !== 'undefined' ? window.requestAnimationFrame(focusFirstElement) : null

        const handleKeyDown = (event) => {
            // Skip if a nested handler (e.g. Radix Select dropdown) already handled the key.
            if (event.defaultPrevented) return

            if (event.key === 'Escape') {
                handleClose()
                return
            }

            if (event.key === 'Tab') {
                const container = containerRef.current
                if (!container) return
                const focusables = getFocusableElements(container)
                if (focusables.length === 0) {
                    event.preventDefault()
                    container.focus()
                    return
                }
                const first = focusables[0]
                const last = focusables[focusables.length - 1]
                const active = document.activeElement
                if (event.shiftKey) {
                    if (active === first || !container.contains(active)) {
                        event.preventDefault()
                        last.focus()
                    }
                } else if (active === last) {
                    event.preventDefault()
                    first.focus()
                }
            }
        }

        window.addEventListener('keydown', handleKeyDown)

        return () => {
            window.removeEventListener('keydown', handleKeyDown)
            if (rafId !== null && typeof window !== 'undefined') {
                window.cancelAnimationFrame(rafId)
            }
            document.body.style.overflow = previousOverflow
            const toRestore = previouslyFocused.current
            if (toRestore && typeof toRestore.focus === 'function') {
                try { toRestore.focus() } catch (_err) { /* noop */ }
            }
            previouslyFocused.current = null
        }
    }, [open])

    if (!open) return null

    return (
        <DialogContext.Provider value={{ titleId, descriptionId, containerRef, onClose: handleClose }}>
            <div className="fixed inset-0 z-50 flex items-center justify-center">
                <div
                    data-slot="dialog-overlay"
                    className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity animate-in fade-in-0"
                    onClick={handleClose}
                    aria-hidden="true"
                />
                {children}
            </div>
        </DialogContext.Provider>
    )
}

const DialogTrigger = ({ children, onClick, ...props }) => {
    return React.cloneElement(children, { onClick, ...props })
}

const DialogContent = React.forwardRef(({ className, children, ...props }, ref) => {
    const ctx = React.useContext(DialogContext)
    const innerRef = React.useRef(null)

    const setRefs = React.useCallback((node) => {
        innerRef.current = node
        if (ctx && ctx.containerRef) {
            ctx.containerRef.current = node
        }
        if (typeof ref === 'function') {
            ref(node)
        } else if (ref) {
            ref.current = node
        }
    }, [ctx, ref])

    return (
        <div
            ref={setRefs}
            role="dialog"
            aria-modal="true"
            aria-labelledby={ctx?.titleId}
            aria-describedby={ctx?.descriptionId}
            className={cn(
                "erp-dialog-glow z-50 grid w-full max-w-lg gap-4 rounded-2xl border border-slate-200/85 bg-white p-6 shadow-lg duration-200 animate-in fade-in-0 zoom-in-95",
                className
            )}
            {...props}
        >
            {children}
        </div>
    )
})
DialogContent.displayName = "DialogContent"

const DialogHeader = ({
    className,
    ...props
}) => (
    <div
        className={cn("flex flex-col space-y-1.5 text-center sm:text-left", className)}
        {...props}
    />
)
DialogHeader.displayName = "DialogHeader"

const DialogFooter = ({
    className,
    ...props
}) => (
    <div
        className={cn(
            "flex flex-col-reverse gap-2 border-t border-slate-200/80 pt-4 sm:flex-row sm:justify-end sm:space-x-0",
            className
        )}
        {...props}
    />
)
DialogFooter.displayName = "DialogFooter"

const DialogTitle = React.forwardRef(({ className, id, ...props }, ref) => {
    const ctx = React.useContext(DialogContext)
    return (
        <h2
            ref={ref}
            id={id || ctx?.titleId}
            className={cn(
                "text-lg font-semibold leading-none tracking-tight",
                className
            )}
            {...props}
        />
    )
})
DialogTitle.displayName = "DialogTitle"

const DialogDescription = React.forwardRef(({ className, id, ...props }, ref) => {
    const ctx = React.useContext(DialogContext)
    return (
        <p
            ref={ref}
            id={id || ctx?.descriptionId}
            className={cn("text-sm text-slate-500", className)}
            {...props}
        />
    )
})
DialogDescription.displayName = "DialogDescription"

export {
    Dialog,
    DialogTrigger,
    DialogContent,
    DialogHeader,
    DialogFooter,
    DialogTitle,
    DialogDescription,
}
