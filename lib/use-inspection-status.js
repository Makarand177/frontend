'use client'

import { useCallback, useEffect, useState } from 'react'

const COMPLETE_BUTTON_CLASS = 'border-emerald-300 bg-emerald-100 text-emerald-800 transition-all hover:bg-emerald-200 hover:text-emerald-900'
const INCOMPLETE_BUTTON_CLASS = 'border-red-300 bg-red-100 text-red-800 transition-all hover:bg-red-200 hover:text-red-900'
const PULSE_BUTTON_CLASS = 'border-red-500 bg-red-100 text-red-800 ring-4 ring-red-300/70 ring-offset-2 animate-pulse shadow-md shadow-red-300/50 scale-105'

function toNumber(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function isInspectionComplete(inspection) {
  if (!inspection?.id) return false

  const items = Array.isArray(inspection.items) ? inspection.items : []
  if (items.length === 0) return false

  return items.every((item) => {
    const documentQty = toNumber(item.document_qty)
    const inspectedQty = toNumber(item.inspected_qty)
    return documentQty <= 0.001 || inspectedQty >= documentQty - 0.001
  })
}

export function useInspectionStatus(sourceModule, sourceId, pulse = false) {
  const [isComplete, setIsComplete] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  const refreshInspectionStatus = useCallback(() => {
    setRefreshKey((current) => current + 1)
  }, [])

  useEffect(() => {
    if (!sourceModule || !sourceId) {
      setIsComplete(false)
      return undefined
    }

    let cancelled = false

    async function loadInspectionStatus() {
      try {
        const response = await fetch(`/api/material-inspections/source?source_module=${encodeURIComponent(sourceModule)}&source_id=${encodeURIComponent(sourceId)}`)
        const data = await response.json()
        if (!cancelled) {
          setIsComplete(response.ok && data.success && isInspectionComplete(data.data?.inspection))
        }
      } catch (error) {
        if (!cancelled) setIsComplete(false)
      }
    }

    loadInspectionStatus()

    return () => {
      cancelled = true
    }
  }, [sourceModule, sourceId, refreshKey])

  return {
    isComplete,
    refreshInspectionStatus,
    buttonClassName: pulse ? PULSE_BUTTON_CLASS : isComplete ? COMPLETE_BUTTON_CLASS : INCOMPLETE_BUTTON_CLASS,
    title: isComplete ? 'Inspection report completed' : 'Inspection report pending or partially filled'
  }
}
