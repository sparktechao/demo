"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatModule = void 0;
const common_1 = require("@nestjs/common");
const anthropic_service_1 = require("./anthropic.service");
const articles_service_1 = require("./articles.service");
const chat_controller_1 = require("./chat.controller");
const sessions_service_1 = require("./sessions.service");
const topic_classifier_service_1 = require("./topic-classifier.service");
let ChatModule = class ChatModule {
};
exports.ChatModule = ChatModule;
exports.ChatModule = ChatModule = __decorate([
    (0, common_1.Module)({
        controllers: [chat_controller_1.ChatController],
        providers: [
            sessions_service_1.SessionsService,
            anthropic_service_1.AnthropicService,
            articles_service_1.ArticlesService,
            topic_classifier_service_1.TopicClassifierService,
        ],
    })
], ChatModule);
//# sourceMappingURL=chat.module.js.map