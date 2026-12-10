import { Controller, Get, Post, Query, Req, Res } from '@nestjs/common'
import type { Request, Response } from 'express'
import { AuthService } from './auth.service.js'

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get('status')
  status(@Req() request: Request) {
    return this.auth.getStatus(request)
  }

  @Get('google')
  beginGoogle(@Req() request: Request, @Res() response: Response) {
    response.redirect(this.auth.createAuthorizationUrl(request))
  }

  @Get('google/callback')
  async googleCallback(
    @Req() request: Request,
    @Res() response: Response,
    @Query('code') code?: string,
    @Query('state') state?: string,
    @Query('error') providerError?: string,
  ) {
    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:3000'
    if (providerError || !code || !state) {
      return response.redirect(`${frontendUrl}/?google=error`)
    }

    try {
      await this.auth.finishAuthorization(request, code, state)
      return response.redirect(`${frontendUrl}/?google=connected`)
    } catch {
      return response.redirect(`${frontendUrl}/?google=error`)
    }
  }

  @Post('disconnect')
  async disconnect(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auth.disconnect(request)
    response.clearCookie('daymark.sid', { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' })
    return { disconnected: true }
  }
}
