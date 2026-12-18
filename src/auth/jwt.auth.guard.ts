import {
  CanActivate,
  ExecutionContext,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import * as jwt from 'jsonwebtoken';
import { AuthBusinessError } from './auth.errors';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const token = request.cookies?.access_token;
    if (!token) {
      throw new UnauthorizedException({
        message: 'Not authenticated',
        businessError: AuthBusinessError.NotAuthenticated,
      });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new InternalServerErrorException('JWT secret is not set');
    }

    try {
      const payload = jwt.verify(token, secret) as {
        sub: string;
        email: string;
        role: string;
      };
      (request as Request & { user: typeof payload }).user = payload;
      return true;
    } catch {
      throw new UnauthorizedException({
        message: 'Invalid token',
        businessError: AuthBusinessError.InvalidToken,
      });
    }
  }
}
