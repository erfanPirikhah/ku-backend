import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChemicalElementsModule } from '../chemical-elements/chemical-elements.module';
import { GradeElementLimit } from './entities/grade-element-limit.entity';
import { Grade } from './entities/grade.entity';
import { GradeElementLimitsController } from './grade-element-limits.controller';
import { GradeElementLimitsService } from './grade-element-limits.service';
import { GradesController } from './grades.controller';
import { GradesService } from './grades.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Grade, GradeElementLimit]),
    ChemicalElementsModule,
  ],
  controllers: [GradesController, GradeElementLimitsController],
  providers: [GradesService, GradeElementLimitsService],
  exports: [GradesService],
})
export class GradesModule {}
