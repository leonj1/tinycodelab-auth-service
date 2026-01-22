export const CLAUDE_AUTH_ERROR_CODES = {
  MISSING: 'CLAUDE_SUBSCRIPTION_MISSING',
  EXPIRED: 'CLAUDE_SUBSCRIPTION_EXPIRED',
  REVOKED: 'CLAUDE_SUBSCRIPTION_REVOKED',
  REFRESH_FAILED: 'CLAUDE_SUBSCRIPTION_REFRESH_FAILED',
} as const

export type ClaudeAuthErrorCode = (typeof CLAUDE_AUTH_ERROR_CODES)[keyof typeof CLAUDE_AUTH_ERROR_CODES]

export function parseClaudeAuthError(message?: string | null): {
  title: string
  description: string
} | null {
  if (!message) return null

  if (message.includes(CLAUDE_AUTH_ERROR_CODES.MISSING)) {
    return {
      title: 'Claude subscription not connected',
      description: 'Connect your Claude subscription or disable subscription mode for this task.',
    }
  }

  if (message.includes(CLAUDE_AUTH_ERROR_CODES.EXPIRED)) {
    return {
      title: 'Claude subscription expired',
      description: 'Reconnect your Claude subscription to continue.',
    }
  }

  if (message.includes(CLAUDE_AUTH_ERROR_CODES.REVOKED)) {
    return {
      title: 'Claude subscription revoked',
      description: 'Reconnect your Claude subscription to continue.',
    }
  }

  if (message.includes(CLAUDE_AUTH_ERROR_CODES.REFRESH_FAILED)) {
    return {
      title: 'Claude subscription needs attention',
      description: 'Reconnect your Claude subscription to continue.',
    }
  }

  const normalized = message.toLowerCase()
  if (normalized.includes('invalid_grant')) {
    return {
      title: 'Claude subscription revoked',
      description: 'Reconnect your Claude subscription to continue.',
    }
  }

  if (normalized.includes('token expired') || normalized.includes('expired token')) {
    return {
      title: 'Claude subscription expired',
      description: 'Reconnect your Claude subscription to continue.',
    }
  }

  if (normalized.includes('token revoked')) {
    return {
      title: 'Claude subscription revoked',
      description: 'Reconnect your Claude subscription to continue.',
    }
  }

  return null
}
