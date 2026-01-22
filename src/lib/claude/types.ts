export type ClaudeAuthType = 'subscription' | 'api_key'

export interface ClaudeOAuthCredentials {
  accessToken: string
  refreshToken: string | null
  expiresAt: Date | null
  scopes: string[]
  subscriptionType: string | null
}

export interface ClaudeOAuthProfile {
  email: string | null
  organizationId: string | null
  organizationName: string | null
  subscriptionType: string | null
}
