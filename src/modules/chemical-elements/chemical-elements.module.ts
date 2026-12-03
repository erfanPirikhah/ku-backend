import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChemicalElementsController } from './chemical-elements.controller';
import { ChemicalElementsService } from './chemical-elements.service';
import { ChemicalElement } from './entities/chemical-element.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ChemicalElement])],
  controllers: [ChemicalElementsController],
  providers: [ChemicalElementsService],
  exports: [ChemicalElementsService],
})
export class ChemicalElementsModule {}
