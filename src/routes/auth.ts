import { Hono } from 'hono'
import { getCookie } from 'hono/cookie'
import {
  getSessionFromCookie,
  SESSION_COOKIE_NAME,
  buildSessionCookie,
  encryptSession,
  createSession,
  Tokens,
  Session,
} from '../lib/session/index.js'
import { encryptSession as encryptGitHubSession, buildSessionCookie as buildGitHubSessionCookie } from '../lib/session/create-github.js'
import { getOAuthToken } from '../lib/session/get-oauth-token.js'
import { isAdministrator } from '../lib/db/users.js'
import { isRelativeUrl } from '../lib/utils/index.js'

const auth = new Hono()

// GET /auth/signout - Sign out user
auth.get('/signout', async (c) => {
  const cookieValue = getCookie(c, SESSION_COOKIE_NAME)
  const session = await getSessionFromCookie(cookieValue)

  if (session) {
    if (session.authProvider === 'github') {
      try {
        const tokenData = await getOAuthToken(session.user.id, 'github')
        if (tokenData) {
          await fetch(`https://api.github.com/applications/${process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID}/token`, {
            method: 'DELETE',
            headers: {
              Authorization: `Basic ${Buffer.from(`${process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID}:${process.env.GITHUB_CLIENT_SECRET}`).toString('base64')}`,
              Accept: 'application/vnd.github.v3+json',
            },
            body: JSON.stringify({ access_token: tokenData.accessToken }),
          })
        }
      } catch (error) {
        console.error('Failed to revoke GitHub token:', error)
      }
    } else {
      try {
        const tokenData = await getOAuthToken(session.user.id, 'vercel')
        if (tokenData) {
          await fetch('https://vercel.com/api/login/oauth/token/revoke', {
            method: 'POST',
            body: new URLSearchParams({ token: tokenData.accessToken }),
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              Authorization: `Basic ${Buffer.from(`${process.env.NEXT_PUBLIC_VERCEL_CLIENT_ID}:${process.env.VERCEL_CLIENT_SECRET}`).toString('base64')}`,
            },
          })
        }
      } catch (error) {
        console.error('Failed to revoke Vercel token:', error)
      }
    }
  }

  const redirectUrl = isRelativeUrl(c.req.query('next') ?? '/') ? c.req.query('next') : '/'

  c.header('Set-Cookie', buildSessionCookie('', true))
  return c.json({ url: redirectUrl })
})

// GET /auth/info - Get current session info
auth.get('/info', async (c) => {
  const cookieValue = getCookie(c, SESSION_COOKIE_NAME)
  const existingSession = await getSessionFromCookie(cookieValue)

  let session: Session | undefined

  if (existingSession && existingSession.authProvider === 'github') {
    const siteAdmin = await isAdministrator(existingSession.user.username)
    session = {
      ...existingSession,
      user: {
        ...existingSession.user,
        siteAdmin,
      },
    }
  } else if (existingSession) {
    const tokenData = await getOAuthToken(existingSession.user.id, 'vercel')
    if (tokenData) {
      const tokens: Tokens = {
        accessToken: tokenData.accessToken,
        expiresAt: tokenData.expiresAt?.getTime(),
      }
      session = await createSession(tokens)
    } else {
      session = existingSession
    }
  } else {
    session = undefined
  }

  const data = session
    ? { user: session.user, authProvider: session.authProvider }
    : { user: undefined }

  // Set updated session cookie
  if (session) {
    if (session.authProvider === 'github') {
      const sessionValue = await encryptGitHubSession(session)
      c.header('Set-Cookie', buildGitHubSessionCookie(sessionValue))
    } else {
      const sessionValue = await encryptSession(session)
      c.header('Set-Cookie', buildSessionCookie(sessionValue))
    }
  }

  return c.json(data)
})

export default auth
