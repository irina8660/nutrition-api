import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';
import { WsJwtGuard } from './ws-jwt.guard';

@Module({
  providers: [ChatGateway, ChatService, PrismaService, WsJwtGuard],
})
export class ChatModule {}
