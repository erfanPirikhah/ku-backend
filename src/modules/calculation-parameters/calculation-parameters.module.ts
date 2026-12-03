import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FurnacesModule } from '../furnaces/furnaces.module';
import { GradesModule } from '../grades/grades.module';
import { CalculationParametersController } from './calculation-parameters.controller';
import { CalculationParametersService } from './calculation-parameters.service';
import { CalculationParameter } from './entities/calculation-parameter.entity';

@Module({
  imports: [TypeOrmModule.forFeature([CalculationParameter]), GradesModule, FurnacesModule],
  controllers: [CalculationParametersController],
  providers: [CalculationParametersService],
})
export class CalculationParametersModule {}
