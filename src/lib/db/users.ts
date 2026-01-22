import { db } from './client.js'
import { users, accounts, type InsertUser } from './schema.js'
import { eq, and } from 'drizzle-orm'
import { nanoid } from 'nanoid'

export async function upsertUser(
  userData: Omit<InsertUser, 'id' | 'createdAt' | 'updatedAt' | 'lastLoginAt'>,
): Promise<string> {
  const { provider, externalId, accessToken, refreshToken, scope } = userData

  const existingUser = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.provider, provider), eq(users.externalId, externalId)))
    .limit(1)

  if (existingUser.length > 0) {
    await db
      .update(users)
      .set({
        accessToken,
        refreshToken,
        scope,
        username: userData.username,
        email: userData.email,
        name: userData.name,
        avatarUrl: userData.avatarUrl,
        updatedAt: new Date(),
        lastLoginAt: new Date(),
      })
      .where(eq(users.id, existingUser[0].id))

    return existingUser[0].id
  }

  if (provider === 'github') {
    const existingAccount = await db
      .select({ userId: accounts.userId })
      .from(accounts)
      .where(and(eq(accounts.provider, 'github'), eq(accounts.externalUserId, externalId)))
      .limit(1)

    if (existingAccount.length > 0) {
      console.log(
        `[upsertUser] GitHub account (${externalId}) is already connected to user ${existingAccount[0].userId}. Using existing user.`,
      )

      await db
        .update(users)
        .set({
          updatedAt: new Date(),
          lastLoginAt: new Date(),
        })
        .where(eq(users.id, existingAccount[0].userId))

      return existingAccount[0].userId
    }
  }

  const userId = nanoid()
  const now = new Date()

  await db.insert(users).values({
    id: userId,
    ...userData,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  })

  return userId
}

export async function getUserById(userId: string) {
  const result = await db.select().from(users).where(eq(users.id, userId)).limit(1)
  return result[0] || null
}

export async function getUserByExternalId(provider: 'github' | 'vercel', externalId: string) {
  const result = await db
    .select()
    .from(users)
    .where(and(eq(users.provider, provider), eq(users.externalId, externalId)))
    .limit(1)
  return result[0] || null
}

export async function getUserByGitHubConnection(githubExternalId: string) {
  const result = await db
    .select({ user: users })
    .from(accounts)
    .innerJoin(users, eq(accounts.userId, users.id))
    .where(and(eq(accounts.provider, 'github'), eq(accounts.externalUserId, githubExternalId)))
    .limit(1)
  return result[0]?.user || null
}

export async function isAdministrator(username: string): Promise<boolean> {
  const [user] = await db.select({ siteAdmin: users.siteAdmin }).from(users).where(eq(users.username, username))
  return user?.siteAdmin ?? false
}
