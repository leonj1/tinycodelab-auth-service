import { CLAUDE_AUTH_ERROR_CODES } from './errors.js'
import { ClaudeOAuthCredentials } from './types.js'
import { ClaudeOAuthError, fetchClaudeOAuthProfile, refreshClaudeOAuthToken } from './oauth.js'
import { getClaudeSubscriptionForUser, saveClaudeSubscription } from './subscription.js'

const REFRESH_WINDOW_MS = 5 * 60 * 1000

function shouldRefresh(expiresAt: Date | null): boolean {
  if (!expiresAt) return false
  const needsRefresh = Date.now() >= expiresAt.getTime() - REFRESH_WINDOW_MS
  if (needsRefresh) {
    console.log('[Claude OAuth] Refresh window reached')
  } else {
    console.log('[Claude OAuth] Refresh window not reached')
  }
  return needsRefresh
}

export async function buildClaudeCredentialsFilePayload(credentials: ClaudeOAuthCredentials) {
  return {
    claudeAiOauth: {
      accessToken: credentials.accessToken,
      refreshToken: credentials.refreshToken ?? '',
      expiresAt: credentials.expiresAt ? credentials.expiresAt.getTime() : null,
      scopes: credentials.scopes,
      subscriptionType: credentials.subscriptionType ?? null,
    },
  }
}

export async function getClaudeOAuthCredentialsForUser(userId: string): Promise<ClaudeOAuthCredentials> {
  console.log('[Claude OAuth] Credentials request started')

  const subscription = await getClaudeSubscriptionForUser(userId)

  if (!subscription || subscription.authType !== 'subscription') {
    if (!subscription) {
      console.log('[Claude OAuth] Subscription missing')
    } else {
      console.log('[Claude OAuth] Subscription auth type mismatch')
    }
    throw new Error(CLAUDE_AUTH_ERROR_CODES.MISSING)
  }

  console.log('[Claude OAuth] Subscription loaded')

  let accessToken = subscription.accessToken
  let refreshToken = subscription.refreshToken ?? null
  let expiresAt = subscription.expiresAt ?? null
  let subscriptionType = subscription.planType ?? null
  let scopes = subscription.scopes ?? []

  const needsRefresh = shouldRefresh(expiresAt)
  const needsProfile =
    !subscription.planType || !subscription.email || !subscription.organizationId || !subscription.organizationName

  if (needsRefresh) {
    console.log('[Claude OAuth] Token refresh required')
  } else {
    console.log('[Claude OAuth] Token refresh not required')
  }
  if (needsProfile) {
    console.log('[Claude OAuth] Profile fetch required')
  } else {
    console.log('[Claude OAuth] Profile fetch not required')
  }

  if (needsRefresh) {
    if (!refreshToken) {
      console.log('[Claude OAuth] Refresh token missing')
      throw new Error(CLAUDE_AUTH_ERROR_CODES.EXPIRED)
    }

    const clientId = process.env.CLAUDE_CODE_OAUTH_CLIENT_ID
    if (!clientId) {
      console.log('[Claude OAuth] OAuth client id missing')
      throw new Error(CLAUDE_AUTH_ERROR_CODES.REFRESH_FAILED)
    }

    console.log('[Claude OAuth] Token refresh attempt starting')

    try {
      const refreshed = await refreshClaudeOAuthToken({ refreshToken, clientId, scopes })
      console.log('[Claude OAuth] Token refresh succeeded')
      accessToken = refreshed.accessToken
      refreshToken = refreshed.refreshToken
      expiresAt = refreshed.expiresAt
      scopes = refreshed.scopes
    } catch (error) {
      if (error instanceof ClaudeOAuthError) {
        console.log('[Claude OAuth] Token refresh failed with OAuth error')
      } else {
        console.log('[Claude OAuth] Token refresh failed with unexpected error')
      }
      if (error instanceof ClaudeOAuthError) {
        throw new Error(error.code)
      }
      throw new Error(CLAUDE_AUTH_ERROR_CODES.REFRESH_FAILED)
    }

    console.log('[Claude OAuth] Profile fetch after refresh starting')
    try {
      const profile = await fetchClaudeOAuthProfile(accessToken)
      console.log('[Claude OAuth] Profile fetch after refresh succeeded')
      subscriptionType = profile.subscriptionType ?? subscriptionType

      await saveClaudeSubscription({
        userId,
        accessToken,
        refreshToken,
        expiresAt,
        planType: subscriptionType,
        authType: subscription.authType,
        scopes,
        email: profile.email,
        organizationId: profile.organizationId,
        organizationName: profile.organizationName,
      })
      console.log('[Claude OAuth] Subscription saved after refresh')
    } catch (error) {
      if (error instanceof ClaudeOAuthError) {
        console.log('[Claude OAuth] Profile fetch after refresh failed with OAuth error')
      } else {
        console.log('[Claude OAuth] Profile fetch after refresh failed with unexpected error')
      }
      if (error instanceof ClaudeOAuthError) {
        throw new Error(error.code)
      }
      await saveClaudeSubscription({
        userId,
        accessToken,
        refreshToken,
        expiresAt,
        planType: subscriptionType,
        authType: subscription.authType,
        scopes,
        email: subscription.email ?? null,
        organizationId: subscription.organizationId ?? null,
        organizationName: subscription.organizationName ?? null,
      })
      console.log('[Claude OAuth] Subscription saved with existing profile data')
    }
  } else if (needsProfile) {
    console.log('[Claude OAuth] Profile fetch starting (no refresh)')
    try {
      const profile = await fetchClaudeOAuthProfile(accessToken)
      console.log('[Claude OAuth] Profile fetch succeeded')
      subscriptionType = profile.subscriptionType ?? subscriptionType

      await saveClaudeSubscription({
        userId,
        accessToken,
        refreshToken,
        expiresAt,
        planType: subscriptionType,
        authType: subscription.authType,
        scopes,
        email: profile.email,
        organizationId: profile.organizationId,
        organizationName: profile.organizationName,
      })
      console.log('[Claude OAuth] Subscription saved with profile')
    } catch (error) {
      if (error instanceof ClaudeOAuthError) {
        console.log('[Claude OAuth] Profile fetch failed with OAuth error')
      } else {
        console.log('[Claude OAuth] Profile fetch failed with unexpected error')
      }
      if (error instanceof ClaudeOAuthError) {
        throw new Error(error.code)
      }
    }
  } else {
    console.log('[Claude OAuth] Using cached credentials')
  }

  console.log('[Claude OAuth] Credentials ready')
  return {
    accessToken,
    refreshToken,
    expiresAt,
    scopes,
    subscriptionType,
  }
}
