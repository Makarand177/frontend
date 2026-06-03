#!/usr/bin/env node
/**
 * Wrapper around `next dev` and `next start` that:
 *  - respects an explicit PORT env (production / PM2) and fails if busy
 *  - falls back to the next free port (up to +20) when PORT is unset (local)
 */
const net = require('net')
const { spawn } = require('child_process')

const mode = process.argv[2]
if (mode !== 'dev' && mode !== 'start') {
    console.error('Usage: node scripts/run-next.js <dev|start>')
    process.exit(1)
}

function tryBind(port, host) {
    return new Promise((resolve) => {
        const server = net.createServer()
        server.once('error', () => resolve(false))
        server.once('listening', () => server.close(() => resolve(true)))
        try {
            server.listen(port, host)
        } catch (_err) {
            resolve(false)
        }
    })
}

async function isPortFree(port) {
    // Next.js binds to whichever stack is available — on Windows IPv4 and
    // IPv6 are independent, so we must verify both are clear.
    const v4 = await tryBind(port, '0.0.0.0')
    if (!v4) return false
    const v6 = await tryBind(port, '::')
    return v6
}

async function findFreePort(start, span = 20) {
    for (let p = start; p < start + span; p++) {
        if (await isPortFree(p)) return p
    }
    throw new Error(`No free port found in range ${start}-${start + span - 1}`)
}

async function main() {
    const explicit = process.env.PORT && process.env.PORT.trim()
    let port

    if (explicit) {
        port = Number(explicit)
        if (!Number.isInteger(port) || port <= 0) {
            console.error(`Invalid PORT="${explicit}".`)
            process.exit(1)
        }
        if (!(await isPortFree(port))) {
            console.error(
                `Port ${port} (from $PORT) is already in use. ` +
                `Refusing to fall back because PORT was set explicitly.`
            )
            process.exit(1)
        }
    } else {
        const preferred = 3005
        port = await findFreePort(preferred)
        if (port !== preferred) {
            console.log(
                `⚠  Port ${preferred} busy — starting on ${port} instead.\n`
            )
        }
    }

    const child = spawn('next', [mode, '-p', String(port)], {
        stdio: 'inherit',
        shell: true,
        env: { ...process.env, PORT: String(port) }
    })

    const forward = (sig) => () => child.kill(sig)
    process.on('SIGINT', forward('SIGINT'))
    process.on('SIGTERM', forward('SIGTERM'))

    child.on('exit', (code) => process.exit(code ?? 0))
}

main().catch((err) => {
    console.error(err.message || err)
    process.exit(1)
})
