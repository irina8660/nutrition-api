import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { UseGuards } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';
import { authenticateSocket, WsJwtGuard } from './ws-jwt.guard';
import type { ChatUserPayload } from './chat.types';

const ROOM = 'general';

@WebSocketGateway({
  namespace: '/chat',
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean) ?? ['http://localhost:3000'],
    credentials: true,
  },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private online = 0;

  constructor(private readonly chatService: ChatService) {}

  async handleConnection(client: Socket) {
    try {
      const user = authenticateSocket(client);
      client.data.user = user;
      await client.join(ROOM);
      this.online += 1;

      const history = await this.chatService.getRecentMessages();
      client.emit('history', history);
      this.server.to(ROOM).emit('presence', { online: this.online });
    } catch {
      client.emit('error', { message: 'Not authenticated' });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    if (!client.data.user) return;
    this.online = Math.max(0, this.online - 1);
    this.server.to(ROOM).emit('presence', { online: this.online });
  }

  @UseGuards(WsJwtGuard)
  @SubscribeMessage('send_message')
  async onSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { text?: string },
  ) {
    const user = client.data.user as ChatUserPayload | undefined;
    if (!user?.sub) {
      throw new WsException('Not authenticated');
    }

    const text = typeof body?.text === 'string' ? body.text : '';
    try {
      const message = await this.chatService.createMessage(user.sub, text);
      this.server.to(ROOM).emit('message', message);
      return { ok: true, message };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to send message';
      throw new WsException(message);
    }
  }
}
