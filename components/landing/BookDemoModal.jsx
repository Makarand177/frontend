'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Calendar, CheckCircle2, Loader2, Mail, Phone, User, X } from 'lucide-react'
import { toast } from '@/lib/feedback'

const SAGE = '#A8C5A0'
const SAGE_DEEP = '#88A683'
const CHARCOAL = '#1A1C1E'

const initialForm = {
    name: '',
    email: '',
    phone: '',
    company: '',
    designation: '',
    message: ''
}

export default function BookDemoModal({ open, onClose }) {
    const [form, setForm] = useState(initialForm)
    const [submitting, setSubmitting] = useState(false)
    const [done, setDone] = useState(false)
    const [error, setError] = useState(null)

    useEffect(() => {
        if (!open) return
        // reset state every time the modal is reopened
        setForm(initialForm)
        setSubmitting(false)
        setDone(false)
        setError(null)
    }, [open])

    useEffect(() => {
        if (!open) return undefined
        const onKey = (event) => {
            if (event.key === 'Escape' && !submitting) onClose?.()
        }
        document.body.style.overflow = 'hidden'
        window.addEventListener('keydown', onKey)
        return () => {
            document.body.style.overflow = ''
            window.removeEventListener('keydown', onKey)
        }
    }, [open, onClose, submitting])

    const update = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))

    const handleSubmit = async (event) => {
        event.preventDefault()
        if (submitting) return
        setError(null)

        if (!form.name.trim() || form.name.trim().length < 2) return setError('Please enter your full name.')
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError('Please enter a valid email address.')
        if (!form.phone.trim() || form.phone.trim().length < 7) return setError('Please enter a valid phone number.')

        try {
            setSubmitting(true)
            const response = await fetch('/api/public/book-demo', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form)
            })
            const data = await response.json().catch(() => ({}))
            if (!response.ok || !data?.success) {
                throw new Error(data?.error || `Request failed (${response.status})`)
            }
            setDone(true)
            toast.success('Demo request sent. We will reach out shortly.')
        } catch (err) {
            const message = err?.message || 'Something went wrong. Please try again.'
            setError(message)
            toast.error(message)
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    key="bookdemo-overlay"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4"
                    style={{ background: 'rgba(15,17,19,0.55)', backdropFilter: 'blur(4px)' }}
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget && !submitting) onClose?.()
                    }}
                >
                    <motion.div
                        key="bookdemo-card"
                        initial={{ opacity: 0, y: 16, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 16, scale: 0.97 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="bookdemo-title"
                        className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-[0_24px_64px_rgba(15,23,42,0.32)]"
                    >
                        {/* Header */}
                        <div
                            className="flex items-start justify-between gap-4 px-6 py-5"
                            style={{
                                background: `linear-gradient(135deg, ${SAGE} 0%, ${SAGE_DEEP} 100%)`,
                                color: CHARCOAL
                            }}
                        >
                            <div className="flex items-start gap-3">
                                <div className="flex size-10 items-center justify-center rounded-xl bg-white/30 backdrop-blur-sm">
                                    <Calendar size={20} />
                                </div>
                                <div>
                                    <h2 id="bookdemo-title" className="text-lg font-bold leading-tight">Book a demo of EKOS</h2>
                                    <p className="mt-1 text-[13px] leading-snug text-[#1A1C1E]/75">
                                        Tell us a bit about your business and we&apos;ll reach out within one working day.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => !submitting && onClose?.()}
                                disabled={submitting}
                                aria-label="Close"
                                className="flex size-11 flex-shrink-0 items-center justify-center rounded-xl bg-[#1A1C1E] text-white shadow-md transition-all hover:bg-black hover:shadow-lg active:scale-95 disabled:opacity-50"
                            >
                                <X size={22} strokeWidth={2.5} />
                            </button>
                        </div>

                        {done ? (
                            <motion.div
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.25 }}
                                className="px-6 py-10 text-center"
                            >
                                <div className="mx-auto flex size-14 items-center justify-center rounded-full" style={{ background: '#DEEAD9' }}>
                                    <CheckCircle2 size={28} style={{ color: '#3F5A3A' }} />
                                </div>
                                <h3 className="mt-4 text-lg font-bold text-slate-900">You&apos;re on the list</h3>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                                    We&apos;ve received your demo request and will be in touch very soon at
                                    <span className="font-semibold"> {form.email}</span>.
                                </p>
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="mt-6 inline-flex h-10 items-center justify-center rounded-xl px-6 text-sm font-semibold transition-colors"
                                    style={{ background: SAGE_DEEP, color: '#fff' }}
                                >
                                    Close
                                </button>
                            </motion.div>
                        ) : (
                            <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
                                <Field
                                    icon={<User size={14} />}
                                    label="Full name"
                                    placeholder="e.g. Atish Nalawade"
                                    value={form.name}
                                    onChange={update('name')}
                                    required
                                />
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Field
                                        icon={<Mail size={14} />}
                                        label="Work email"
                                        placeholder="you@company.com"
                                        type="email"
                                        value={form.email}
                                        onChange={update('email')}
                                        required
                                    />
                                    <Field
                                        icon={<Phone size={14} />}
                                        label="Phone"
                                        placeholder="+91 98765 43210"
                                        value={form.phone}
                                        onChange={update('phone')}
                                        required
                                    />
                                </div>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <Field
                                        label="Company"
                                        placeholder="Your company name"
                                        value={form.company}
                                        onChange={update('company')}
                                    />
                                    <Field
                                        label="Designation"
                                        placeholder="e.g. Operations Head"
                                        value={form.designation}
                                        onChange={update('designation')}
                                    />
                                </div>
                                <div>
                                    <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                                        What would you like to see?
                                    </label>
                                    <textarea
                                        rows={3}
                                        placeholder="Optional — modules of interest, scale of operations, anything you'd like us to focus on..."
                                        value={form.message}
                                        onChange={update('message')}
                                        className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-transparent focus:outline-none focus:ring-2"
                                        style={{ '--tw-ring-color': `${SAGE}66` }}
                                    />
                                </div>

                                {error && (
                                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-700">
                                        {error}
                                    </div>
                                )}

                                <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
                                    <p className="text-[11px] text-slate-500">
                                        🔒 Your details go straight to our team — no marketing list.
                                    </p>
                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className="inline-flex h-11 min-w-[160px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-70"
                                        style={{
                                            background: SAGE_DEEP,
                                            color: '#fff',
                                            boxShadow: `0 4px 16px ${SAGE}66`
                                        }}
                                    >
                                        {submitting ? (
                                            <>
                                                <Loader2 size={16} className="animate-spin" />
                                                Sending...
                                            </>
                                        ) : (
                                            <>
                                                <Calendar size={16} />
                                                Send Request
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    )
}

function Field({ icon, label, type = 'text', value, onChange, placeholder, required }) {
    return (
        <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                {icon}
                {label}
                {required && <span className="text-rose-500">*</span>}
            </label>
            <input
                type={type}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                required={required}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-transparent focus:outline-none focus:ring-2"
                style={{ '--tw-ring-color': `${SAGE}66` }}
            />
        </div>
    )
}
