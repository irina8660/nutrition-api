import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { Role } from '../generated/prisma/enums';
import { createHash, randomBytes } from 'crypto';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(email: string, password: string, name?: string) {
    const hash = await bcrypt.hash(password, 10);

    const user = await this.prisma.user.create({
      data: { email, password: hash, name },
      omit: { password: true },
    });
    return this.issueTokens(user);
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      throw new UnauthorizedException('Enter valid email or password');
    }

    return this.issueTokens(user);
  }

  async me(token: string | undefined) {
    if (!token) {
      throw new UnauthorizedException('Not authenticated');
    }
    const SECRET = process.env.JWT_SECRET;
    if (!SECRET) {
      throw new UnauthorizedException('JWT secret is not set');
    }

    let payload: { sub: string };
    try {
      payload = jwt.verify(token, SECRET) as { sub: string };
    } catch {
      throw new UnauthorizedException('Invalid token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      omit: { password: true },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return user;
  }

  async refresh(token: string | undefined) {
    if (!token) {
      throw new UnauthorizedException('Not authenticated');
    }
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid token');
    }
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const user = await this.prisma.user.findUnique({
      where: {
        id: stored.userId,
      },
    });
    if (!user) {
      throw new UnauthorizedException('User not found');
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
      { expiresIn: '15m' },
    );
    const refreshToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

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
