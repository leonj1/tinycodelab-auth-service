import { Hono } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { generateState } from 'arctic'
import { nanoid } from 'nanoid'
import { db } from '../lib/db/client.js'
import { users, accounts, keys } from '../lib/db/schema.js'
import { eq, and } from 'drizzle-orm'
import { isRelativeUrl } from '../lib/utils/index.js'
import { getSessionFromCookie, SESSION_COOKIE_NAME } from '../lib/session/index.js'
import { createGitHubSession, encryptSession, buildSessionCookie } from '../lib/session/create-github.js'
import { encrypt } from '../lib/crypto.js'

const github = new Hono()

// GET /auth/signin/github - Initiate GitHub OAuth (primary sign-in)
github.get('/signin', async (c) => {
  const cookieValue = getCookie(c, SESSION_COOKIE_NAME)
  const session = await getSessionFromCookie(cookieValue)

  const clientId = process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID
  const origin = c.req.header('origin') || process.env.PUBLIC_URL || 'http://localhost:3000'
  const redirectUri = `${origin}/api/auth/github/callback`

  if (!clientId) {
    return c.redirect('/?error=github_not_configured')
  }

  const state = generateState()
  let redirectTo = isRelativeUrl(c.req.query('next') ?? '/') ? (c.req.query('next') ?? '/') : '/'

  const isSignInFlow = !session?.user
  const authMode = isSignInFlow ? 'signin' : 'connect'

  if (!isSignInFlow) {
    const url = new URL(redirectTo, origin)
    url.searchParams.set('github_connected', 'true')
    redirectTo = url.pathname + url.search
  }

  setCookie(c, 'github_auth_redirect_to', redirectTo, {
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 60 * 10,
    sameSite: 'Lax',
  })
  setCookie(c, 'github_auth_state', state, {
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 60 * 10,
    sameSite: 'Lax',
  })
  setCookie(c, 'github_auth_mode', authMode, {
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 60 * 10,
    sameSite: 'Lax',
  })

  if (!isSignInFlow && session?.user?.id) {
    setCookie(c, 'github_oauth_user_id', session.user.id, {
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 60 * 10,
      sameSite: 'Lax',
    })
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'repo,read:user,user:email',
    state: state,
  })

  const url = `https://github.com/login/oauth/authorize?${params.toString()}`
  return c.redirect(url)
})

// GET /auth/github/callback - GitHub OAuth callback
github.get('/callback', async (c) => {
  const code = c.req.query('code')
  const state = c.req.query('state')

  const authMode = getCookie(c, 'github_auth_mode') ?? null
  const isSignInFlow = authMode === 'signin'

  const storedState = getCookie(c, authMode ? 'github_auth_state' : 'github_oauth_state') ?? null
  const storedRedirectTo = getCookie(c, authMode ? 'github_auth_redirect_to' : 'github_oauth_redirect_to') ?? null
  const storedUserId = getCookie(c, 'github_oauth_user_id') ?? null

  if (isSignInFlow) {
    if (!code || !state || storedState !== state || !storedRedirectTo) {
      return c.text('Invalid OAuth state', 400)
    }
  } else {
    if (!code || !state || storedState !== state || !storedRedirectTo || !storedUserId) {
      return c.text('Invalid OAuth state', 400)
    }
  }

  const clientId = process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID
  const clientSecret = process.env.GITHUB_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    return c.text('GitHub OAuth not configured', 500)
  }

  try {
    console.log('[GitHub Callback] Starting OAuth flow, mode:', authMode)

    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code: code,
      }),
    })

    if (!tokenResponse.ok) {
      console.error('[GitHub Callback] Token exchange failed with status:', tokenResponse.status)
      return c.text('Failed to exchange code for token', 400)
    }

    const tokenData = (await tokenResponse.json()) as {
      access_token: string
      scope: string
      token_type: string
      error?: string
      error_description?: string
    }

    if (!tokenData.access_token) {
      console.error('[GitHub Callback] Failed to get GitHub access token:', tokenData)
      return c.text(
        `Failed to authenticate with GitHub: ${tokenData.error_description || tokenData.error || 'Unknown error'}`,
        400,
      )
    }

    const userResponse = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github.v3+json',
      },
    })

    const githubUser = (await userResponse.json()) as {
      login: string
      id: number
    }

    if (isSignInFlow) {
      console.log('[GitHub Callback] Sign-in flow - creating GitHub session')
      const session = await createGitHubSession(tokenData.access_token, tokenData.scope)

      if (!session) {
        console.error('[GitHub Callback] Failed to create GitHub session')
        return c.text('Failed to create session', 500)
      }

      console.log('[GitHub Callback] GitHub session created for user:', session.user.id)

      const sessionValue = await encryptSession(session)

      deleteCookie(c, 'github_auth_state')
      deleteCookie(c, 'github_auth_redirect_to')
      deleteCookie(c, 'github_auth_mode')

      c.header('Set-Cookie', buildSessionCookie(sessionValue))
      return c.redirect(storedRedirectTo)
    } else {
      const encryptedToken = encrypt(tokenData.access_token)

      const existingAccount = await db
        .select()
        .from(accounts)
        .where(and(eq(accounts.provider, 'github'), eq(accounts.externalUserId, `${githubUser.id}`)))
        .limit(1)

      if (existingAccount.length > 0) {
        const connectedUserId = existingAccount[0].userId

        if (connectedUserId !== storedUserId) {
          console.log(
            `[GitHub Callback] Merging accounts: GitHub account ${githubUser.id} belongs to user ${connectedUserId}, connecting to user ${storedUserId}`,
          )

          // Note: tasks table doesn't exist in auth service - this would need to be handled via API call to main service
          await db.update(accounts).set({ userId: storedUserId! }).where(eq(accounts.userId, connectedUserId))
          await db.update(keys).set({ userId: storedUserId! }).where(eq(keys.userId, connectedUserId))
          await db.delete(users).where(eq(users.id, connectedUserId))

          console.log(
            `[GitHub Callback] Account merge complete. Old user ${connectedUserId} merged into ${storedUserId}`,
          )

          await db
            .update(accounts)
            .set({
              userId: storedUserId!,
              accessToken: encryptedToken,
              scope: tokenData.scope,
              username: githubUser.login,
              updatedAt: new Date(),
            })
            .where(eq(accounts.id, existingAccount[0].id))
        } else {
          await db
            .update(accounts)
            .set({
              accessToken: encryptedToken,
              scope: tokenData.scope,
              username: githubUser.login,
              updatedAt: new Date(),
            })
            .where(eq(accounts.id, existingAccount[0].id))
        }
      } else {
        await db.insert(accounts).values({
          id: nanoid(),
          userId: storedUserId!,
          provider: 'github',
          externalUserId: `${githubUser.id}`,
          accessToken: encryptedToken,
          scope: tokenData.scope,
          username: githubUser.login,
        })
      }

      if (authMode) {
        deleteCookie(c, 'github_auth_state')
        deleteCookie(c, 'github_auth_redirect_to')
        deleteCookie(c, 'github_auth_mode')
      } else {
        deleteCookie(c, 'github_oauth_state')
        deleteCookie(c, 'github_oauth_redirect_to')
      }
      deleteCookie(c, 'github_oauth_user_id')

      const origin = c.req.header('origin') || process.env.PUBLIC_URL || 'http://localhost:3000'
      return c.redirect(new URL(storedRedirectTo, origin).toString())
    }
  } catch (error) {
    console.error('[GitHub Callback] OAuth callback error:', error)
    return c.text(
      `Failed to complete GitHub authentication: ${error instanceof Error ? error.message : 'Unknown error'}`,
      500,
    )
  }
})

// GET /auth/github/status - Check GitHub connection status
github.get('/status', async (c) => {
  const cookieValue = getCookie(c, SESSION_COOKIE_NAME)
  const session = await getSessionFromCookie(cookieValue)

  if (!session?.user) {
    return c.json({ connected: false })
  }

  if (!session.user.id) {
    console.error('GitHub status check: session.user.id is undefined')
    return c.json({ connected: false })
  }

  try {
    const account = await db
      .select({
        username: accounts.username,
        createdAt: accounts.createdAt,
      })
      .from(accounts)
      .where(and(eq(accounts.userId, session.user.id), eq(accounts.provider, 'github')))
      .limit(1)

    if (account.length > 0) {
      return c.json({
        connected: true,
        username: account[0].username,
        connectedAt: account[0].createdAt,
      })
    }

    const user = await db
      .select({
        username: users.username,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(and(eq(users.id, session.user.id), eq(users.provider, 'github')))
      .limit(1)

    if (user.length > 0) {
      return c.json({
        connected: true,
        username: user[0].username,
        connectedAt: user[0].createdAt,
      })
    }

    return c.json({ connected: false })
  } catch (error) {
    console.error('Error checking GitHub connection status:', error)
    return c.json({ connected: false, error: 'Failed to check status' }, 500)
  }
})

// POST /auth/github/disconnect - Disconnect GitHub account
github.post('/disconnect', async (c) => {
  const cookieValue = getCookie(c, SESSION_COOKIE_NAME)
  const session = await getSessionFromCookie(cookieValue)

  if (!session?.user) {
    console.log('Disconnect GitHub: No session found')
    return c.json({ error: 'Not authenticated' }, 401)
  }

  if (!session.user.id) {
    console.error('Session user.id is undefined. Session:', session)
    return c.json({ error: 'Invalid session - user ID missing' }, 400)
  }

  if (session.authProvider === 'github') {
    return c.json({ error: 'Cannot disconnect primary authentication method' }, 400)
  }

  console.log('Disconnecting GitHub account for user:', session.user.id)

  try {
    await db.delete(accounts).where(and(eq(accounts.userId, session.user.id), eq(accounts.provider, 'github')))

    console.log('GitHub account disconnected successfully for user:', session.user.id)
    return c.json({ success: true })
  } catch (error) {
    console.error('Error disconnecting GitHub:', error)
    return c.json(
      { error: 'Failed to disconnect', details: error instanceof Error ? error.message : 'Unknown error' },
      500,
    )
  }
})

export default github
