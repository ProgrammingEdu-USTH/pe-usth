import { Module } from '@nestjs/common';
import { ArenaController } from './arena.controller';
import { ArenaGraderService } from './arena-grader.service';
import { ArenaService } from './arena.service';
import { IdeRunController } from './ide-run.controller';
import { IdeRunService } from './ide-run.service';

@Module({
  controllers: [ArenaController, IdeRunController],
  providers: [ArenaService, ArenaGraderService, IdeRunService],
})
export class ArenaModule {}
