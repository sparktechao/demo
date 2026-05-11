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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatController = void 0;
const common_1 = require("@nestjs/common");
const anthropic_service_1 = require("./anthropic.service");
const articles_service_1 = require("./articles.service");
const send_message_dto_1 = require("./dto/send-message.dto");
const sessions_service_1 = require("./sessions.service");
let ChatController = class ChatController {
    sessions;
    anthropic;
    articles;
    constructor(sessions, anthropic, articles) {
        this.sessions = sessions;
        this.anthropic = anthropic;
        this.articles = articles;
    }
    create() {
        return this.sessions.create();
    }
    list() {
        return this.sessions.list();
    }
    get(id) {
        return this.sessions.get(id);
    }
    remove(id) {
        this.sessions.delete(id);
    }
    sources() {
        return this.anthropic.getSources();
    }
    reload() {
        this.anthropic.reloadSystemPrompt();
        this.articles.reload();
        return this.anthropic.getSources();
    }
    listArticles() {
        return this.articles.list();
    }
    getArticle(n, source) {
        return this.articles.get(parseInt(n, 10), source);
    }
    async sendMessage(id, dto, res) {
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
        const keepAlive = setInterval(() => {
            if (!res.writableEnded && !cancelled) {
                res.write(`: keepalive ${Date.now()}\n\n`);
            }
        }, 15_000);
        const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);
        let assistantText = '';
        try {
            for await (const event of this.anthropic.streamReply(session.messages, abort.signal)) {
                if (event.type === 'text') {
                    assistantText += event.text;
                    send({ type: 'token', text: event.text });
                }
                else if (event.type === 'tool_start') {
                    send({ type: 'tool_start', name: event.name });
                }
                else if (event.type === 'tool_result') {
                    send({
                        type: 'tool_result',
                        name: event.name,
                        input: event.input,
                        result: event.result,
                    });
                }
                else if (event.type === 'usage') {
                    send({ type: 'usage', usage: event.usage, model: event.model });
                }
            }
            this.sessions.appendMessage(id, {
                role: 'assistant',
                content: assistantText,
            });
            send({ type: 'done' });
        }
        catch (err) {
            if (cancelled) {
                this.sessions.appendMessage(id, {
                    role: 'assistant',
                    content: assistantText.length > 0
                        ? `${assistantText}\n\n*[interrompido]*`
                        : '*[resposta cancelada]*',
                });
            }
            else {
                const message = err instanceof Error ? err.message : 'Unknown error';
                send({ type: 'error', message });
                this.sessions.appendMessage(id, {
                    role: 'assistant',
                    content: `[erro: ${message}]`,
                });
            }
        }
        finally {
            clearInterval(keepAlive);
            if (!res.writableEnded) {
                res.end();
            }
        }
    }
};
exports.ChatController = ChatController;
__decorate([
    (0, common_1.Post)('sessions'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ChatController.prototype, "create", null);
__decorate([
    (0, common_1.Get)('sessions'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ChatController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('sessions/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ChatController.prototype, "get", null);
__decorate([
    (0, common_1.Delete)('sessions/:id'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ChatController.prototype, "remove", null);
__decorate([
    (0, common_1.Get)('sources'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ChatController.prototype, "sources", null);
__decorate([
    (0, common_1.Post)('sources/reload'),
    (0, common_1.HttpCode)(200),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ChatController.prototype, "reload", null);
__decorate([
    (0, common_1.Get)('articles'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ChatController.prototype, "listArticles", null);
__decorate([
    (0, common_1.Get)('articles/:n'),
    __param(0, (0, common_1.Param)('n')),
    __param(1, (0, common_1.Query)('source')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], ChatController.prototype, "getArticle", null);
__decorate([
    (0, common_1.Post)('sessions/:id/messages'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, send_message_dto_1.SendMessageDto, Object]),
    __metadata("design:returntype", Promise)
], ChatController.prototype, "sendMessage", null);
exports.ChatController = ChatController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [sessions_service_1.SessionsService,
        anthropic_service_1.AnthropicService,
        articles_service_1.ArticlesService])
], ChatController);
//# sourceMappingURL=chat.controller.js.map