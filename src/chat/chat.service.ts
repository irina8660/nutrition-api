import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ChatMessageDto } from './chat.types';

const HISTORY_LIMIT = 50;
const MAX_TEXT_LENGTH = 2000;

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  async getRecentMessages(): Promise<ChatMessageDto[]> {
    const messages = await this.prisma.chatMessage.findMany({
      orderBy: { createdAt: 'desc' },
      take: HISTORY_LIMIT,
      include: {
        author: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    return messages.reverse().map((message) => this.toDto(message));
  }

  async createMessage(authorId: string, text: string): Promise<ChatMessageDto> {
    const trimmed = text.trim();
    if (!trimmed) {
      throw new Error('Message text is required');
    }
    if (trimmed.length > MAX_TEXT_LENGTH) {
      throw new Error(`Message must be at most ${MAX_TEXT_LENGTH} characters`);
    }

    const message = await this.prisma.chatMessage.create({
      data: {
        text: trimmed,
        authorId,
      },
      include: {
        author: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    return this.toDto(message);
  }

  private toDto(message: {
    id: string;
    text: string;
    createdAt: Date;
    author: { id: string; name: string | null; email: string };
  }): ChatMessageDto {
    return {
      id: message.id,
      text: message.text,
      createdAt: message.createdAt.toISOString(),
      author: message.author,
    };
  }
}
