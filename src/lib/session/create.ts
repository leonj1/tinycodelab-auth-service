import type { Session, Tokens } from './types.js'
import { SESSION_COOKIE_NAME } from './constants.js'
import { encryptJWE } from '../jwe/index.js'
import { fetchTeams } from '../vercel-client/teams.js'
import { fetchUser } from '../vercel-client/user.js'
import { getHighestAccountLevel } from '../vercel-client/utils.js'
import { upsertUser, isAdministrator } from '../db/users.js'
import { encrypt } from '../crypto.js'
import ms from 'ms'

export async function createSession(tokens: Tokens): Promise<Session | undefined> {
  const [user, teams] = await Promise.all([fetchUser(tokens.accessToken), fetchTeams(tokens.accessToken)])

  if (!user) {
    console.log('Failed to fetch user')
    return undefined
  }

  const plan = teams ? getHighestAccountLevel(teams) : { plan: 'hobby' as const, team: null }

  const externalId = user.uid || user.id || ''
  const userId = await upsertUser({
    provider: 'vercel',
    externalId,
    accessToken: encrypt(tokens.accessToken),
    refreshToken: tokens.refreshToken ? encrypt(tokens.refreshToken) : undefined,
    scope: undefined,
    username: user.username,
    email: user.email,
    name: user.name,
    avatarUrl: `https://vercel.com/api/www/avatar/?u=${user.username}`,
    siteAdmin: false,
  })

  const siteAdmin = await isAdministrator(user.username)

  const session = {
    created: Date.now(),
    authProvider: 'vercel' as const,
    user: {
      id: userId,
      username: user.username,
      email: user.email,
      name: user.name,
      avatar: `https://vercel.com/api/www/avatar/?u=${user.username}`,
      siteAdmin,
    },
  }

  console.log('Created session with internal user ID:', session.user.id)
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
