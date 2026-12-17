import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import type { CookieOptions, Response } from 'express';
import type { Request } from 'express';
import { JwtAuthGuard } from './jwt.auth.guard';
import { CurrentUser } from './current-user.decorator';
import {
  loginSchema,
  registerSchema,
  type LoginDto,
  type RegisterDto,
} from './auth.schemas';

const ACCESS_TOKEN_MAX_AGE_MS = 15 * 60 * 1000;
const REFRESH_TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Cross-site FE↔API (localhost / client-dev → api-dev): None + Secure required. */
const ACCESS_TOKEN_COOKIE: CookieOptions = {
  path: '/',
  httpOnly: true,
  sameSite: 'none',
  secure: true,
  maxAge: ACCESS_TOKEN_MAX_AGE_MS,
};
const REFRESH_TOKEN_COOKIE: CookieOptions = {
  path: '/',
  httpOnly: true,
  sameSite: 'none',
  secure: true,
  maxAge: REFRESH_TOKEN_MAX_AGE_MS,
};

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body({ schema: registerSchema }) body: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, refreshToken } = await this.authService.register(
      body.email,
      body.password,
      body.name,
    );
    res.cookie('access_token', accessToken, ACCESS_TOKEN_COOKIE);
    res.cookie('refresh_token', refreshToken, REFRESH_TOKEN_COOKIE);
    return { ok: true };
  }

  @Post('login')
  async logIn(
    @Body({ schema: loginSchema }) body: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, refreshToken } = await this.authService.login(
      body.email,
      body.password,
    );
    res.cookie('access_token', accessToken, ACCESS_TOKEN_COOKIE);
    res.cookie('refresh_token', refreshToken, REFRESH_TOKEN_COOKIE);
    return { ok: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: { sub: string }) {
    return this.authService.me(user.sub);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.authService.logout(req.cookies?.refresh_token);
    res.clearCookie('access_token', ACCESS_TOKEN_COOKIE);
    res.clearCookie('refresh_token', REFRESH_TOKEN_COOKIE);
    return { ok: true };
  }

  @Post('refresh')
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, refreshToken } = await this.authService.refresh(
      req.cookies?.refresh_token,
    );
    res.cookie('access_token', accessToken, ACCESS_TOKEN_COOKIE);
    res.cookie('refresh_token', refreshToken, REFRESH_TOKEN_COOKIE);
    return { ok: true };
  }
}
