import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(email: string, password: string, name?: string) {
    const hash = await bcrypt.hash(password, 10);
    const SECRET = process.env.JWT_SECRET;
    if (!SECRET) {
      throw new Error('JWT secret is not set');
    }
    const user = await this.prisma.user.create({
      data: { email, password: hash, name },
      omit: { password: true },
    });
    const token = jwt.sign(
      {
        sub: user.id,
        email,
        role: user.role,
      },
      SECRET,
      { expiresIn: '1h' },
    );
    return { token };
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
    const SECRET = process.env.JWT_SECRET;
    if (!SECRET) {
      throw new Error('JWT secret is not set');
    }
    const token = jwt.sign({ sub: user.id, email, role: user.role }, SECRET, {
      expiresIn: '1h',
    });
    return { token };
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
}
