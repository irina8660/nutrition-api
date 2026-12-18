import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { Role } from '../generated/prisma/enums';
import { createHash, randomBytes } from 'crypto';
import { PrismaClientKnownRequestError } from '../generated/prisma/internal/prismaNamespace';
import { ACCESS_TOKEN_TTL_MS, REFRESH_TOKEN_TTL_MS } from './auth.ttl';
import { AuthBusinessError } from './auth.errors';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(email: string, password: string, name?: string) {
    const hash = await bcrypt.hash(password, 10);

    try {
      const user = await this.prisma.user.create({
        data: { email, password: hash, name },
        omit: { password: true },
      });
      return this.issueTokens(user);
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ConflictException({
            message: 'This email is already used',
            businessError: AuthBusinessError.EmailTaken,
          });
        }
      }

      throw error;
    }
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new UnauthorizedException({
        message: 'Invalid email or password',
        businessError: AuthBusinessError.InvalidCredentials,
      });
    }
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      throw new UnauthorizedException({
        message: 'Invalid email or password',
        businessError: AuthBusinessError.InvalidCredentials,
      });
    }

    return this.issueTokens(user);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      omit: { password: true },
    });

    if (!user) {
      throw new UnauthorizedException({
        message: 'User not found',
        businessError: AuthBusinessError.UserNotFound,
      });
    }
    return user;
  }

  async refresh(token: string | undefined) {
    if (!token) {
      throw new UnauthorizedException({
        message: 'Not authenticated',
        businessError: AuthBusinessError.NotAuthenticated,
      });
    }

    const tokenHash = createHash('sha256').update(token).digest('hex');
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    // A: unknown token
    if (!stored) {
      throw new UnauthorizedException({
        message: 'Invalid token',
        businessError: AuthBusinessError.InvalidToken,
      });
    }

    // B: expired
    if (stored.expiresAt < new Date()) {
      throw new UnauthorizedException({
        message: 'Invalid token',
        businessError: AuthBusinessError.InvalidToken,
      });
    }

    // C: reuse of an already-revoked refresh → kill all sessions
    if (stored.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException({
        message: 'Invalid token',
        businessError: AuthBusinessError.InvalidToken,
      });
    }

    // D: valid one-time refresh → rotate
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const user = await this.prisma.user.findUnique({
      where: { id: stored.userId },
    });
    if (!user) {
      throw new UnauthorizedException({
        message: 'User not found',
        businessError: AuthBusinessError.UserNotFound,
      });
    }

    return this.issueTokens(user);
  }

  async logout(token: string | undefined) {
    if (!token) return;

    const tokenHash = createHash('sha256').update(token).digest('hex');
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });
    if (!stored || stored.revokedAt) return;

    await this.prisma.refreshToken.update({
      where: {
        id: stored.id,
      },
      data: { revokedAt: new Date() },
    });
  }

  private async issueTokens(user: { id: string; email: string; role: Role }) {
    const SECRET = process.env.JWT_SECRET;
    if (!SECRET) {
      throw new Error('JWT secret is not set');
    }
    const accessToken = jwt.sign(
      { sub: user.id, email: user.email, role: user.role },
      SECRET,
      { expiresIn: Math.floor(ACCESS_TOKEN_TTL_MS / 1000) },
    );
    const refreshToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

    await this.prisma.refreshToken.create({
      data: {
        tokenHash,
        userId: user.id,
        expiresAt,
      },
    });
    return { accessToken, refreshToken };
  }
}
