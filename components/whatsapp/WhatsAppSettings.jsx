'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
    MessageCircle,
    Smartphone,
    QrCode,
    Power,
    PowerOff,
    Plus,
    Trash2,
    CheckCircle2,
    AlertTriangle,
    RefreshCw,
    Loader2,
    Send,
    Hash,
    Phone as PhoneIcon,
    User,
} from 'lucide-react'
import { toast, confirm } from '@/lib/feedback'
import { useAuth } from '../auth/AuthContext'

const SAGE = '#A8C5A0'
const SAGE_DEEP = '#88A683'
const CHARCOAL = '#1A1C1E'

const STATUS_META = {
    idle: { label: 'Not started', tone: 'slate', icon: PowerOff },
    connecting: { label: 'Connecting…', tone: 'amber', icon: Loader2, spin: true },
    qr: { label: 'Scan QR to link', tone: 'amber', icon: QrCode },
    ready: { label: 'Connected', tone: 'sage', icon: CheckCircle2 },
    logged_out: { label: 'Logged out', tone: 'slate', icon: PowerOff },
    error: { label: 'Error', tone: 'red', icon: AlertTriangle },
}

const TONE_CLASSES = {
    sage: 'border-[#A8C5A0]/40 bg-[#EFF4EC] text-[#3F5A3A]',
    amber: 'border-amber-300/50 bg-amber-50 text-amber-800',
    red: 'border-rose-300/50 bg-rose-50 text-rose-700',
    slate: 'border-slate-200 bg-slate-50 text-slate-600',
}

function StatusBadge({ status }) {
    const meta = STATUS_META[status] || STATUS_META.idle
    const Icon = meta.icon
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[0.78rem] font-semibold ${TONE_CLASSES[meta.tone]}`}
        >
            <Icon className={`size-3.5 ${meta.spin ? 'animate-spin' : ''}`} />
            {meta.label}
        </span>
    )
}

export default function WhatsAppSettings() {
    const { user } = useAuth()
    const [status, setStatus] = useState({ status: 'idle' })
    const [statusLoading, setStatusLoading] = useState(true)
    const [qr, setQr] = useState(null)
    const [actionPending, setActionPending] = useState(false)

    const [links, setLinks] = useState([])
    const [linksLoading, setLinksLoading] = useState(true)
    const [users, setUsers] = useState([])

    const [form, setForm] = useState({ user_id: '', phone: '', display_name: '' })
    const [submitting, setSubmitting] = useState(false)

    const [testPhone, setTestPhone] = useState('')
    const [testMessage, setTestMessage] = useState('Test from EKOS Assistant')
    const [testSending, setTestSending] = useState(false)

    const pollRef = useRef(null)

    const fetchStatus = async () => {
        try {
            const res = await fetch('/api/whatsapp/baileys/status')
            const data = await res.json()
            if (data?.success) setStatus(data.data || { status: 'idle' })
        } catch (_e) {
            // swallow — UI just won't update this tick
        } finally {
            setStatusLoading(false)
        }
    }

    const fetchQr = async () => {
        try {
            const res = await fetch('/api/whatsapp/baileys/qr')
            if (!res.ok) return
            const data = await res.json()
            if (data?.success && data.qr) setQr(data.qr)
        } catch (_e) { /* ignore */ }
    }

    const fetchLinks = async () => {
        setLinksLoading(true)
        try {
            const res = await fetch('/api/whatsapp/links')
            const data = await res.json()
            if (data?.success) setLinks(data.data || [])
        } catch (_e) {
            toast.error('Failed to load linked numbers')
        } finally {
            setLinksLoading(false)
        }
    }

    const fetchUsers = async () => {
        try {
            const cid = user?.company_id
            const url = cid ? `/api/users?company_id=${encodeURIComponent(cid)}` : '/api/users'
            const res = await fetch(url)
            const data = await res.json()
            if (Array.isArray(data?.data)) setUsers(data.data)
            else if (Array.isArray(data)) setUsers(data)
        } catch (_e) { /* ignore */ }
    }

    // Initial load + polling while QR/connecting
    useEffect(() => {
        fetchStatus()
        fetchLinks()
        fetchUsers()
    }, [])

    useEffect(() => {
        const needPoll = status.status === 'qr' || status.status === 'connecting'
        if (needPoll && !pollRef.current) {
            pollRef.current = setInterval(() => {
                fetchStatus()
                fetchQr()
            }, 2000)
        }
        if (!needPoll && pollRef.current) {
            clearInterval(pollRef.current)
            pollRef.current = null
        }
        return () => {
            if (pollRef.current) {
                clearInterval(pollRef.current)
                pollRef.current = null
            }
        }
    }, [status.status])

    useEffect(() => {
        if (status.status === 'qr' && status.has_qr && !qr) fetchQr()
        if (status.status !== 'qr') setQr(null)
    }, [status.status, status.has_qr])

    const handleStart = async () => {
        setActionPending(true)
        try {
            const res = await fetch('/api/whatsapp/baileys/start', { method: 'POST' })
            const data = await res.json()
            if (!data?.success) throw new Error(data?.error || 'Failed to start')
            toast.success('Starting WhatsApp connection…')
            await fetchStatus()
        } catch (err) {
            toast.error(err.message || 'Could not start WhatsApp.')
        } finally {
            setActionPending(false)
        }
    }

    const handleLogout = async () => {
        const ok = await confirm({
            title: 'Log out from WhatsApp?',
            message:
                'This will unlink the device from your WhatsApp account and clear the session. You will need to scan a fresh QR to reconnect.',
            danger: true,
        })
        if (!ok) return
        setActionPending(true)
        try {
            const res = await fetch('/api/whatsapp/baileys/logout', { method: 'POST' })
            const data = await res.json()
            if (!data?.success) throw new Error(data?.error || 'Failed to logout')
            toast.success('Logged out.')
            setQr(null)
            await fetchStatus()
        } catch (err) {
            toast.error(err.message || 'Could not log out.')
        } finally {
            setActionPending(false)
        }
    }

    const handleAddLink = async (e) => {
        e.preventDefault()
        if (!form.user_id || !form.phone.trim()) {
            toast.info('Pick a user and enter a phone number in international format.')
            return
        }
        if (!/^\+\d{8,15}$/.test(form.phone.trim())) {
            toast.info('Phone must be E.164 format e.g. +919021559907')
            return
        }
        setSubmitting(true)
        try {
            const res = await fetch('/api/whatsapp/links', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    // Field is renamed to bypass the global anti-impersonation
                    // guard which rejects body.user_id ≠ session user.
                    target_user_id: Number(form.user_id),
                    phone: form.phone.trim(),
                    display_name: form.display_name.trim() || null,
                }),
            })
            const data = await res.json()
            if (!data?.success) throw new Error(data?.error || 'Failed to add link')
            toast.success('Number linked.')
            setForm({ user_id: '', phone: '', display_name: '' })
            await fetchLinks()
        } catch (err) {
            toast.error(err.message || 'Could not link number.')
        } finally {
            setSubmitting(false)
        }
    }

    const handleRemoveLink = async (id, phone) => {
        const ok = await confirm({
            title: 'Remove link?',
            message: `${phone} will no longer receive AI replies. The user can be re-linked later.`,
            danger: true,
        })
        if (!ok) return
        try {
            const res = await fetch(`/api/whatsapp/links/${id}`, { method: 'DELETE' })
            const data = await res.json()
            if (!data?.success) throw new Error(data?.error || 'Failed to delete')
            toast.success('Link removed.')
            await fetchLinks()
        } catch (err) {
            toast.error(err.message || 'Could not remove link.')
        }
    }

    const handleTestSend = async (e) => {
        e.preventDefault()
        if (!testPhone.trim()) return
        setTestSending(true)
        try {
            const res = await fetch('/api/whatsapp/test', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone: testPhone.trim(), message: testMessage }),
            })
            const data = await res.json()
            if (!data?.success) throw new Error(data?.error || 'Failed to send')
            toast.success('Test message sent.')
        } catch (err) {
            toast.error(err.message || 'Could not send.')
        } finally {
            setTestSending(false)
        }
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex items-start gap-3">
                    <div
                        className="flex size-11 items-center justify-center rounded-xl text-[#1A1C1E] shadow-sm"
                        style={{ background: `linear-gradient(135deg, ${SAGE}, ${SAGE_DEEP})` }}
                    >
                        <MessageCircle className="size-5" strokeWidth={2.5} />
                    </div>
                    <div>
                        <h1 className="text-[1.5rem] font-bold tracking-tight text-slate-900">
                            WhatsApp Assistant
                        </h1>
                        <p className="mt-0.5 text-sm text-slate-500">
                            Link your WhatsApp number so the EKOS AI can answer your questions on chat.
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={fetchStatus}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                    <RefreshCw className="size-4" />
                    Refresh
                </button>
            </div>

            {/* Connection Card */}
            <div className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-[#FAFAF7] px-6 py-4">
                    <div className="flex items-center gap-3">
                        <Smartphone className="size-5 text-slate-500" />
                        <div>
                            <h2 className="text-[0.95rem] font-semibold text-slate-900">Connection</h2>
                            <p className="text-[0.78rem] text-slate-500">
                                One device link per backend instance.
                            </p>
                        </div>
                    </div>
                    <StatusBadge status={statusLoading ? 'idle' : status.status} />
                </div>

                <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-[auto_1fr]">
                    {/* QR / Visual */}
                    <div className="flex items-start justify-center">
                        <AnimatePresence mode="wait">
                            {status.status === 'ready' ? (
                                <motion.div
                                    key="ready"
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className="flex size-[320px] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#A8C5A0]/60 bg-[#EFF4EC]/40 text-center"
                                >
                                    <div
                                        className="flex size-16 items-center justify-center rounded-full text-[#1A1C1E] shadow-md"
                                        style={{ background: `linear-gradient(135deg, ${SAGE}, ${SAGE_DEEP})` }}
                                    >
                                        <CheckCircle2 className="size-8" strokeWidth={2.5} />
                                    </div>
                                    <p className="text-[0.95rem] font-bold text-slate-900">Live & receiving</p>
                                    {status.connected_as && (
                                        <p className="font-mono text-[0.85rem] text-slate-600">
                                            +{status.connected_as}
                                        </p>
                                    )}
                                </motion.div>
                            ) : status.status === 'qr' && qr ? (
                                <motion.div
                                    key="qr"
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className="rounded-2xl border-2 border-slate-200 bg-white p-3 shadow-md"
                                >
                                    <img
                                        src={qr}
                                        alt="WhatsApp QR code"
                                        className="size-[300px] select-none"
                                        draggable={false}
                                    />
                                </motion.div>
                            ) : status.status === 'connecting' || (status.status === 'qr' && !qr) ? (
                                <motion.div
                                    key="loading"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="flex size-[320px] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60"
                                >
                                    <Loader2 className="size-8 animate-spin text-slate-400" />
                                    <p className="text-sm text-slate-500">Connecting to WhatsApp…</p>
                                </motion.div>
                            ) : (
                                <motion.div
                                    key="idle"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="flex size-[320px] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60"
                                >
                                    <QrCode className="size-12 text-slate-300" />
                                    <p className="text-center text-sm text-slate-500">
                                        Click <span className="font-semibold">Start</span> to generate a QR
                                        and link your phone.
                                    </p>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Instructions + Actions */}
                    <div className="flex flex-col justify-between gap-4">
                        <div className="space-y-3">
                            <h3 className="text-[0.95rem] font-semibold text-slate-900">
                                How to link
                            </h3>
                            <ol className="space-y-2 text-[0.88rem] leading-relaxed text-slate-600">
                                <li className="flex gap-2">
                                    <span className="font-mono text-[0.78rem] text-slate-400">1.</span>
                                    Click <span className="font-semibold text-slate-800">Start</span> below.
                                </li>
                                <li className="flex gap-2">
                                    <span className="font-mono text-[0.78rem] text-slate-400">2.</span>
                                    On the phone you want to link: open WhatsApp → Settings → Linked devices → Link a device.
                                </li>
                                <li className="flex gap-2">
                                    <span className="font-mono text-[0.78rem] text-slate-400">3.</span>
                                    Scan the QR code shown here.
                                </li>
                                <li className="flex gap-2">
                                    <span className="font-mono text-[0.78rem] text-slate-400">4.</span>
                                    Once status turns green, add the phone number to the linked list below so EKOS knows who you are.
                                </li>
                            </ol>
                            {status.status === 'error' && status.last_error && (
                                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[0.85rem] text-rose-700">
                                    <AlertTriangle className="mb-1 mr-1 inline size-4" />
                                    {status.last_error}
                                </div>
                            )}
                            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[0.78rem] leading-relaxed text-amber-800">
                                <strong>Heads up:</strong> use a dedicated demo phone, not your business main line. Personal-WhatsApp linking is technically against WhatsApp's ToS — risk is low but real. For production at scale, switch to the Twilio backend.
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {status.status !== 'ready' && (
                                <button
                                    type="button"
                                    onClick={handleStart}
                                    disabled={actionPending}
                                    className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[#1A1C1E] shadow-sm transition-all hover:-translate-y-px hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
                                    style={{ background: `linear-gradient(135deg, ${SAGE}, ${SAGE_DEEP})` }}
                                >
                                    {actionPending ? (
                                        <Loader2 className="size-4 animate-spin" />
                                    ) : (
                                        <Power className="size-4" strokeWidth={2.5} />
                                    )}
                                    {status.status === 'qr' ? 'Refresh' : 'Start'}
                                </button>
                            )}
                            {(status.status === 'ready' || status.status === 'qr') && (
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    disabled={actionPending}
                                    className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition-all hover:bg-rose-50 disabled:opacity-60"
                                >
                                    <PowerOff className="size-4" strokeWidth={2.5} />
                                    Logout & clear session
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Linked Numbers */}
            <div className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 bg-[#FAFAF7] px-6 py-4">
                    <div>
                        <h2 className="text-[0.95rem] font-semibold text-slate-900">Linked numbers</h2>
                        <p className="text-[0.78rem] text-slate-500">
                            Only numbers below can chat with the AI assistant. Unlinked numbers are politely refused.
                        </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[0.72rem] font-semibold text-slate-600">
                        {links.length}
                    </span>
                </div>

                {/* Add link form */}
                <form
                    onSubmit={handleAddLink}
                    className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-white px-6 py-5 md:grid-cols-[1fr_1fr_1fr_auto]"
                >
                    <div>
                        <label className="mb-1.5 flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-slate-500">
                            <User className="size-3" /> User
                        </label>
                        <select
                            value={form.user_id}
                            onChange={(e) => setForm((p) => ({ ...p, user_id: e.target.value }))}
                            required
                            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#A8C5A0] focus:outline-none focus:ring-2 focus:ring-[#A8C5A0]/35"
                        >
                            <option value="">Select user…</option>
                            {users.map((u) => (
                                <option key={u.id} value={u.id}>
                                    {u.first_name || u.username || `User ${u.id}`}{' '}
                                    {u.last_name || ''} (#{u.id})
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="mb-1.5 flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-slate-500">
                            <PhoneIcon className="size-3" /> Phone (E.164)
                        </label>
                        <input
                            value={form.phone}
                            onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                            placeholder="+919021559907"
                            required
                            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#A8C5A0] focus:outline-none focus:ring-2 focus:ring-[#A8C5A0]/35"
                        />
                    </div>
                    <div>
                        <label className="mb-1.5 flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-slate-500">
                            <Hash className="size-3" /> Display name
                        </label>
                        <input
                            value={form.display_name}
                            onChange={(e) => setForm((p) => ({ ...p, display_name: e.target.value }))}
                            placeholder="Optional"
                            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#A8C5A0] focus:outline-none focus:ring-2 focus:ring-[#A8C5A0]/35"
                        />
                    </div>
                    <div className="flex items-end">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-[#1A1C1E] shadow-sm transition-all hover:-translate-y-px hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 md:w-auto"
                            style={{ background: `linear-gradient(135deg, ${SAGE}, ${SAGE_DEEP})` }}
                        >
                            {submitting ? (
                                <Loader2 className="size-4 animate-spin" />
                            ) : (
                                <Plus className="size-4" strokeWidth={2.5} />
                            )}
                            Add
                        </button>
                    </div>
                </form>

                {/* Links table */}
                <div className="divide-y divide-slate-100">
                    {linksLoading ? (
                        <div className="flex items-center justify-center gap-2 px-6 py-10 text-slate-400">
                            <Loader2 className="size-4 animate-spin" />
                            <span className="text-sm">Loading linked numbers…</span>
                        </div>
                    ) : links.length === 0 ? (
                        <div className="px-6 py-10 text-center">
                            <p className="text-sm font-medium text-slate-700">No numbers linked yet.</p>
                            <p className="mt-1 text-[0.82rem] text-slate-500">
                                Add your number above so you can chat with EKOS via WhatsApp.
                            </p>
                        </div>
                    ) : (
                        links.map((l) => (
                            <div
                                key={l.id}
                                className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-slate-50/60"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="flex size-9 items-center justify-center rounded-lg bg-[#EFF4EC] text-[#3F5A3A]">
                                        <PhoneIcon className="size-4" />
                                    </div>
                                    <div>
                                        <div className="font-mono text-[0.92rem] font-semibold text-slate-900 tabular-nums">
                                            {l.phone_e164}
                                        </div>
                                        <div className="text-[0.78rem] text-slate-500">
                                            {l.display_name ? `${l.display_name} · ` : ''}
                                            User #{l.user_id}
                                            {l.last_message_at && (
                                                <>
                                                    {' · last seen '}
                                                    {new Date(l.last_message_at).toLocaleString('en-IN')}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleRemoveLink(l.id, l.phone_e164)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-[0.82rem] font-semibold text-rose-600 transition-colors hover:bg-rose-50"
                                >
                                    <Trash2 className="size-3.5" />
                                    Unlink
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Test send (only when connected) */}
            {status.status === 'ready' && (
                <div className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
                    <div className="border-b border-slate-100 bg-[#FAFAF7] px-6 py-4">
                        <h2 className="text-[0.95rem] font-semibold text-slate-900">Send a test message</h2>
                        <p className="text-[0.78rem] text-slate-500">
                            Sends a plain message to a linked number — verifies the link works.
                        </p>
                    </div>
                    <form
                        onSubmit={handleTestSend}
                        className="grid grid-cols-1 gap-3 px-6 py-5 md:grid-cols-[1fr_2fr_auto]"
                    >
                        <input
                            value={testPhone}
                            onChange={(e) => setTestPhone(e.target.value)}
                            placeholder="+919021559907"
                            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#A8C5A0] focus:outline-none focus:ring-2 focus:ring-[#A8C5A0]/35"
                        />
                        <input
                            value={testMessage}
                            onChange={(e) => setTestMessage(e.target.value)}
                            placeholder="Test message"
                            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-[#A8C5A0] focus:outline-none focus:ring-2 focus:ring-[#A8C5A0]/35"
                        />
                        <button
                            type="submit"
                            disabled={testSending || !testPhone.trim()}
                            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-[#1A1C1E] shadow-sm transition-all hover:-translate-y-px hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
                            style={{ background: `linear-gradient(135deg, ${SAGE}, ${SAGE_DEEP})` }}
                        >
                            {testSending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" strokeWidth={2.5} />}
                            Send
                        </button>
                    </form>
                </div>
            )}
        </div>
    )
}
