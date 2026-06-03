'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { CheckCircle2, CreditCard, Loader2, Lock, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from '@/lib/feedback'
import { cn } from '@/lib/utils'

function formatCurrencyInr(value) {
  const amount = Number(value || 0)
  return `Rs. ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`
}

function formatCardNumber(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 16)
  return digits.replace(/(.{4})/g, '$1 ').trim()
}

function formatExpiry(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 4)
  if (digits.length <= 2) return digits
  return `${digits.slice(0, 2)}/${digits.slice(2)}`
}

function formatCvv(raw) {
  return String(raw || '').replace(/\D/g, '').slice(0, 4)
}

export default function MockPaymentModal({
  open,
  onOpenChange,
  quote,
  billingPeriod,
  moduleKeys,
  onSuccess
}) {
  const [cardNumber, setCardNumber] = useState('')
  const [expiry, setExpiry] = useState('')
  const [cvv, setCvv] = useState('')
  const [cardHolder, setCardHolder] = useState('')
  const [stage, setStage] = useState('form')
  const cancelledRef = useRef(false)

  useEffect(() => {
    if (!open) {
      cancelledRef.current = true
      return
    }
    cancelledRef.current = false
    setStage('form')
    setCardNumber('')
    setExpiry('')
    setCvv('')
    setCardHolder('')
  }, [open])

  const payable = Number(quote?.payable || 0)
  const periodLabel = quote?.period_label || 'Monthly'
  const moduleCount = useMemo(() => (
    Array.isArray(quote?.selected_modules) ? quote.selected_modules.length : 0
  ), [quote])

  const handleClose = (next) => {
    if (stage === 'processing') return
    onOpenChange?.(next)
  }

  const handleSubmit = async (event) => {
    event?.preventDefault?.()
    if (stage !== 'form') return

    if (!Array.isArray(moduleKeys) || moduleKeys.length === 0) {
      toast.error('Select at least one paid module before checkout.')
      return
    }
    if (!billingPeriod) {
      toast.error('Pick a billing period before checkout.')
      return
    }

    setStage('processing')

    // Simulated network round-trip so the experience matches a real PSP.
    await new Promise((resolve) => setTimeout(resolve, 1500))
    if (cancelledRef.current) return

    const mockPaymentToken = `mock_${Date.now()}`

    try {
      const response = await fetch('/api/company/subscription/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          module_keys: moduleKeys,
          billing_period: billingPeriod,
          mock_payment_token: mockPaymentToken
        })
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Payment failed. Please try again.')
      }

      if (cancelledRef.current) return
      setStage('success')
      toast.success('Payment successful! Subscription activated.')

      setTimeout(() => {
        if (cancelledRef.current) return
        onSuccess?.(data)
        onOpenChange?.(false)
      }, 1300)
    } catch (error) {
      if (cancelledRef.current) return
      setStage('form')
      toast.error(error.message || 'Payment failed. Please try again.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md gap-0 overflow-hidden p-0">
        <div
          className="relative px-6 pb-5 pt-6"
          style={{
            background:
              'linear-gradient(135deg, rgba(168,197,160,0.18) 0%, rgba(255,255,255,0) 75%)'
          }}
        >
          <DialogHeader className="text-left">
            <div className="flex items-center gap-3">
              <span
                className="flex size-10 items-center justify-center rounded-2xl text-white shadow-sm"
                style={{ background: '#88A683' }}
                aria-hidden="true"
              >
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <DialogTitle className="text-[1.05rem] font-semibold text-slate-900">
                  Complete payment
                </DialogTitle>
                <DialogDescription className="text-[0.82rem] text-slate-500">
                  EKOS secure checkout
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="mt-5 rounded-2xl border border-[#A8C5A0]/40 bg-white p-4 shadow-sm">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <p className="text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-[#6E9163]">
                  Total payable
                </p>
                <p className="mt-1 text-[1.65rem] font-bold tracking-tight text-slate-900">
                  {formatCurrencyInr(payable)}
                </p>
              </div>
              <div className="text-right text-[0.78rem] text-slate-500">
                <div>{periodLabel}</div>
                <div>{moduleCount} {moduleCount === 1 ? 'module' : 'modules'}</div>
              </div>
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {stage === 'success' ? (
            <motion.div
              key="success"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
              className="flex flex-col items-center justify-center px-6 pb-8 pt-2 text-center"
            >
              <motion.span
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
                className="flex size-16 items-center justify-center rounded-full"
                style={{ background: '#DEEAD9', color: '#3F5A3A' }}
                aria-hidden="true"
              >
                <CheckCircle2 className="size-8" />
              </motion.span>
              <h3 className="mt-4 text-[1.1rem] font-semibold text-slate-900">
                Payment successful!
              </h3>
              <p className="mt-1 max-w-xs text-[0.85rem] text-slate-500">
                Your subscription is now active. Refreshing your account...
              </p>
            </motion.div>
          ) : (
            <motion.form
              key="form"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
              onSubmit={handleSubmit}
              className="space-y-4 px-6 pb-6 pt-2"
              autoComplete="off"
            >
              <div className="space-y-2">
                <Label htmlFor="mock-card-number" className="text-[0.82rem] text-slate-700">
                  Card number
                </Label>
                <div className="relative">
                  <CreditCard className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="mock-card-number"
                    inputMode="numeric"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                    placeholder="4242 4242 4242 4242"
                    className="pl-10 tracking-[0.08em]"
                    disabled={stage === 'processing'}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="mock-card-expiry" className="text-[0.82rem] text-slate-700">
                    Expiry
                  </Label>
                  <Input
                    id="mock-card-expiry"
                    inputMode="numeric"
                    value={expiry}
                    onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                    placeholder="MM/YY"
                    disabled={stage === 'processing'}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="mock-card-cvv" className="text-[0.82rem] text-slate-700">
                    CVV
                  </Label>
                  <Input
                    id="mock-card-cvv"
                    inputMode="numeric"
                    value={cvv}
                    onChange={(e) => setCvv(formatCvv(e.target.value))}
                    placeholder="123"
                    disabled={stage === 'processing'}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="mock-card-name" className="text-[0.82rem] text-slate-700">
                  Cardholder name
                </Label>
                <Input
                  id="mock-card-name"
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  placeholder="As printed on the card"
                  disabled={stage === 'processing'}
                />
              </div>

              <div
                className="flex items-start gap-2 rounded-xl border border-amber-200/70 bg-amber-50 px-3 py-2.5 text-[0.78rem] leading-relaxed text-amber-800"
                role="note"
              >
                <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>
                  This is a demo gateway. No real payment is processed and your card details
                  are not sent or stored.
                </span>
              </div>

              <DialogFooter className="border-0 pt-0 sm:space-x-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => handleClose(false)}
                  disabled={stage === 'processing'}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={stage === 'processing'}
                  className={cn('min-w-[160px]', stage === 'processing' && 'cursor-wait')}
                >
                  {stage === 'processing' ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Lock className="size-4" />
                      Pay {formatCurrencyInr(payable)}
                    </>
                  )}
                </Button>
              </DialogFooter>
            </motion.form>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  )
}
