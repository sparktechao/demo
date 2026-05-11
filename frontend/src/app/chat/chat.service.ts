import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface Session {
  id: string;
  createdAt: string;
  messages: ChatMessage[];
}

export interface UsageInfo {
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
}

export interface SourcesResponse {
  sources: { name: string; size: number }[];
  promptLength: number;
}

export interface Article {
  number: number;
  title: string;
  text: string;
  source: string;
  sourceSlug?: string;
}

export interface ToolResult {
  resultado: string;
  detalhes: Record<string, number | string>;
  fundamento: string;
}

export type StreamEvent =
  | { type: 'token'; text: string }
  | { type: 'tool_start'; name: string }
  | {
      type: 'tool_result';
      name: string;
      input: Record<string, unknown>;
      result: ToolResult;
    }
  | { type: 'usage'; usage: UsageInfo; model: string }
  | { type: 'done' }
  | { type: 'error'; message: string };

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  createSession(): Promise<Session> {
    return firstValueFrom(this.http.post<Session>(`${this.base}/sessions`, {}));
  }

  listSessions(): Promise<Session[]> {
    return firstValueFrom(this.http.get<Session[]>(`${this.base}/sessions`));
  }

  getSession(id: string): Promise<Session> {
    return firstValueFrom(this.http.get<Session>(`${this.base}/sessions/${id}`));
  }

  deleteSession(id: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`${this.base}/sessions/${id}`),
    );
  }

  getSources(): Promise<SourcesResponse> {
    return firstValueFrom(
      this.http.get<SourcesResponse>(`${this.base}/sources`),
    );
  }

  reloadSources(): Promise<SourcesResponse> {
    return firstValueFrom(
      this.http.post<SourcesResponse>(`${this.base}/sources/reload`, {}),
    );
  }

  getArticle(n: number, source?: string): Promise<Article[]> {
    const url = source
      ? `${this.base}/articles/${n}?source=${encodeURIComponent(source)}`
      : `${this.base}/articles/${n}`;
    return firstValueFrom(this.http.get<Article[]>(url));
  }

  async *sendMessage(
    sessionId: string,
    message: string,
    signal?: AbortSignal,
  ): AsyncGenerator<StreamEvent> {
    const response = await fetch(
      `${this.base}/sessions/${sessionId}/messages`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
        signal,
      },
    );

    if (!response.ok || !response.body) {
      throw new Error(`Request failed: ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let sepIndex: number;
        while ((sepIndex = buffer.indexOf('\n\n')) !== -1) {
          const rawEvent = buffer.slice(0, sepIndex);
          buffer = buffer.slice(sepIndex + 2);

          for (const line of rawEvent.split('\n')) {
            if (!line.startsWith('data:')) continue;
            const payload = line.slice(5).trim();
            if (!payload) continue;
            try {
              yield JSON.parse(payload) as StreamEvent;
            } catch {
              // ignore malformed line
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}
