import { Response } from 'express';
import { AnthropicService } from './anthropic.service';
import { ArticlesService } from './articles.service';
import { SendMessageDto } from './dto/send-message.dto';
import { SessionsService } from './sessions.service';
export declare class ChatController {
    private readonly sessions;
    private readonly anthropic;
    private readonly articles;
    constructor(sessions: SessionsService, anthropic: AnthropicService, articles: ArticlesService);
    create(): import("./sessions.service").Session;
    list(): import("./sessions.service").Session[];
    get(id: string): import("./sessions.service").Session;
    remove(id: string): void;
    sources(): {
        sources: import("./system-prompt").SourceInfo[];
        promptLength: number;
    };
    reload(): {
        sources: import("./system-prompt").SourceInfo[];
        promptLength: number;
    };
    listArticles(): import("./articles.service").Article[];
    getArticle(n: string, source?: string): import("./articles.service").Article[];
    sendMessage(id: string, dto: SendMessageDto, res: Response): Promise<void>;
}
