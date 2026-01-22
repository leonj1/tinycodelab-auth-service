import type { Session } from './types.js'
import { SESSION_COOKIE_NAME } from './constants.js'
import { encryptJWE } from '../jwe/index.js'
import { upsertUser, isAdministrator } from '../db/users.js'
import { encrypt } from '../crypto.js'
import ms from 'ms'

interface GitHubUser {
  login: string
  id: number
  email: string | null
  name: string | null
  avatar_url: string
}

export async function createGitHubSession(accessToken: string, scope?: string): Promise<Session | undefined> {
  const userResponse = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github.v3+json',
    },
  })

  if (!userResponse.ok) {
    console.error('Failed to fetch GitHub user')
    return undefined
  }

  const githubUser = (await userResponse.json()) as GitHubUser

  let email = githubUser.email
  if (!email) {
    try {
      const emailsResponse = await fetch('https://api.github.com/user/emails', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/vnd.github.v3+json',
        },
      })
      if (emailsResponse.ok) {
        const emails = (await emailsResponse.json()) as Array<{ email: string; primary: boolean; verified: boolean }>
        const primaryEmail = emails.find((e) => e.primary && e.verified)
        email = primaryEmail?.email || emails[0]?.email || null
      }
    } catch (error) {
      console.error('Failed to fetch GitHub emails:', error)
    }
  }

  const userId = await upsertUser({
    provider: 'github',
    externalId: `${githubUser.id}`,
    accessToken: encrypt(accessToken),
    refreshToken: undefined,
    scope: scope || undefined,
    username: githubUser.login,
    email: email || undefined,
    name: githubUser.name || githubUser.login,
    avatarUrl: githubUser.avatar_url,
    siteAdmin: false,
  })

  const siteAdmin = await isAdministrator(githubUser.login)

  const session: Session = {
    created: Date.now(),
    authProvider: 'github',
    user: {
      id: userId,
      username: githubUser.login,
      email: email || undefined,
      name: githubUser.name || githubUser.login,
      avatar: githubUser.avatar_url,
      siteAdmin,
    },
  }

  console.log('Created GitHub session with internal user ID:', session.user.id)
  return session
}

const COOKIE_TTL = ms('1y')

export function buildSessionCookie(value: string, clear = false): string {
  if (clear) {
    return `${SESSION_COOKIE_NAME}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; ${process.env.NODE_ENV === 'production' ? 'Secure; ' : ''}SameSite=Lax`
  }

  const expires = new Date(Date.now() + COOKIE_TTL).toUTCString()
  return `${SESSION_COOKIE_NAME}=${value}; Path=/; Max-Age=${COOKIE_TTL / 1000}; Expires=${expires}; HttpOnly; ${process.env.NODE_ENV === 'production' ? 'Secure; ' : ''}SameSite=Lax`
}

export async function encryptSession(session: Session): Promise<string> {
  return encryptJWE(session, '1y')
}
