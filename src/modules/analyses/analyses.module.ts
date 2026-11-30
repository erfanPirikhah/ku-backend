import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BatchesModule } from '../batches/batches.module';
import { AnalysesController } from './analyses.controller';
import { BatchAnalysesController } from './batch-analyses.controller';
import { ChemicalAnalysesService } from './chemical-analyses.service';
import { ChemicalAnalysis } from './entities/chemical-analysis.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ChemicalAnalysis]), BatchesModule],
  controllers: [BatchAnalysesController, AnalysesController],
  providers: [ChemicalAnalysesService],
})
export class AnalysesModule {}
