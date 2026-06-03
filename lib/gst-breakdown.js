export const normalizeTaxTreatment = (value) => {
    if (value === 'inter_state' || value === 'exempt') return value
    return 'intra_state'
}

export const getTaxTreatmentLabel = (value) => {
    const treatment = normalizeTaxTreatment(value)
    if (treatment === 'inter_state') return 'IGST'
    if (treatment === 'exempt') return 'Exempt / No GST'
    return 'CGST + SGST'
}

const toNumber = (value) => {
    const numeric = Number(value)
    return Number.isFinite(numeric) ? numeric : 0
}

const formatRate = (value) => {
    const numeric = toNumber(value)
    if (Number.isInteger(numeric)) return String(numeric)
    return numeric.toFixed(2).replace(/\.?0+$/, '')
}

const addRowAmount = (groups, key, row) => {
    const existing = groups.get(key)
    if (existing) {
        existing.amount += row.amount
        return
    }
    groups.set(key, row)
}

export const buildGstBreakdownRows = (items = [], taxTreatment = 'intra_state') => {
    const treatment = normalizeTaxTreatment(taxTreatment)
    if (treatment === 'exempt') return []

    const groups = new Map()

    items.forEach((item) => {
        const gstPercent = toNumber(item.gst_percent ?? item.gst_rate)
        if (gstPercent <= 0) return

        const lineAmount = toNumber(item.amount) || (toNumber(item.quantity) * toNumber(item.rate))
        const computedTaxAmount = lineAmount * (gstPercent / 100)
        const lineTaxAmount = toNumber(item.gst_amount ?? item.total_tax_amount) || computedTaxAmount
        if (lineTaxAmount <= 0) return

        if (treatment === 'inter_state') {
            const igstAmount = toNumber(item.igst_amount) || lineTaxAmount
            addRowAmount(groups, `IGST-${gstPercent}`, {
                label: `IGST @ ${formatRate(gstPercent)}%`,
                amount: igstAmount,
                gstPercent,
                componentOrder: 1
            })
            return
        }

        const halfRate = gstPercent / 2
        const fallbackHalfAmount = lineTaxAmount / 2
        addRowAmount(groups, `CGST-${gstPercent}`, {
            label: `CGST @ ${formatRate(halfRate)}%`,
            amount: toNumber(item.cgst_amount) || fallbackHalfAmount,
            gstPercent,
            componentOrder: 1
        })
        addRowAmount(groups, `SGST-${gstPercent}`, {
            label: `SGST @ ${formatRate(halfRate)}%`,
            amount: toNumber(item.sgst_amount) || fallbackHalfAmount,
            gstPercent,
            componentOrder: 2
        })
    })

    return Array.from(groups.values())
        .filter((row) => row.amount > 0)
        .sort((a, b) => {
            if (b.gstPercent !== a.gstPercent) return b.gstPercent - a.gstPercent
            return a.componentOrder - b.componentOrder
        })
}
