'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'

const toneMap = {
  info: {
    icon: Info,
    iconClass: 'border-blue-200 bg-blue-50 text-blue-700',
    buttonClass: ''
  },
  success: {
    icon: CheckCircle2,
    iconClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    buttonClass: 'bg-emerald-700 text-white hover:bg-emerald-800'
  },
  warning: {
    icon: AlertTriangle,
    iconClass: 'border-amber-200 bg-amber-50 text-amber-700',
    buttonClass: 'bg-amber-700 text-white hover:bg-amber-800'
  },
  danger: {
    icon: XCircle,
    iconClass: 'border-red-200 bg-red-50 text-red-700',
    buttonClass: 'bg-red-700 text-white hover:bg-red-800'
  }
}

function DialogIcon({ tone }) {
  const config = toneMap[tone] || toneMap.info
  const Icon = config.icon
  return (
    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${config.iconClass}`}>
      <Icon size={20} />
    </div>
  )
}

export function FeedbackDialog({
  open,
  onOpenChange,
  title = 'Notice',
  message,
  tone = 'info',
  actionLabel = 'OK'
}) {
  const config = toneMap[tone] || toneMap.info

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="relative max-w-md rounded-lg border-slate-200 bg-white p-5 shadow-2xl shadow-slate-950/20">
        <div className="flex gap-4">
          <DialogIcon tone={tone} />
          <DialogHeader className="space-y-2">
            <DialogTitle className="text-xl font-black text-slate-950">{title}</DialogTitle>
            {message ? (
              <DialogDescription className="whitespace-pre-wrap text-sm leading-6 text-slate-600">
                {message}
              </DialogDescription>
            ) : null}
          </DialogHeader>
        </div>
        <DialogFooter className="mt-2">
          <Button type="button" className={config.buttonClass} onClick={() => onOpenChange(false)}>
            {actionLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title = 'Confirm action',
  message,
  tone = 'warning',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  loading = false
}) {
  const config = toneMap[tone] || toneMap.warning

  const handleConfirm = () => {
    if (typeof onConfirm === 'function') onConfirm()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="relative max-w-md rounded-lg border-slate-200 bg-white p-5 shadow-2xl shadow-slate-950/20">
        <div className="flex gap-4">
          <DialogIcon tone={tone} />
          <DialogHeader className="space-y-2">
            <DialogTitle className="text-xl font-black text-slate-950">{title}</DialogTitle>
            {message ? (
              <DialogDescription className="whitespace-pre-wrap text-sm leading-6 text-slate-600">
                {message}
              </DialogDescription>
            ) : null}
          </DialogHeader>
        </div>
        <DialogFooter className="mt-2 gap-2 sm:space-x-0">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button type="button" className={config.buttonClass} onClick={handleConfirm} disabled={loading}>
            {loading ? 'Working...' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ReasonDialog({
  open,
  onOpenChange,
  title = 'Add reason',
  message,
  tone = 'danger',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  placeholder = 'Enter reason...',
  onConfirm,
  loading = false
}) {
  const [reason, setReason] = useState('')
  const config = toneMap[tone] || toneMap.danger

  useEffect(() => {
    if (!open) setReason('')
  }, [open])

  const handleConfirm = () => {
    if (!reason.trim()) return
    if (typeof onConfirm === 'function') onConfirm(reason.trim())
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="relative max-w-lg rounded-lg border-slate-200 bg-white p-5 shadow-2xl shadow-slate-950/20">
        <div className="flex gap-4">
          <DialogIcon tone={tone} />
          <DialogHeader className="space-y-2">
            <DialogTitle className="text-xl font-black text-slate-950">{title}</DialogTitle>
            {message ? (
              <DialogDescription className="text-sm leading-6 text-slate-600">
                {message}
              </DialogDescription>
            ) : null}
          </DialogHeader>
        </div>
        <Textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={placeholder}
          className="min-h-28"
        />
        <DialogFooter className="gap-2 sm:space-x-0">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button type="button" className={config.buttonClass} onClick={handleConfirm} disabled={loading || !reason.trim()}>
            {loading ? 'Working...' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
