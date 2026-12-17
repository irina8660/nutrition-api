import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import * as jwt from 'jsonwebtoken';
import type { Socket } from 'socket.io';
import type { ChatUserPayload } from './chat.types';

function parseCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [rawKey, ...rawValue] = part.trim().split('=');
    if (rawKey === name) {
      return decodeURIComponent(rawValue.join('='));
    }
  }
  return undefined;
}

@Injectable()
export class WsJwtGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const client = context.switchToWs().getClient<Socket>();
    const user = authenticateSocket(client);
    client.data.user = user;
    return true;
  }
}

export function authenticateSocket(client: Socket): ChatUserPayload {
  const token = parseCookie(client.handshake.headers.cookie, 'access_token');
  if (!token) {
    throw new WsException('Not authenticated');
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new WsException('JWT secret is not set');
  }

  try {
    return jwt.verify(token, secret) as ChatUserPayload;
  } catch {
    throw new WsException('Invalid token');
  }
}
