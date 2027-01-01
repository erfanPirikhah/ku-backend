import { OperationsModule } from './modules/operations/operations.module';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { validateEnvironment } from './config/environment';
import { buildDataSourceOptions } from './database/database-options';
import { AnalysesModule } from './modules/analyses/analyses.module';
import { BatchesModule } from './modules/batches/batches.module';
import { CalculationParametersModule } from './modules/calculation-parameters/calculation-parameters.module';
import { ChemicalElementsModule } from './modules/chemical-elements/chemical-elements.module';
import { FurnacesModule } from './modules/furnaces/furnaces.module';
import { GradesModule } from './modules/grades/grades.module';
import { HealthModule } from './modules/health/health.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { MaterialsModule } from './modules/materials/materials.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnvironment,
      envFilePath: ['.env'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...buildDataSourceOptions({
          host: config.getOrThrow<string>('DATABASE_HOST'),
          port: config.getOrThrow<number>('DATABASE_PORT'),
          username: config.getOrThrow<string>('DATABASE_USER'),
          password: config.getOrThrow<string>('DATABASE_PASSWORD'),
          database: config.getOrThrow<string>('DATABASE_NAME'),
          ssl: config.get<boolean>('DATABASE_SSL') === true,
          logging: config.get<boolean>('DATABASE_LOGGING') === true,
        }),
        autoLoadEntities: true,
        retryAttempts: 10,
        retryDelay: 2000,
      }),
    }),
    OperationsModule,
    HealthModule,
    MaterialsModule,
    BatchesModule,
    AnalysesModule,
    InventoryModule,
    ChemicalElementsModule,
    GradesModule,
    FurnacesModule,
    CalculationParametersModule,
  ],
})
export class AppModule {}
