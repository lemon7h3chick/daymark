import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { google } from 'googleapis'
import type { Credentials } from 'google-auth-library'
import type { Request } from 'express'
import type { GoogleTokens, GoogleUser } from './session.js'

@Injectable()
export class AuthService {
  private client() {
    const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = process.env
    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) {
      throw new ServiceUnavailableException('Google OAuth is not configured. Add the OAuth values to backend/.env.')
    }
    return new google.auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI)
  }

  createAuthorizationUrl(request: Request) {
    const state = randomBytes(32).toString('hex')
    request.session.oauthState = state
    return this.client().generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      state,
      scope: [
        'openid',
        'email',
        'profile',
        'https://www.googleapis.com/auth/calendar.events',
      ],
    })
  }

  async finishAuthorization(request: Request, code: string, returnedState: string) {
    const expected = request.session.oauthState
    delete request.session.oauthState
    if (!expected || !returnedState || !this.sameState(expected, returnedState)) {
      throw new UnauthorizedException('The Google authorization state did not match. Start the connection again.')
    }

    const client = this.client()
    const { tokens } = await client.getToken(code)
    const savedTokens: GoogleTokens = {
      ...request.session.googleTokens,
      ...tokens,
      refresh_token: tokens.refresh_token ?? request.session.googleTokens?.refresh_token,
    }
    client.setCredentials(savedTokens as Credentials)

    const profile = await google.oauth2({ version: 'v2', auth: client }).userinfo.get()
    const email = profile.data.email
    if (!email) throw new UnauthorizedException('Google did not return an email address for this account.')

    await new Promise<void>((resolve, reject) => {
      request.session.regenerate((error) => (error ? reject(error) : resolve()))
    })
    request.session.googleTokens = savedTokens
    request.session.googleUser = {
      email,
      name: profile.data.name || email,
      picture: profile.data.picture ?? undefined,
    }
  }

  getStatus(request: Request) {
    return {
      googleConfigured: Boolean(
        process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI,
      ),
      connected: Boolean(request.session.googleTokens?.access_token || request.session.googleTokens?.refresh_token),
      user: request.session.googleUser ?? null,
    }
  }

  getCalendarClient(request: Request) {
    const tokens = request.session.googleTokens
    if (!tokens) throw new UnauthorizedException('Connect Google Calendar before managing tasks.')

    const client = this.client()
    client.setCredentials(tokens as Credentials)
    client.on('tokens', (updated) => {
      request.session.googleTokens = {
        ...request.session.googleTokens,
        ...updated,
        refresh_token: updated.refresh_token ?? request.session.googleTokens?.refresh_token,
      }
    })
    return client
  }

  async disconnect(request: Request) {
    await new Promise<void>((resolve, reject) => {
      request.session.destroy((error) => (error ? reject(error) : resolve()))
    })
    return { disconnected: true }
  }

  private sameState(expected: string, actual: string) {
    const expectedBytes = Buffer.from(expected)
    const actualBytes = Buffer.from(actual)
    return expectedBytes.length === actualBytes.length && timingSafeEqual(expectedBytes, actualBytes)
  }
}
