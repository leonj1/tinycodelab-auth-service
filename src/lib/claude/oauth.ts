import { CLAUDE_AUTH_ERROR_CODES, ClaudeAuthErrorCode } from './errors.js'
import { ClaudeAuthType, ClaudeOAuthProfile } from './types.js'

export const CLAUDE_OAUTH_AUTHORIZE_URL = 'https://platform.claude.com/oauth/authorize'
export const CLAUDE_OAUTH_TOKEN_URL = 'https://platform.claude.com/v1/oauth/token'
export const CLAUDE_OAUTH_PROFILE_URL = 'https://platform.claude.com/v1/oauth/profile'
export const CLAUDE_OAUTH_REDIRECT_URI = 'https://platform.claude.com/oauth/code/callback'

const DEFAULT_SUBSCRIPTION_SCOPES = ['org:create_api_key', 'user:inference', 'user:profile']
const DEFAULT_API_KEY_SCOPES = ['claude:code']

export interface ClaudeOAuthConfig {
  clientId: string
  redirectUri: string
  scopes: string[]
  authType: ClaudeAuthType
}

export interface ClaudeOAuthTokenResult {
  accessToken: string
  refreshToken: string | null
  expiresAt: Date | null
  scopes: string[]
}

export class ClaudeOAuthError extends Error {
  code: ClaudeAuthErrorCode

  constructor(code: ClaudeAuthErrorCode) {
    super(code)
    this.code = code
  }
}

export function normalizeClaudeAuthType(value?: string | null): ClaudeAuthType {
  if (value === 'api-key' || value === 'api_key') return 'api_key'
  return 'subscription'
}

export function getClaudeOAuthConfig(authType?: ClaudeAuthType): ClaudeOAuthConfig | null {
  const clientId = process.env.CLAUDE_CODE_OAUTH_CLIENT_ID
  if (!clientId) return null

  const resolvedAuthType = authType ?? 'subscription'
  const scopesEnv =
    resolvedAuthType === 'api_key' ? process.env.CLAUDE_CODE_OAUTH_API_KEY_SCOPES : process.env.CLAUDE_CODE_OAUTH_SCOPES
  const fallbackScopes =
    resolvedAuthType === 'api_key' ? DEFAULT_API_KEY_SCOPES.join(',') : DEFAULT_SUBSCRIPTION_SCOPES.join(',')
  const scopes = (scopesEnv || fallbackScopes)
    .split(',')
    .map((scope) => scope.trim())
    .filter(Boolean)

  return {
    clientId,
    redirectUri: CLAUDE_OAUTH_REDIRECT_URI,
    scopes,
    authType: resolvedAuthType,
  }
}

function getExpiresAt(expiresIn?: number | null): Date | null {
  if (!expiresIn) return null
  return new Date(Date.now() + expiresIn * 1000)
}

function parseScopes(scopeValue?: string | null, fallback: string[] = []): string[] {
  if (!scopeValue) return fallback
  const scopes = scopeValue
    .split(/[ ,]+/)
    .map((scope) => scope.trim())
    .filter(Boolean)
  return scopes.length > 0 ? scopes : fallback
}

async function parseOAuthError(response: Response): Promise<ClaudeOAuthError> {
  console.log('[Claude OAuth API] parseOAuthError called')

  let payload: { error?: string; error_description?: string } | null = null
  try {
    payload = (await response.json()) as { error?: string; error_description?: string }
    if (payload?.error === 'invalid_grant') {
      console.log('[Claude OAuth API] OAuth error invalid_grant detected')
      return new ClaudeOAuthError(CLAUDE_AUTH_ERROR_CODES.REVOKED)
    }
  } catch (parseError) {
    console.log('[Claude OAuth API] Failed to parse error response as JSON')
  }

  if (response.status === 401 || response.status === 403) {
    console.log('[Claude OAuth API] OAuth error auth status detected')
    return new ClaudeOAuthError(CLAUDE_AUTH_ERROR_CODES.REVOKED)
  }

  console.log('[Claude OAuth API] OAuth error mapped to refresh failed')
  return new ClaudeOAuthError(CLAUDE_AUTH_ERROR_CODES.REFRESH_FAILED)
}

export async function exchangeClaudeOAuthCode(input: {
  code: string
  codeVerifier: string
  redirectUri: string
  clientId: string
  scopes: string[]
  state: string
}): Promise<ClaudeOAuthTokenResult> {
  const body = {
    grant_type: 'authorization_code',
    code: input.code,
    redirect_uri: input.redirectUri,
    client_id: input.clientId,
    code_verifier: input.codeVerifier,
    state: input.state,
  }

  const response = await fetch(CLAUDE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    throw await parseOAuthError(response)
  }

  const payload = (await response.json()) as {
    access_token: string
    refresh_token?: string
    expires_in?: number
    scope?: string
  }

  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token ?? null,
    expiresAt: getExpiresAt(payload.expires_in ?? null),
    scopes: parseScopes(payload.scope, input.scopes),
  }
}

export async function refreshClaudeOAuthToken(input: {
  refreshToken: string
  clientId: string
  scopes: string[]
}): Promise<ClaudeOAuthTokenResult> {
  console.log('[Claude OAuth API] Token refresh started')

  const body = {
    grant_type: 'refresh_token',
    refresh_token: input.refreshToken,
    client_id: input.clientId,
  }

  console.log('[Claude OAuth API] Token refresh request sent')

  const response = await fetch(CLAUDE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  console.log('[Claude OAuth API] Token refresh response received')

  if (!response.ok) {
    console.log('[Claude OAuth API] Token refresh response not ok')
    throw await parseOAuthError(response)
  }

  const payload = (await response.json()) as {
    access_token: string
    refresh_token?: string
    expires_in?: number
    scope?: string
  }

  console.log('[Claude OAuth API] Token refresh response parsed')

  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token ?? input.refreshToken,
    expiresAt: getExpiresAt(payload.expires_in ?? null),
    scopes: parseScopes(payload.scope, input.scopes),
  }
}

export async function fetchClaudeOAuthProfile(accessToken: string): Promise<ClaudeOAuthProfile> {
  console.log('[Claude OAuth API] Profile fetch started')

  console.log('[Claude OAuth API] Profile request sent')

  const response = await fetch(CLAUDE_OAUTH_PROFILE_URL, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })

  console.log('[Claude OAuth API] Profile response received')

  if (!response.ok) {
    console.log('[Claude OAuth API] Profile response not ok')
    throw await parseOAuthError(response)
  }

  const payload = (await response.json()) as {
    email?: string
    organization_id?: string
    organization_name?: string
    plan_type?: string
    subscription_type?: string
    organization?: { id?: string; name?: string }
  }

  console.log('[Claude OAuth API] Profile response parsed')

  return {
    email: payload.email ?? null,
    organizationId: payload.organization_id ?? payload.organization?.id ?? null,
    organizationName: payload.organization_name ?? payload.organization?.name ?? null,
    subscriptionType: payload.subscription_type ?? payload.plan_type ?? null,
  }
}
