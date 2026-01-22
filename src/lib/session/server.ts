import type { Session } from './types.js'
import { decryptJWE } from '../jwe/index.js'

export async function getSessionFromCookie(cookieValue?: string): Promise<Session | undefined> {
  if (cookieValue) {
    const decrypted = await decryptJWE<Session>(cookieValue)
    if (decrypted) {
      return {
        created: decrypted.created,
        authProvider: decrypted.authProvider,
        user: decrypted.user,
      }
    }
  }
}
