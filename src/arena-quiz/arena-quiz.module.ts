import { Module } from '@nestjs/common';
import { ArenaQuizController } from './arena-quiz.controller';
import { ArenaQuizService } from './arena-quiz.service';

@Module({
  controllers: [ArenaQuizController],
  providers: [ArenaQuizService],
})
export class ArenaQuizModule {}
