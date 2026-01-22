import { Hono } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { CodeChallengeMethod, OAuth2Client, generateCodeVerifier, generateState } from 'arctic'
import { isRelativeUrl } from '../lib/utils/index.js'
import { createSession, encryptSession, buildSessionCookie, SESSION_COOKIE_NAME } from '../lib/session/index.js'

const vercel = new Hono()

// POST /auth/signin/vercel - Initiate Vercel OAuth
vercel.post('/signin', async (c) => {
  const origin = c.req.header('origin') || process.env.PUBLIC_URL || 'http://localhost:3000'

  const client = new OAuth2Client(
    process.env.NEXT_PUBLIC_VERCEL_CLIENT_ID ?? '',
    process.env.VERCEL_CLIENT_SECRET ?? '',
    `${origin}/api/auth/callback/vercel`,
  )

  const state = generateState()
  const verifier = generateCodeVerifier()
  const url = client.createAuthorizationURLWithPKCE(
    'https://vercel.com/oauth/authorize',
    state,
    CodeChallengeMethod.S256,
    verifier,
    [],
  )

  const redirectTo = isRelativeUrl(c.req.query('next') ?? '/') ? (c.req.query('next') ?? '/') : '/'

  setCookie(c, 'vercel_oauth_redirect_to', redirectTo, {
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 60 * 10,
    sameSite: 'Lax',
  })
  setCookie(c, 'vercel_oauth_state', state, {
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 60 * 10,
    sameSite: 'Lax',
  })
  setCookie(c, 'vercel_oauth_code_verifier', verifier, {
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 60 * 10,
    sameSite: 'Lax',
  })

  return c.json({ url: url.toString() })
})

// GET /auth/callback/vercel - Vercel OAuth callback
vercel.get('/callback', async (c) => {
  const code = c.req.query('code')
  const state = c.req.query('state')
  const storedState = getCookie(c, 'vercel_oauth_state') ?? null
  const storedVerifier = getCookie(c, 'vercel_oauth_code_verifier') ?? null
  const storedRedirectTo = getCookie(c, 'vercel_oauth_redirect_to') ?? null

  if (!code || !state || storedState !== state || !storedRedirectTo || !storedVerifier) {
    return c.text('Invalid OAuth state', 400)
  }

  const origin = c.req.header('origin') || process.env.PUBLIC_URL || 'http://localhost:3000'

  const client = new OAuth2Client(
    process.env.NEXT_PUBLIC_VERCEL_CLIENT_ID ?? '',
    process.env.VERCEL_CLIENT_SECRET ?? '',
    `${origin}/api/auth/callback/vercel`,
  )

  let tokens: Awaited<ReturnType<typeof client.validateAuthorizationCode>>

  try {
    tokens = await client.validateAuthorizationCode('https://vercel.com/api/login/oauth/token', code, storedVerifier)
  } catch (error) {
    console.error('Failed to validate authorization code:', error)
    return c.text('Failed to validate authorization code', 400)
  }

  const session = await createSession({
    accessToken: tokens.accessToken(),
    expiresAt: tokens.accessTokenExpiresAt().getTime(),
    refreshToken: tokens.hasRefreshToken() ? tokens.refreshToken() : undefined,
  })

  if (!session) {
    console.error('[Vercel Callback] Failed to create session')
    return c.text('Failed to create session', 500)
  }

  const sessionValue = await encryptSession(session)

  deleteCookie(c, 'vercel_oauth_state')
  deleteCookie(c, 'vercel_oauth_code_verifier')
  deleteCookie(c, 'vercel_oauth_redirect_to')

  c.header('Set-Cookie', buildSessionCookie(sessionValue))
  return c.redirect(storedRedirectTo)
})

export default vercel
