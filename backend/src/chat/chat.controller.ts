import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { AnthropicService } from './anthropic.service';
import { ArticlesService } from './articles.service';
import { SendMessageDto } from './dto/send-message.dto';
import { SessionsService } from './sessions.service';

@Controller()
export class ChatController {
  constructor(
    private readonly sessions: SessionsService,
    private readonly anthropic: AnthropicService,
    private readonly articles: ArticlesService,
  ) {}

  @Post('sessions')
  create() {
    return this.sessions.create();
  }

  @Get('sessions')
  list() {
    return this.sessions.list();
  }

  @Get('sessions/:id')
  get(@Param('id') id: string) {
    return this.sessions.get(id);
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    this.sessions.delete(id);
  }

  @Get('sources')
  sources() {
    return this.anthropic.getSources();
  }

  @Post('sources/reload')
  @HttpCode(200)
  reload() {
    this.anthropic.reloadSystemPrompt();
    this.articles.reload();
    return this.anthropic.getSources();
  }

  @Get('articles')
  listArticles() {
    return this.articles.list();
  }

  @Get('articles/:n')
  getArticle(@Param('n') n: string, @Query('source') source?: string) {
    return this.articles.get(parseInt(n, 10), source);
  }

  @Post('sessions/:id/messages')
  async sendMessage(
    @Param('id') id: string,
    @Body() dto: SendMessageDto,
    @Res() res: Response,
  ) {
    const session = this.sessions.get(id);
    this.sessions.appendMessage(id, { role: 'user', content: dto.message });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const abort = new AbortController();
    let cancelled = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        cancelled = true;
        abort.abort();
      }
    });

    // SSE keep-alive: comment-only frames a cada 15s. Mantêm a conexão viva
    // através de proxies que cortam após N segundos de silêncio.
    // Comentários (linhas começadas por ":") são ignorados pelo parser do
    // EventSource/cliente — não afectam o conteúdo da resposta.
    const keepAlive = setInterval(() => {
      if (!res.writableEnded && !cancelled) {
        res.write(`: keepalive ${Date.now()}\n\n`);
      }
    }, 15_000);

    const send = (data: unknown) =>
      res.write(`data: ${JSON.stringify(data)}\n\n`);

    let assistantText = '';
    try {
      for await (const event of this.anthropic.streamReply(
        session.messages,
        abort.signal,
      )) {
        if (event.type === 'text') {
          assistantText += event.text;
          send({ type: 'token', text: event.text });
        } else if (event.type === 'tool_start') {
          send({ type: 'tool_start', name: event.name });
        } else if (event.type === 'tool_result') {
          send({
            type: 'tool_result',
            name: event.name,
            input: event.input,
            result: event.result,
          });
        } else if (event.type === 'usage') {
          send({ type: 'usage', usage: event.usage, model: event.model });
        }
      }
      this.sessions.appendMessage(id, {
        role: 'assistant',
        content: assistantText,
      });
      send({ type: 'done' });
    } catch (err) {
      if (cancelled) {
        this.sessions.appendMessage(id, {
          role: 'assistant',
          content:
            assistantText.length > 0
              ? `${assistantText}\n\n*[interrompido]*`
              : '*[resposta cancelada]*',
        });
      } else {
        const message = err instanceof Error ? err.message : 'Unknown error';
        send({ type: 'error', message });
        this.sessions.appendMessage(id, {
          role: 'assistant',
          content: `[erro: ${message}]`,
        });
      }
    } finally {
      clearInterval(keepAlive);
      if (!res.writableEnded) {
        res.end();
      }
    }
  }
}
