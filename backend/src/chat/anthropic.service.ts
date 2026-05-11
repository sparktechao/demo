import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { ChatMessage } from './sessions.service';
import {
  REFUSAL_TEXT,
  SourceInfo,
  buildSystemPrompt,
  clearFileContentCache,
  listSources,
} from './system-prompt';
import { ToolResult, executeTool, tools } from './tools';
import { TopicClassifierService } from './topic-classifier.service';

export interface UsageInfo {
  inputTokens: number;
  outputTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
}

export type AnthropicEvent =
  | { type: 'text'; text: string }
  | { type: 'tool_start'; name: string }
  | {
      type: 'tool_result';
      name: string;
      input: Record<string, unknown>;
      result: ToolResult;
    }
  | { type: 'usage'; usage: UsageInfo; model: string };

const MAX_TOOL_ITERATIONS = 5;

@Injectable()
export class AnthropicService implements OnModuleInit {
  private readonly logger = new Logger(AnthropicService.name);
  private client!: Anthropic;
  private model!: string;
  private cheapModel!: string;
  private maxTokens!: number;
  private fullPromptLength = 0;

  constructor(
    private readonly config: ConfigService,
    private readonly classifier: TopicClassifierService,
  ) {}

  onModuleInit(): void {
    const apiKey = this.config.get<string>('ANTHROPIC_API_KEY');
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY is not set');
    }
    this.client = new Anthropic({ apiKey });
    this.model =
      this.config.get<string>('ANTHROPIC_MODEL') ?? 'claude-sonnet-4-6';
    this.cheapModel =
      this.config.get<string>('ANTHROPIC_CHEAP_MODEL') ??
      'claude-haiku-4-5-20251001';
    this.maxTokens = Number(
      this.config.get<string>('ANTHROPIC_MAX_TOKENS') ?? 4096,
    );
    this.reloadSystemPrompt();
  }

  reloadSystemPrompt(): void {
    clearFileContentCache();
    // Pré-aquece o cache em memória dos ficheiros (todas as leis) e
    // calcula o tamanho do prompt completo para diagnóstico.
    const fullPrompt = buildSystemPrompt();
    this.fullPromptLength = fullPrompt.length;
    this.logger.log(
      `System prompt (full) preloaded — ${this.fullPromptLength} chars`,
    );
  }

  getSources(): { sources: SourceInfo[]; promptLength: number } {
    return {
      sources: listSources(),
      promptLength: this.fullPromptLength,
    };
  }

  async *streamReply(
    messages: ChatMessage[],
    signal?: AbortSignal,
  ): AsyncGenerator<AnthropicEvent> {
    const lastUserMsg = this.getLastUserMessage(messages);

    // Caminho económico: pergunta claramente fora de âmbito, sem histórico relevante.
    // Usa Haiku com prompt mínimo. Não envia tools nem o corpo das leis.
    if (
      lastUserMsg &&
      messages.length === 1 &&
      this.classifier.isLikelyOffTopic(lastUserMsg)
    ) {
      yield* this.streamCheapRefusal(lastUserMsg, signal);
      return;
    }

    const slugs = lastUserMsg
      ? this.classifier.getRelevantSlugs(lastUserMsg)
      : ['lgt'];
    const systemPrompt = buildSystemPrompt(new Set(slugs));

    const apiMessages: Anthropic.MessageParam[] = this.buildApiMessages(messages);

    const usage: UsageInfo = {
      inputTokens: 0,
      outputTokens: 0,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
    };

    for (let iter = 0; iter < MAX_TOOL_ITERATIONS; iter++) {
      const stream = this.client.messages.stream(
        {
          model: this.model,
          max_tokens: this.maxTokens,
          system: [
            {
              type: 'text',
              text: systemPrompt,
              cache_control: { type: 'ephemeral' },
            },
          ],
          tools,
          messages: apiMessages,
        },
        { signal },
      );

      let currentToolName: string | null = null;

      for await (const event of stream) {
        if (event.type === 'message_start') {
          const u = event.message.usage;
          usage.inputTokens += u.input_tokens ?? 0;
          usage.cacheCreationTokens += u.cache_creation_input_tokens ?? 0;
          usage.cacheReadTokens += u.cache_read_input_tokens ?? 0;
        } else if (event.type === 'content_block_start') {
          if (event.content_block.type === 'tool_use') {
            currentToolName = event.content_block.name;
            yield { type: 'tool_start', name: event.content_block.name };
          }
        } else if (event.type === 'content_block_delta') {
          if (event.delta.type === 'text_delta') {
            yield { type: 'text', text: event.delta.text };
          }
        } else if (event.type === 'content_block_stop') {
          currentToolName = null;
        } else if (event.type === 'message_delta') {
          usage.outputTokens += event.usage.output_tokens ?? 0;
        }
      }

      const finalMessage = await stream.finalMessage();
      apiMessages.push({
        role: 'assistant',
        content: finalMessage.content,
      });

      const toolUses = finalMessage.content.filter(
        (c): c is Anthropic.ToolUseBlock => c.type === 'tool_use',
      );

      if (toolUses.length === 0) {
        break;
      }

      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const tu of toolUses) {
        const input = tu.input as Record<string, unknown>;
        try {
          const result = executeTool(tu.name, input);
          yield {
            type: 'tool_result',
            name: tu.name,
            input,
            result,
          };
          toolResults.push({
            type: 'tool_result',
            tool_use_id: tu.id,
            content: JSON.stringify(result),
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Erro desconhecido';
          this.logger.error(`Tool ${tu.name} failed: ${msg}`);
          toolResults.push({
            type: 'tool_result',
            tool_use_id: tu.id,
            content: msg,
            is_error: true,
          });
        }
      }

      apiMessages.push({ role: 'user', content: toolResults });
    }

    yield { type: 'usage', usage, model: this.model };
  }

  private getLastUserMessage(messages: ChatMessage[]): string | null {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'user') return messages[i].content;
    }
    return null;
  }

  private async *streamCheapRefusal(
    userMessage: string,
    signal?: AbortSignal,
  ): AsyncGenerator<AnthropicEvent> {
    const systemPrompt = `És o Mestre Ndaka, especialista em legislação laboral, segurança social e IRT em Angola. A pergunta seguinte está fora do teu âmbito. Responde EXATAMENTE com este texto, sem aspas e nada mais:

${REFUSAL_TEXT}`;

    const stream = this.client.messages.stream(
      {
        model: this.cheapModel,
        max_tokens: 200,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }],
      },
      { signal },
    );

    const usage: UsageInfo = {
      inputTokens: 0,
      outputTokens: 0,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
    };

    for await (const event of stream) {
      if (event.type === 'message_start') {
        const u = event.message.usage;
        usage.inputTokens = u.input_tokens ?? 0;
        usage.cacheCreationTokens = u.cache_creation_input_tokens ?? 0;
        usage.cacheReadTokens = u.cache_read_input_tokens ?? 0;
      } else if (event.type === 'message_delta') {
        usage.outputTokens = event.usage.output_tokens ?? 0;
      } else if (
        event.type === 'content_block_delta' &&
        event.delta.type === 'text_delta'
      ) {
        yield { type: 'text', text: event.delta.text };
      }
    }

    yield { type: 'usage', usage, model: this.cheapModel };
  }

  private buildApiMessages(
    messages: ChatMessage[],
  ): Anthropic.MessageParam[] {
    const lastIdx = messages.length - 1;
    return messages.map((m, i) => {
      // Cache breakpoint na penúltima mensagem (resposta do agente do turno anterior).
      // Garante que system + tools + histórico até à resposta anterior são reutilizados
      // do cache no próximo turno.
      if (
        i === lastIdx - 1 &&
        messages.length >= 2 &&
        m.role === 'assistant'
      ) {
        return {
          role: m.role,
          content: [
            {
              type: 'text' as const,
              text: m.content,
              cache_control: { type: 'ephemeral' as const },
            },
          ],
        };
      }
      return { role: m.role, content: m.content };
    });
  }
}
