'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Sparkles, X, Send, Loader2, Bot, User } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const SUGGESTIONS = [
    'Show overdue invoices',
    'Top 5 customers this year',
    'What should I focus on today?',
    'Open work orders',
    'Low stock items',
]

// Markdown renderers — keep typography tight, sage-themed accents.
const MD_COMPONENTS = {
    p: (props) => <p className="my-1.5 first:mt-0 last:mb-0" {...props} />,
    strong: (props) => <strong className="font-semibold text-slate-900" {...props} />,
    em: (props) => <em className="italic text-slate-700" {...props} />,
    ul: (props) => <ul className="my-2 ml-4 list-disc space-y-1 marker:text-[#88A683]" {...props} />,
    ol: (props) => <ol className="my-2 ml-4 list-decimal space-y-1 marker:text-[#88A683]" {...props} />,
    li: (props) => <li className="pl-0.5" {...props} />,
    h1: (props) => <h3 className="mb-1 mt-2 text-[0.95rem] font-bold text-slate-900 first:mt-0" {...props} />,
    h2: (props) => <h4 className="mb-1 mt-2 text-[0.92rem] font-bold text-slate-900 first:mt-0" {...props} />,
    h3: (props) => <h5 className="mb-1 mt-2 text-[0.9rem] font-semibold text-slate-900 first:mt-0" {...props} />,
    h4: (props) => <h6 className="mb-1 mt-2 text-[0.88rem] font-semibold text-slate-800 first:mt-0" {...props} />,
    code: ({ inline, ...props }) =>
        inline ? (
            <code className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[0.82em] text-slate-800" {...props} />
        ) : (
            <code className="block whitespace-pre overflow-x-auto rounded-md bg-slate-50 p-2.5 font-mono text-[0.82em] text-slate-800" {...props} />
        ),
    pre: (props) => <pre className="my-2 overflow-x-auto" {...props} />,
    a: (props) => (
        <a
            className="font-medium text-[#3F5A3A] underline decoration-[#A8C5A0] underline-offset-2 hover:text-[#1A1C1E]"
            target="_blank"
            rel="noreferrer noopener"
            {...props}
        />
    ),
    blockquote: (props) => (
        <blockquote
            className="my-2 border-l-2 border-[#A8C5A0] pl-3 italic text-slate-600"
            {...props}
        />
    ),
    table: (props) => (
        <div className="my-2 overflow-x-auto">
            <table className="w-full border-collapse text-[0.82rem]" {...props} />
        </div>
    ),
    thead: (props) => <thead className="border-b border-slate-200 text-left" {...props} />,
    th: (props) => <th className="px-2 py-1.5 font-semibold text-slate-700" {...props} />,
    td: (props) => <td className="border-b border-slate-100 px-2 py-1.5 text-slate-600" {...props} />,
    hr: () => <hr className="my-3 border-slate-200" />,
}

function MessageBubble({ role, content }) {
    if (role === 'user') {
        return (
            <div className="flex items-start justify-end gap-2.5">
                <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-[#1A1C1E] px-3.5 py-2.5 text-[0.9rem] text-white">
                    {content}
                </div>
                <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                    <User className="size-3.5" />
                </div>
            </div>
        )
    }
    return (
        <div className="flex items-start gap-2.5">
            <div
                className="flex size-7 shrink-0 items-center justify-center rounded-full"
                style={{
                    background: 'linear-gradient(135deg, #A8C5A0 0%, #88A683 100%)',
                    color: '#1A1C1E'
                }}
            >
                <Sparkles className="size-3.5" strokeWidth={2.5} />
            </div>
            <div className="max-w-[85%] rounded-2xl rounded-tl-md border border-slate-200/70 bg-white px-3.5 py-2.5 text-[0.9rem] leading-relaxed text-slate-800 shadow-sm">
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD_COMPONENTS}>
                    {content}
                </ReactMarkdown>
            </div>
        </div>
    )
}

function ThinkingDots() {
    return (
        <div className="flex items-start gap-2.5">
            <div
                className="flex size-7 shrink-0 items-center justify-center rounded-full"
                style={{
                    background: 'linear-gradient(135deg, #A8C5A0 0%, #88A683 100%)',
                    color: '#1A1C1E'
                }}
            >
                <Sparkles className="size-3.5" strokeWidth={2.5} />
            </div>
            <div className="rounded-2xl rounded-tl-md border border-slate-200/70 bg-white px-4 py-3 shadow-sm">
                <div className="flex items-center gap-1">
                    {[0, 1, 2].map((i) => (
                        <motion.span
                            key={i}
                            animate={{ y: [0, -3, 0] }}
                            transition={{
                                duration: 0.9,
                                repeat: Infinity,
                                ease: 'easeInOut',
                                delay: i * 0.12,
                            }}
                            className="block size-1.5 rounded-full bg-[#A8C5A0]"
                        />
                    ))}
                </div>
            </div>
        </div>
    )
}

export default function AskEkos() {
    const [open, setOpen] = useState(false)
    const [input, setInput] = useState('')
    const [messages, setMessages] = useState([])
    const [pending, setPending] = useState(false)
    const [error, setError] = useState(null)
    const scrollRef = useRef(null)
    const inputRef = useRef(null)

    useEffect(() => {
        if (!open) return
        const t = setTimeout(() => inputRef.current?.focus(), 200)
        return () => clearTimeout(t)
    }, [open])

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight
        }
    }, [messages, pending])

    useEffect(() => {
        if (!open) return
        const onKey = (e) => {
            if (e.key === 'Escape' && !pending) setOpen(false)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [open, pending])

    const send = async (rawQuery) => {
        const query = (rawQuery ?? input).trim()
        if (!query || pending) return

        setError(null)
        setMessages((prev) => [...prev, { role: 'user', content: query }])
        setInput('')
        setPending(true)

        try {
            // Send the last few turns so the assistant remembers context
            // ("the above work order", "show its BOM", etc.).
            const history = messages
                .slice(-10)
                .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
                .map((m) => ({ role: m.role, content: m.content }))

            const res = await fetch('/api/ai/ask', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query, history }),
            })
            const data = await res.json().catch(() => ({}))
            if (!res.ok || !data?.success) {
                throw new Error(data?.error || `Request failed (${res.status})`)
            }
            setMessages((prev) => [
                ...prev,
                {
                    role: 'assistant',
                    content: data.answer || '(no answer)',
                },
            ])
        } catch (err) {
            const message = err?.message || 'Something went wrong. Please try again.'
            setError(message)
            setMessages((prev) => [
                ...prev,
                {
                    role: 'assistant',
                    content: `⚠ ${message}`,
                },
            ])
        } finally {
            setPending(false)
        }
    }

    const handleSubmit = (e) => {
        e.preventDefault()
        send()
    }

    return (
        <>
            {/* Floating launcher */}
            {!open && (
                <motion.button
                    type="button"
                    onClick={() => setOpen(true)}
                    initial={{ opacity: 0, scale: 0.9, x: 16 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1], delay: 0.6 }}
                    whileHover={{ scale: 1.04, x: -2 }}
                    whileTap={{ scale: 0.97 }}
                    aria-label="Ask EKOS"
                    title="Ask EKOS"
                    className="group fixed right-3 top-[46vh] z-40 flex items-center gap-2 rounded-l-2xl rounded-r-md border border-[#88A683]/40 bg-[#1A1C1E] px-2.5 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(15,23,42,0.18)] transition-colors hover:bg-[#101214] focus:outline-none focus:ring-2 focus:ring-[#A8C5A0]/70 focus:ring-offset-2"
                >
                    <motion.span
                        animate={{ rotate: [0, 14, -14, 0] }}
                        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                        className="inline-flex"
                    >
                        <Sparkles className="size-5" strokeWidth={2.5} />
                    </motion.span>
                    <span className="pointer-events-none absolute right-full mr-2 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 opacity-0 shadow-lg transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
                        Ask EKOS
                    </span>
                </motion.button>
            )}

            {/* Drawer */}
            <AnimatePresence>
                {open && (
                    <motion.div
                        key="ask-ekos-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="fixed inset-0 z-50 flex justify-end"
                        style={{ background: 'rgba(15,17,19,0.35)', backdropFilter: 'blur(3px)' }}
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget && !pending) setOpen(false)
                        }}
                    >
                        <motion.div
                            key="ask-ekos-panel"
                            initial={{ x: '100%' }}
                            animate={{ x: 0 }}
                            exit={{ x: '100%' }}
                            transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
                            className="flex h-full w-full max-w-md flex-col bg-[#FAFAF7] shadow-[0_20px_60px_rgba(15,23,42,0.25)]"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="ask-ekos-title"
                        >
                            {/* Header */}
                            <div
                                className="flex items-start justify-between gap-3 px-5 py-4 text-[#1A1C1E]"
                                style={{
                                    background: 'linear-gradient(135deg, #A8C5A0 0%, #88A683 100%)',
                                }}
                            >
                                <div className="flex items-start gap-3">
                                    <div className="flex size-10 items-center justify-center rounded-xl bg-white/40 backdrop-blur-sm">
                                        <Sparkles className="size-5" strokeWidth={2.5} />
                                    </div>
                                    <div>
                                        <h2 id="ask-ekos-title" className="text-base font-bold">
                                            Ekos
                                        </h2>
                                        <p className="text-[12px] leading-snug text-[#1A1C1E]/75">
                                            Your AI co-pilot for EKOS workspace
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => !pending && setOpen(false)}
                                    disabled={pending}
                                    aria-label="Close"
                                    className="flex size-8 flex-shrink-0 items-center justify-center rounded-lg text-[#1A1C1E]/70 transition-colors hover:bg-white/30 disabled:opacity-50"
                                >
                                    <X size={16} />
                                </button>
                            </div>

                            {/* Messages */}
                            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
                                {messages.length === 0 && (
                                    <div className="space-y-4">
                                        <div className="rounded-2xl border border-[#A8C5A0]/35 bg-white px-4 py-3.5 text-[0.88rem] leading-relaxed text-slate-700 shadow-sm">
                                            <div className="flex items-center gap-2 text-[#3F5A3A]">
                                                <Bot className="size-4" strokeWidth={2.5} />
                                                <span className="text-[0.78rem] font-bold uppercase tracking-[0.12em]">
                                                    Hello there
                                                </span>
                                            </div>
                                            <p className="mt-2">
                                                I&apos;m Ekos. I can answer anything about your
                                                workspace — customers, suppliers, vendors,
                                                machines, work orders, inventory, HR, payments,
                                                production — using live data scoped to your
                                                company only.
                                            </p>
                                        </div>
                                        <div>
                                            <p className="mb-2 px-1 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-slate-500">
                                                Try asking
                                            </p>
                                            <div className="flex flex-wrap gap-2">
                                                {SUGGESTIONS.map((s) => (
                                                    <button
                                                        key={s}
                                                        type="button"
                                                        onClick={() => send(s)}
                                                        className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[0.8rem] font-medium text-slate-700 shadow-sm transition-all hover:-translate-y-px hover:border-[#A8C5A0]/60 hover:bg-[#EFF4EC] hover:text-[#3F5A3A] hover:shadow-md"
                                                    >
                                                        {s}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {messages.map((m, i) => (
                                    <MessageBubble
                                        key={i}
                                        role={m.role}
                                        content={m.content}
                                    />
                                ))}
                                {pending && <ThinkingDots />}
                            </div>

                            {/* Input */}
                            <form
                                onSubmit={handleSubmit}
                                className="border-t border-slate-200/70 bg-white px-4 py-3"
                            >
                                <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 transition-colors focus-within:border-[#A8C5A0] focus-within:ring-2 focus-within:ring-[#A8C5A0]/35">
                                    <textarea
                                        ref={inputRef}
                                        value={input}
                                        onChange={(e) => setInput(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && !e.shiftKey) {
                                                e.preventDefault()
                                                handleSubmit(e)
                                            }
                                        }}
                                        rows={1}
                                        placeholder="Ask anything about your business…"
                                        disabled={pending}
                                        className="flex-1 resize-none border-0 bg-transparent text-[0.92rem] text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:opacity-60"
                                        style={{ maxHeight: '120px' }}
                                    />
                                    <button
                                        type="submit"
                                        disabled={!input.trim() || pending}
                                        aria-label="Send"
                                        className="flex size-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm transition-all hover:shadow-md active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                                        style={{
                                            background:
                                                'linear-gradient(135deg, #A8C5A0 0%, #88A683 100%)',
                                            color: '#1A1C1E',
                                        }}
                                    >
                                        {pending ? (
                                            <Loader2 className="size-4 animate-spin" />
                                        ) : (
                                            <Send className="size-4" strokeWidth={2.5} />
                                        )}
                                    </button>
                                </div>
                                <p className="mt-1.5 px-1 text-[0.68rem] text-slate-400">
                                    Enter to send · Shift+Enter for new line · Esc to close
                                </p>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    )
}
