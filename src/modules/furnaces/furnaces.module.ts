import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Furnace } from './entities/furnace.entity';
import { FurnacesController } from './furnaces.controller';
import { FurnacesService } from './furnaces.service';

@Module({
  imports: [TypeOrmModule.forFeature([Furnace])],
  controllers: [FurnacesController],
  providers: [FurnacesService],
  exports: [FurnacesService],
})
export class FurnacesModule {}
