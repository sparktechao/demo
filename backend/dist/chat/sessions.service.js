"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SessionsService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const MAX_HISTORY_CHARS = 30000;
const MIN_KEEP_MESSAGES = 4;
const ABSOLUTE_MAX_MESSAGES = 60;
let SessionsService = class SessionsService {
    sessions = new Map();
    create() {
        const session = {
            id: (0, crypto_1.randomUUID)(),
            createdAt: new Date(),
            messages: [],
        };
        this.sessions.set(session.id, session);
        return session;
    }
    get(id) {
        const session = this.sessions.get(id);
        if (!session) {
            throw new common_1.NotFoundException(`Session ${id} not found`);
        }
        return session;
    }
    list() {
        return Array.from(this.sessions.values()).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    }
    appendMessage(id, message) {
        const session = this.get(id);
        session.messages.push(message);
        this.truncateHistory(session);
    }
    delete(id) {
        if (!this.sessions.delete(id)) {
            throw new common_1.NotFoundException(`Session ${id} not found`);
        }
    }
    truncateHistory(session) {
        const messages = session.messages;
        let totalChars = messages.reduce((s, m) => s + m.content.length, 0);
        if (messages.length > ABSOLUTE_MAX_MESSAGES) {
            const excess = messages.length - ABSOLUTE_MAX_MESSAGES;
            const removed = messages.splice(0, excess);
            totalChars -= removed.reduce((s, m) => s + m.content.length, 0);
        }
        let dropCount = 0;
        while (dropCount < messages.length - MIN_KEEP_MESSAGES &&
            totalChars > MAX_HISTORY_CHARS) {
            totalChars -= messages[dropCount].content.length;
            dropCount++;
        }
        while (dropCount < messages.length &&
            messages[dropCount].role !== 'user') {
            dropCount++;
        }
        if (dropCount > 0) {
            messages.splice(0, dropCount);
        }
    }
};
exports.SessionsService = SessionsService;
exports.SessionsService = SessionsService = __decorate([
    (0, common_1.Injectable)()
], SessionsService);
//# sourceMappingURL=sessions.service.js.map