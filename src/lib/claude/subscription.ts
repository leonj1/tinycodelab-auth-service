import { db } from '../db/client.js'
import { claudeSubscriptions, type ClaudeSubscription, type InsertClaudeSubscription } from '../db/schema.js'
import { eq } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { encrypt, decrypt } from '../crypto.js'

export type SubscriptionRecord = Omit<ClaudeSubscription, 'accessToken' | 'refreshToken'> & {
  accessToken: string
  refreshToken?: string | null
}

interface SaveSubscriptionInput {
  userId: string
  accessToken: string
  refreshToken?: string | null
  expiresAt?: Date | null
  planType?: string | null
  authType?: 'subscription' | 'api_key'
  scopes?: string[] | null
  email?: string | null
  organizationId?: string | null
  organizationName?: string | null
}

export async function saveClaudeSubscription(data: SaveSubscriptionInput): Promise<SubscriptionRecord> {
  const now = new Date()
  const encryptedAccess = encrypt(data.accessToken)
  const encryptedRefresh = data.refreshToken ? encrypt(data.refreshToken) : undefined

  const existing = await db
    .select()
    .from(claudeSubscriptions)
    .where(eq(claudeSubscriptions.userId, data.userId))
    .limit(1)

  const createdAt = existing[0]?.createdAt ?? now
  const updatedAt = now

  const id = existing[0]?.id ?? nanoid()

  const payload: InsertClaudeSubscription & { id: string; createdAt: Date; updatedAt: Date } = {
    id,
    userId: data.userId,
    accessToken: encryptedAccess,
    refreshToken: encryptedRefresh,
    expiresAt: data.expiresAt ?? undefined,
    planType: data.planType ?? undefined,
    authType: data.authType ?? 'subscription',
    scopes: data.scopes ?? undefined,
    email: data.email ?? undefined,
    organizationId: data.organizationId ?? undefined,
    organizationName: data.organizationName ?? undefined,
    tokenType: 'oauth',
    createdAt,
    updatedAt,
  }

  if (existing.length > 0) {
    await db.update(claudeSubscriptions).set(payload).where(eq(claudeSubscriptions.id, existing[0].id))
  } else {
    await db.insert(claudeSubscriptions).values(payload)
  }

  return {
    ...payload,
    expiresAt: payload.expiresAt ?? null,
    planType: payload.planType ?? null,
    authType: payload.authType ?? 'subscription',
    scopes: payload.scopes ?? null,
    email: payload.email ?? null,
    organizationId: payload.organizationId ?? null,
    organizationName: payload.organizationName ?? null,
    tokenType: 'oauth',
    accessToken: data.accessToken,
    refreshToken: data.refreshToken ?? null,
  }
}

export async function getClaudeSubscriptionForUser(userId: string): Promise<SubscriptionRecord | null> {
  const result = await db.select().from(claudeSubscriptions).where(eq(claudeSubscriptions.userId, userId)).limit(1)

  if (!result[0]) return null

  return {
    ...result[0],
    tokenType: 'oauth',
    accessToken: decrypt(result[0].accessToken),
    refreshToken: result[0].refreshToken ? decrypt(result[0].refreshToken) : null,
    authType: result[0].authType ?? 'subscription',
    scopes: result[0].scopes ?? null,
    email: result[0].email ?? null,
    organizationId: result[0].organizationId ?? null,
    organizationName: result[0].organizationName ?? null,
  }
}

export async function deleteClaudeSubscriptionForUser(userId: string): Promise<boolean> {
  const existing = await db
    .select({ id: claudeSubscriptions.id })
    .from(claudeSubscriptions)
    .where(eq(claudeSubscriptions.userId, userId))
    .limit(1)

  if (!existing[0]) return false

  await db.delete(claudeSubscriptions).where(eq(claudeSubscriptions.id, existing[0].id))
  return true
}
