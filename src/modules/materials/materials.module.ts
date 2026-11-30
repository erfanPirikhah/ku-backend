import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MaterialCategoriesController } from './material-categories.controller';
import { MaterialCategoriesService } from './material-categories.service';
import { MaterialCategory } from './entities/material-category.entity';
import { RawMaterial } from './entities/raw-material.entity';
import { MaterialsController } from './materials.controller';
import { MaterialsService } from './materials.service';

@Module({
  imports: [TypeOrmModule.forFeature([RawMaterial, MaterialCategory])],
  controllers: [MaterialCategoriesController, MaterialsController],
  providers: [MaterialCategoriesService, MaterialsService],
  exports: [MaterialsService],
})
export class MaterialsModule {}
