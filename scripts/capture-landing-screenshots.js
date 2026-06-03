// Capture screenshots of each ERP module for the landing page FeaturesSection.
// Usage:
//   1. Make sure frontend on http://localhost:3001 and backend on http://localhost:5001
//   2. From E:/mykarkhana/frontend run: node scripts/capture-landing-screenshots.js
//
// We bypass the login form by hitting the API directly for a JWT, then injecting
// it into localStorage before opening the page. Much more reliable than clicking
// through the modal AuthScreen.

const path = require('path')
const { chromium } = require('playwright')

const FRONTEND = 'http://localhost:3001'
const BACKEND  = 'http://localhost:5001'
const LOGIN    = { login: 'atish', password: 'atish', company_id: 1 }
const VIEWPORT = { width: 1600, height: 900 }
const OUT_DIR  = path.resolve(__dirname, '..', 'public', 'landing')

const TARGETS = [
    { key: 'dashboard',  hash: 'dashboard',                label: 'Dashboard · Overview' },
    { key: 'customer',   hash: 'workorders',               label: 'Customer · Work Orders' },
    { key: 'production', hash: 'production-scheduler',     label: 'Production · Scheduler' },
    { key: 'supplier',   hash: 'supplier-purchase-orders', label: 'Supplier · POs' },
    { key: 'vendor',     hash: 'vendor-purchase-orders',   label: 'Vendor · Job Work POs' },
    { key: 'hr',         hash: 'payroll-run',              label: 'HR · Payroll Run' },
    { key: 'reports',    hash: 'daily-reports',            label: 'Reports · Center' }
]

async function fetchToken() {
    const res = await fetch(`${BACKEND}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(LOGIN)
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data?.success) {
        throw new Error(`Login failed (${res.status}): ${data?.error || 'unknown'}`)
    }
    return { token: data.token, user: data.user }
}

async function main() {
    console.log('• Authenticating against backend...')
    const { token, user } = await fetchToken()
    console.log(`✓ Got token for user ${user?.username} (company ${user?.company_id})`)

    const browser = await chromium.launch({ headless: true })
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 })
    const page = await context.newPage()

    page.on('console', (msg) => {
        if (msg.type() === 'error') console.log('  [browser err]', msg.text().slice(0, 200))
    })

    try {
        // Step 1: open the app once to set localStorage origin
        await page.goto(FRONTEND, { waitUntil: 'domcontentloaded' })

        // Step 2: inject token into localStorage so AuthContext picks it up
        await page.evaluate(({ token, user }) => {
            localStorage.setItem('mk_token', token)
            localStorage.setItem('mk_user', JSON.stringify(user))
        }, { token, user })

        // Step 3: reload so the AuthContext bootstraps with the stored token
        await page.goto(`${FRONTEND}/#dashboard`, { waitUntil: 'networkidle' })
        await page.waitForTimeout(2200)

        for (const target of TARGETS) {
            const out = path.join(OUT_DIR, `${target.key}.png`)
            console.log(`• Capturing ${target.label}`)
            await page.evaluate((hash) => { window.location.hash = hash }, target.hash)
            await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {})
            await page.waitForTimeout(2200)
            await page.screenshot({ path: out, fullPage: false })
            console.log(`  ✓ ${out}`)
        }

        console.log('\n✓ All screenshots done. See:', OUT_DIR)
    } catch (error) {
        console.error('\n✗ Failed:', error?.message || error)
        process.exitCode = 1
    } finally {
        await browser.close()
    }
}

main()
