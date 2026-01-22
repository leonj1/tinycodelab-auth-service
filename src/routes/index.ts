import { Hono } from 'hono'
import github from './github.js'
import vercel from './vercel.js'
import claude from './claude.js'
import auth from './auth.js'

const routes = new Hono()

// Mount auth routes
routes.route('/auth', auth)
routes.route('/auth/github', github)
routes.route('/auth/signin/github', github)
routes.route('/auth/signin/vercel', vercel)
routes.route('/auth/callback/vercel', vercel)
routes.route('/auth/claude', claude)

export default routes
