import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import routes from './routes/index.js'

const app = new Hono()

// Middleware
app.use('*', logger())
app.use(
  '*',
  cors({
    origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
    credentials: true,
  }),
)

// Health check
app.get('/health', (c) => c.json({ status: 'ok', service: 'auth' }))

// API routes
app.route('/api', routes)

// Start server
const port = parseInt(process.env.PORT || '3001', 10)

console.log(`Auth service starting on port ${port}`)

serve({
  fetch: app.fetch,
  port,
})

console.log(`Auth service running at http://localhost:${port}`)
