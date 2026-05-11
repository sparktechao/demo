import { Module } from '@nestjs/common';
import { AnthropicService } from './anthropic.service';
import { ArticlesService } from './articles.service';
import { ChatController } from './chat.controller';
import { SessionsService } from './sessions.service';
import { TopicClassifierService } from './topic-classifier.service';

@Module({
  controllers: [ChatController],
  providers: [
    SessionsService,
    AnthropicService,
    ArticlesService,
    TopicClassifierService,
  ],
})
export class ChatModule {}
