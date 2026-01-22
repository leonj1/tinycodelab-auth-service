import type { Session } from './types.js'
import { upsertUser, isAdministrator } from '../db/users.js'
import { encrypt } from '../crypto.js'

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
