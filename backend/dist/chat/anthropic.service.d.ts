import { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatMessage } from './sessions.service';
import { SourceInfo } from './system-prompt';
import { ToolResult } from './tools';
import { TopicClassifierService } from './topic-classifier.service';
export interface UsageInfo {
    inputTokens: number;
    outputTokens: number;
    cacheCreationTokens: number;
    cacheReadTokens: number;
}
export type AnthropicEvent = {
    type: 'text';
    text: string;
} | {
    type: 'tool_start';
    name: string;
} | {
    type: 'tool_result';
    name: string;
    input: Record<string, unknown>;
    result: ToolResult;
} | {
    type: 'usage';
    usage: UsageInfo;
    model: string;
};
export declare class AnthropicService implements OnModuleInit {
    private readonly config;
    private readonly classifier;
    private readonly logger;
    private client;
    private model;
    private cheapModel;
    private maxTokens;
    private fullPromptLength;
    constructor(config: ConfigService, classifier: TopicClassifierService);
    onModuleInit(): void;
    reloadSystemPrompt(): void;
    getSources(): {
        sources: SourceInfo[];
        promptLength: number;
    };
    streamReply(messages: ChatMessage[], signal?: AbortSignal): AsyncGenerator<AnthropicEvent>;
    private getLastUserMessage;
    private streamCheapRefusal;
    private buildApiMessages;
}
