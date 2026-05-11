"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var AnthropicService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnthropicService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const sdk_1 = require("@anthropic-ai/sdk");
const system_prompt_1 = require("./system-prompt");
const tools_1 = require("./tools");
const topic_classifier_service_1 = require("./topic-classifier.service");
const MAX_TOOL_ITERATIONS = 5;
let AnthropicService = AnthropicService_1 = class AnthropicService {
    config;
    classifier;
    logger = new common_1.Logger(AnthropicService_1.name);
    client;
    model;
    cheapModel;
    maxTokens;
    fullPromptLength = 0;
    constructor(config, classifier) {
        this.config = config;
        this.classifier = classifier;
    }
    onModuleInit() {
        const apiKey = this.config.get('ANTHROPIC_API_KEY');
        if (!apiKey) {
            throw new Error('ANTHROPIC_API_KEY is not set');
        }
        this.client = new sdk_1.default({ apiKey });
        this.model =
            this.config.get('ANTHROPIC_MODEL') ?? 'claude-sonnet-4-6';
        this.cheapModel =
            this.config.get('ANTHROPIC_CHEAP_MODEL') ??
                'claude-haiku-4-5-20251001';
        this.maxTokens = Number(this.config.get('ANTHROPIC_MAX_TOKENS') ?? 4096);
        this.reloadSystemPrompt();
    }
    reloadSystemPrompt() {
        (0, system_prompt_1.clearFileContentCache)();
        const fullPrompt = (0, system_prompt_1.buildSystemPrompt)();
        this.fullPromptLength = fullPrompt.length;
        this.logger.log(`System prompt (full) preloaded — ${this.fullPromptLength} chars`);
    }
    getSources() {
        return {
            sources: (0, system_prompt_1.listSources)(),
            promptLength: this.fullPromptLength,
        };
    }
    async *streamReply(messages, signal) {
        const lastUserMsg = this.getLastUserMessage(messages);
        if (lastUserMsg &&
            messages.length === 1 &&
            this.classifier.isLikelyOffTopic(lastUserMsg)) {
            yield* this.streamCheapRefusal(lastUserMsg, signal);
            return;
        }
        const slugs = lastUserMsg
            ? this.classifier.getRelevantSlugs(lastUserMsg)
            : ['lgt'];
        const systemPrompt = (0, system_prompt_1.buildSystemPrompt)(new Set(slugs));
        const apiMessages = this.buildApiMessages(messages);
        const usage = {
            inputTokens: 0,
            outputTokens: 0,
            cacheCreationTokens: 0,
            cacheReadTokens: 0,
        };
        for (let iter = 0; iter < MAX_TOOL_ITERATIONS; iter++) {
            const stream = this.client.messages.stream({
                model: this.model,
                max_tokens: this.maxTokens,
                system: [
                    {
                        type: 'text',
                        text: systemPrompt,
                        cache_control: { type: 'ephemeral' },
                    },
                ],
                tools: tools_1.tools,
                messages: apiMessages,
            }, { signal });
            let currentToolName = null;
            for await (const event of stream) {
                if (event.type === 'message_start') {
                    const u = event.message.usage;
                    usage.inputTokens += u.input_tokens ?? 0;
                    usage.cacheCreationTokens += u.cache_creation_input_tokens ?? 0;
                    usage.cacheReadTokens += u.cache_read_input_tokens ?? 0;
                }
                else if (event.type === 'content_block_start') {
                    if (event.content_block.type === 'tool_use') {
                        currentToolName = event.content_block.name;
                        yield { type: 'tool_start', name: event.content_block.name };
                    }
                }
                else if (event.type === 'content_block_delta') {
                    if (event.delta.type === 'text_delta') {
                        yield { type: 'text', text: event.delta.text };
                    }
                }
                else if (event.type === 'content_block_stop') {
                    currentToolName = null;
                }
                else if (event.type === 'message_delta') {
                    usage.outputTokens += event.usage.output_tokens ?? 0;
                }
            }
            const finalMessage = await stream.finalMessage();
            apiMessages.push({
                role: 'assistant',
                content: finalMessage.content,
            });
            const toolUses = finalMessage.content.filter((c) => c.type === 'tool_use');
            if (toolUses.length === 0) {
                break;
            }
            const toolResults = [];
            for (const tu of toolUses) {
                const input = tu.input;
                try {
                    const result = (0, tools_1.executeTool)(tu.name, input);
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
                }
                catch (err) {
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
    getLastUserMessage(messages) {
        for (let i = messages.length - 1; i >= 0; i--) {
            if (messages[i].role === 'user')
                return messages[i].content;
        }
        return null;
    }
    async *streamCheapRefusal(userMessage, signal) {
        const systemPrompt = `És o Mestre Ndaka, especialista em legislação laboral, segurança social e IRT em Angola. A pergunta seguinte está fora do teu âmbito. Responde EXATAMENTE com este texto, sem aspas e nada mais:

${system_prompt_1.REFUSAL_TEXT}`;
        const stream = this.client.messages.stream({
            model: this.cheapModel,
            max_tokens: 200,
            system: systemPrompt,
            messages: [{ role: 'user', content: userMessage }],
        }, { signal });
        const usage = {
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
            }
            else if (event.type === 'message_delta') {
                usage.outputTokens = event.usage.output_tokens ?? 0;
            }
            else if (event.type === 'content_block_delta' &&
                event.delta.type === 'text_delta') {
                yield { type: 'text', text: event.delta.text };
            }
        }
        yield { type: 'usage', usage, model: this.cheapModel };
    }
    buildApiMessages(messages) {
        const lastIdx = messages.length - 1;
        return messages.map((m, i) => {
            if (i === lastIdx - 1 &&
                messages.length >= 2 &&
                m.role === 'assistant') {
                return {
                    role: m.role,
                    content: [
                        {
                            type: 'text',
                            text: m.content,
                            cache_control: { type: 'ephemeral' },
                        },
                    ],
                };
            }
            return { role: m.role, content: m.content };
        });
    }
};
exports.AnthropicService = AnthropicService;
exports.AnthropicService = AnthropicService = AnthropicService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        topic_classifier_service_1.TopicClassifierService])
], AnthropicService);
//# sourceMappingURL=anthropic.service.js.map