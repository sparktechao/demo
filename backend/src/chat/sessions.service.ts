import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface Session {
  id: string;
  createdAt: Date;
  messages: ChatMessage[];
}

// Limite por caracteres totais (~3 chars/token).
// 30000 chars ≈ 10000 tokens — folga para system prompt + nova pergunta + resposta.
const MAX_HISTORY_CHARS = 30000;
// Mínimo de mensagens preservadas mesmo que estejam acima do limite,
// para o agente ter sempre algum contexto recente.
const MIN_KEEP_MESSAGES = 4;
// Hard cap para evitar crescimento patológico em sessões antigas.
const ABSOLUTE_MAX_MESSAGES = 60;

@Injectable()
export class SessionsService {
  private readonly sessions = new Map<string, Session>();

  create(): Session {
    const session: Session = {
      id: randomUUID(),
      createdAt: new Date(),
      messages: [],
    };
    this.sessions.set(session.id, session);
    return session;
  }

  get(id: string): Session {
    const session = this.sessions.get(id);
    if (!session) {
      throw new NotFoundException(`Session ${id} not found`);
    }
    return session;
  }

  list(): Session[] {
    return Array.from(this.sessions.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );
  }

  appendMessage(id: string, message: ChatMessage): void {
    const session = this.get(id);
    session.messages.push(message);
    this.truncateHistory(session);
  }

  delete(id: string): void {
    if (!this.sessions.delete(id)) {
      throw new NotFoundException(`Session ${id} not found`);
    }
  }

  private truncateHistory(session: Session): void {
    const messages = session.messages;
    let totalChars = messages.reduce((s, m) => s + m.content.length, 0);

    // Hard cap absoluto.
    if (messages.length > ABSOLUTE_MAX_MESSAGES) {
      const excess = messages.length - ABSOLUTE_MAX_MESSAGES;
      const removed = messages.splice(0, excess);
      totalChars -= removed.reduce((s, m) => s + m.content.length, 0);
    }

    // Drop por chars enquanto estiver acima do limite,
    // preservando pelo menos MIN_KEEP_MESSAGES.
    let dropCount = 0;
    while (
      dropCount < messages.length - MIN_KEEP_MESSAGES &&
      totalChars > MAX_HISTORY_CHARS
    ) {
      totalChars -= messages[dropCount].content.length;
      dropCount++;
    }

    // Avançar até a próxima mensagem ser 'user' (preserva alternância exigida pela API).
    while (
      dropCount < messages.length &&
      messages[dropCount].role !== 'user'
    ) {
      dropCount++;
    }

    if (dropCount > 0) {
      messages.splice(0, dropCount);
    }
  }
}
