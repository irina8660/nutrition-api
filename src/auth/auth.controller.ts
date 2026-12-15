import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import type { CookieOptions, Response } from 'express';
import type { Request } from 'express';

/** Cross-site FE↔API (localhost / client-dev → api-dev): None + Secure required. */
const ACCESS_TOKEN_COOKIE: CookieOptions = {
  httpOnly: true,
  sameSite: 'none',
  secure: true,
};

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body()
    body: {
      name?: string;
      email: string;
      password: string;
    },
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token } = await this.authService.register(
      body.email,
      body.password,
      body.name,
    );
    res.cookie('access_token', token, ACCESS_TOKEN_COOKIE);
    return { ok: true };
  }

  @Post('login')
  async logIn(
    @Body()
    body: {
      email: string;
      password: string;
    },
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token } = await this.authService.login(body.email, body.password);
    res.cookie('access_token', token, ACCESS_TOKEN_COOKIE);
    return { ok: true };
  }

  @Get('me')
  me(@Req() req: Request) {
    return this.authService.me(req.cookies?.access_token);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('access_token', ACCESS_TOKEN_COOKIE);
    return { ok: true };
  }
}
