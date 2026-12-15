import express from 'express'
import { resolve } from 'node:path'
import { createServer } from 'node:http'
import { createEngine, validInput } from './narrative.mjs'
import { createOracleEngine, validOracleInput } from './oracle.mjs'

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1)
const server = createServer(app)
const engine = createEngine({ apiKey: process.env.ANTHROPIC_API_KEY, model: process.env.CLAUDE_MODEL || undefined })
const oracleEngine = createOracleEngine({ apiKey: process.env.ANTHROPIC_API_KEY, model: process.env.CLAUDE_MODEL || undefined })
const windows = new Map()
const oracleWindows = new Map()
const interval = setInterval(() => {
  for (const [ip, slot] of windows) if (slot.until <= Date.now()) windows.delete(ip)
  for (const [ip, slot] of oracleWindows) if (slot.until <= Date.now()) oracleWindows.delete(ip)
}, 60000).unref()
server.once('close', () => clearInterval(interval))

app.post('/api/narrative', express.json({ limit: '2kb' }), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  const origin = req.get('origin')
  if (origin && URL.parse(origin)?.host !== req.get('host')) return res.sendStatus(403)
  const input = validInput(req.body)
  if (!input) return res.status(400).json({ error: 'invalid_input' })
  const ip = req.ip || req.socket.remoteAddress
  let slot = windows.get(ip)
  if (!slot || slot.until <= Date.now()) {
    slot = { count: 0, until: Date.now() + 60000 }
    windows.set(ip, slot)
  }
  if (++slot.count > 6) return res.set('Retry-After', String(Math.ceil((slot.until - Date.now()) / 1000))).status(429).json({ error: 'rate_limited' })
  res.json(await engine(input))
})
app.post('/api/oracle', express.json({ limit: '16kb' }), async (req, res) => {
  res.set('Cache-Control', 'no-store')
  const origin = req.get('origin')
  if (origin && URL.parse(origin)?.host !== req.get('host')) return res.sendStatus(403)
  const input = validOracleInput(req.body)
  if (!input) return res.status(400).json({ error: 'invalid_input' })
  const ip = req.ip || req.socket.remoteAddress
  let slot = oracleWindows.get(ip)
  if (!slot || slot.until <= Date.now()) {
    slot = { count: 0, until: Date.now() + 60000 }
    oracleWindows.set(ip, slot)
  }
  if (++slot.count > 45) return res.set('Retry-After', String(Math.ceil((slot.until - Date.now()) / 1000))).status(429).json({ error: 'rate_limited' })
  res.json(await oracleEngine(input))
})
app.get('/health', (_req, res) => res.json({ ok: true }))
app.use('/api', (_req, res) => res.sendStatus(404))
app.use((error, _req, res, _next) => res.status(error.status || 500).json({ error: 'request_failed' }))
if (process.argv.includes('--dev')) {
  const { createServer: createViteServer } = await import('vite')
  const vite = await createViteServer({ server: { middlewareMode: true, hmr: { server } }, appType: 'spa' })
  app.use(vite.middlewares)
} else {
  app.use(express.static(resolve('dist')))
  app.get('/', (_req, res) => res.sendFile(resolve('dist/index.html')))
}
const port = Number(process.env.PORT || 5173)
const host = process.env.HOST || (process.argv.includes('--dev') || process.env.PORT === '0' ? '127.0.0.1' : '0.0.0.0')
server.listen(port, host, () => console.log(`BEFORE AGAIN · http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${server.address().port}`))
