import { Hono } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { CodeChallengeMethod, OAuth2Client, generateCodeVerifier, generateState } from 'arctic'
import { isRelativeUrl } from '../lib/utils/index.js'
import { getSessionFromCookie, SESSION_COOKIE_NAME } from '../lib/session/index.js'
import {
  saveClaudeSubscription,
  getClaudeSubscriptionForUser,
  deleteClaudeSubscriptionForUser,
} from '../lib/claude/subscription.js'
import { getClaudeOAuthCredentialsForUser } from '../lib/claude/credentials.js'
import { CLAUDE_AUTH_ERROR_CODES } from '../lib/claude/errors.js'
import {
  ClaudeOAuthError,
  exchangeClaudeOAuthCode,
  fetchClaudeOAuthProfile,
  getClaudeOAuthConfig,
  normalizeClaudeAuthType,
  CLAUDE_OAUTH_AUTHORIZE_URL,
} from '../lib/claude/oauth.js'

const claude = new Hono()

function normalizeInput(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function parseCallbackValue(value: string): { code: string | null; state: string | null } {
  const trimmed = value.trim()
  if (!trimmed) return { code: null, state: null }

  try {
    const url = new URL(trimmed)
    return {
      code: url.searchParams.get('code'),
      state: url.searchParams.get('state'),
    }
  } catch {
    // continue parsing below
  }

  const queryStart = trimmed.indexOf('?')
  const hashStart = trimmed.indexOf('#')
  const query =
    queryStart >= 0
      ? trimmed.slice(queryStart + 1)
      : hashStart >= 0
        ? trimmed.slice(hashStart + 1)
        : trimmed.startsWith('?')
          ? trimmed.slice(1)
          : trimmed
  const params = new URLSearchParams(query)
  const code = params.get('code')
  const state = params.get('state')
  if (code || state) {
    return { code, state }
  }

  return { code: trimmed, state: null }
}

// POST /auth/claude/connect - Initiate Claude OAuth
claude.post('/connect', async (c) => {
  console.info('Claude connect: request received')

  const cookieValue = getCookie(c, SESSION_COOKIE_NAME)
  let session: Awaited<ReturnType<typeof getSessionFromCookie>>
  try {
    session = await getSessionFromCookie(cookieValue)
  } catch {
    console.error('Claude connect: session retrieval failed')
    return c.text('Session unavailable', 500)
  }

  if (!session?.user?.id) {
    console.info('Claude connect: unauthorized')
    return c.text('Unauthorized', 401)
  }

  let requestedAuthType: string | null = null
  try {
    const body = await c.req.json()
    requestedAuthType = typeof body?.authType === 'string' ? body.authType : null
    if (!requestedAuthType) {
      requestedAuthType = c.req.query('authType') ?? null
    }
    console.info('Claude connect: request body parsed')
  } catch {
    requestedAuthType = c.req.query('authType') ?? null
    console.info('Claude connect: request body not JSON')
  }

  const authType = normalizeClaudeAuthType(requestedAuthType)
  const config = getClaudeOAuthConfig(authType)
  if (!config) {
    console.error('Claude connect: OAuth config missing')
    return c.text('Claude OAuth is not configured', 500)
  }
  console.info('Claude connect: OAuth config resolved')

  const client = new OAuth2Client(config.clientId, '', config.redirectUri)

  const state = generateState()
  const verifier = generateCodeVerifier()

  let authUrl: URL
  try {
    authUrl = client.createAuthorizationURLWithPKCE(
      CLAUDE_OAUTH_AUTHORIZE_URL,
      state,
      CodeChallengeMethod.S256,
      verifier,
      config.scopes,
    )
  } catch {
    console.error('Claude connect: failed to create auth URL')
    return c.text('Failed to start Claude OAuth', 500)
  }
  console.info('Claude connect: OAuth URL generated')

  const redirectTo = isRelativeUrl(c.req.query('next') ?? '/') ? (c.req.query('next') ?? '/') : '/'

  try {
    setCookie(c, 'claude_oauth_state', state, {
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 60 * 10,
      sameSite: 'Lax',
    })
    setCookie(c, 'claude_oauth_code_verifier', verifier, {
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 60 * 10,
      sameSite: 'Lax',
    })
    setCookie(c, 'claude_oauth_redirect_to', redirectTo, {
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 60 * 10,
      sameSite: 'Lax',
    })
    setCookie(c, 'claude_oauth_auth_type', config.authType, {
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 60 * 10,
      sameSite: 'Lax',
    })
  } catch {
    console.error('Claude connect: failed to set OAuth cookies')
    return c.text('Failed to start Claude OAuth', 500)
  }
  console.info('Claude connect: OAuth cookies set')

  console.info('Claude connect: OAuth redirect ready')
  return c.json({ url: authUrl.toString() })
})

async function completeClaudeOAuthFlow(input: {
  userId: string
  code: string
  state: string
  storedState: string | null
  storedVerifier: string | null
  storedRedirectTo: string | null
  storedAuthType: string | null
}): Promise<{ redirectTo: string | null }> {
  if (input.storedState !== input.state || input.storedVerifier === null) {
    const hasCookie = input.storedState !== null
    const stateMatch = input.storedState === input.state
    const hasVerifier = input.storedVerifier !== null
    throw new Error(`Invalid OAuth state (cookie=${hasCookie}, match=${stateMatch}, verifier=${hasVerifier})`)
  }

  const authType = normalizeClaudeAuthType(input.storedAuthType)
  const config = getClaudeOAuthConfig(authType)
  if (!config) {
    throw new Error('Claude OAuth is not configured')
  }

  let tokens: { accessToken: string; refreshToken: string | null; expiresAt: Date | null; scopes: string[] }
  try {
    tokens = await exchangeClaudeOAuthCode({
      code: input.code,
      codeVerifier: input.storedVerifier,
      redirectUri: config.redirectUri,
      clientId: config.clientId,
      scopes: config.scopes,
      state: input.state,
    })
  } catch {
    throw new Error('Failed to exchange code for token')
  }

  let profile = null
  try {
    profile = await fetchClaudeOAuthProfile(tokens.accessToken)
  } catch (error) {
    if (error instanceof ClaudeOAuthError && error.code === CLAUDE_AUTH_ERROR_CODES.REVOKED) {
      throw new Error('Failed to validate Claude subscription')
    }
  }

  await saveClaudeSubscription({
    userId: input.userId,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt: tokens.expiresAt,
    planType: profile?.subscriptionType ?? null,
    authType,
    scopes: tokens.scopes,
    email: profile?.email ?? null,
    organizationId: profile?.organizationId ?? null,
    organizationName: profile?.organizationName ?? null,
  })

  return { redirectTo: input.storedRedirectTo }
}

// POST /auth/claude/callback - Claude OAuth callback (JSON body)
claude.post('/callback', async (c) => {
  const cookieValue = getCookie(c, SESSION_COOKIE_NAME)
  const session = await getSessionFromCookie(cookieValue)
  if (!session?.user?.id) {
    return c.text('Unauthorized', 401)
  }

  let body: { code?: unknown; state?: unknown; callbackUrl?: unknown } = {}
  try {
    body = (await c.req.json()) as { code?: unknown; state?: unknown; callbackUrl?: unknown }
  } catch {
    return c.text('Invalid request', 400)
  }

  let code = normalizeInput(body.code)
  let state = normalizeInput(body.state)
  const callbackUrl = normalizeInput(body.callbackUrl)

  if (callbackUrl) {
    const parsed = parseCallbackValue(callbackUrl)
    code = code ?? parsed.code
    state = state ?? parsed.state
  }

  const storedState = getCookie(c, 'claude_oauth_state') ?? null
  const storedVerifier = getCookie(c, 'claude_oauth_code_verifier') ?? null
  const storedRedirectTo = getCookie(c, 'claude_oauth_redirect_to') ?? null
  const storedAuthType = getCookie(c, 'claude_oauth_auth_type') ?? null

  if (!state) {
    state = storedState
  }

  if (!code || !state) {
    return c.text('Invalid OAuth response', 400)
  }

  try {
    const result = await completeClaudeOAuthFlow({
      userId: session.user.id,
      code,
      state,
      storedState,
      storedVerifier,
      storedRedirectTo,
      storedAuthType,
    })

    deleteCookie(c, 'claude_oauth_state')
    deleteCookie(c, 'claude_oauth_code_verifier')
    deleteCookie(c, 'claude_oauth_redirect_to')
    deleteCookie(c, 'claude_oauth_auth_type')

    return c.json({ success: true, redirectTo: result.redirectTo })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to complete OAuth'
    const status = message === 'Claude OAuth is not configured' ? 500 : 400
    return c.text(message, status)
  }
})

// GET /auth/claude/callback - Claude OAuth callback (query params)
claude.get('/callback', async (c) => {
  const cookieValue = getCookie(c, SESSION_COOKIE_NAME)
  const session = await getSessionFromCookie(cookieValue)
  if (!session?.user?.id) {
    return c.text('Unauthorized', 401)
  }

  const code = c.req.query('code')
  const state = c.req.query('state')

  const storedState = getCookie(c, 'claude_oauth_state') ?? null
  const storedVerifier = getCookie(c, 'claude_oauth_code_verifier') ?? null
  const storedRedirectTo = getCookie(c, 'claude_oauth_redirect_to') ?? null
  const storedAuthType = getCookie(c, 'claude_oauth_auth_type') ?? null

  if (!code || !state) {
    return c.text('Invalid OAuth state', 400)
  }

  try {
    const result = await completeClaudeOAuthFlow({
      userId: session.user.id,
      code,
      state,
      storedState,
      storedVerifier,
      storedRedirectTo,
      storedAuthType,
    })

    deleteCookie(c, 'claude_oauth_state')
    deleteCookie(c, 'claude_oauth_code_verifier')
    deleteCookie(c, 'claude_oauth_redirect_to')
    deleteCookie(c, 'claude_oauth_auth_type')

    const origin = c.req.header('origin') || process.env.PUBLIC_URL || 'http://localhost:3000'
    const redirectUrl = new URL(result.redirectTo ?? '/', origin)
    redirectUrl.searchParams.set('claude_connected', 'true')

    return c.redirect(redirectUrl.toString())
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to complete OAuth'
    const status = message === 'Claude OAuth is not configured' ? 500 : 400
    return c.text(message, status)
  }
})

// GET /auth/claude/status - Check Claude subscription status
claude.get('/status', async (c) => {
  const cookieValue = getCookie(c, SESSION_COOKIE_NAME)
  const session = await getSessionFromCookie(cookieValue)
  if (!session?.user?.id) {
    return c.json({ connected: false })
  }

  let subscription = await getClaudeSubscriptionForUser(session.user.id)

  if (!subscription) {
    return c.json({ connected: false })
  }

  if (subscription.expiresAt && subscription.expiresAt.getTime() <= Date.now()) {
    try {
      await getClaudeOAuthCredentialsForUser(session.user.id)
      subscription = await getClaudeSubscriptionForUser(session.user.id)
    } catch {
      return c.json({ connected: false })
    }
    if (!subscription) {
      return c.json({ connected: false })
    }
  }

  return c.json({
    connected: true,
    planType: subscription.planType,
    expiresAt: subscription.expiresAt?.toISOString() ?? null,
  })
})

// DELETE /auth/claude/disconnect - Disconnect Claude subscription
claude.delete('/disconnect', async (c) => {
  const cookieValue = getCookie(c, SESSION_COOKIE_NAME)
  const session = await getSessionFromCookie(cookieValue)
  if (!session?.user?.id) {
    return c.json({ success: false, error: 'Unauthorized' }, 401)
  }

  const removed = await deleteClaudeSubscriptionForUser(session.user.id)

  return c.json({ success: removed })
})

export default claude
