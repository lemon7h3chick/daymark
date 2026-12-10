import type { Request } from 'express'

export type GoogleTokens = {
  access_token?: string | null
  refresh_token?: string | null
  scope?: string
  token_type?: string | null
  expiry_date?: number | null
  id_token?: string | null
}

export type GoogleUser = { email: string; name: string; picture?: string }

declare module 'express-session' {
  interface SessionData {
    oauthState?: string
    googleTokens?: GoogleTokens
    googleUser?: GoogleUser
  }
}

export type SessionRequest = Request & { session: Request['session'] }
