import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { isUniqueViolation } from '../../common/database-errors';
import { dateOnlyToUtcDate } from '../../common/date-only';
import { buildPage, Page } from '../../common/pagination';
import { rejectNullFields } from '../../common/patch-fields';
import { roundKg } from '../inventory/inventory-quantity';
import { InventoryTransaction } from '../inventory/entities/inventory-transaction.entity';
import { InventoryTransactionType } from '../inventory/enums/inventory-transaction-type.enum';
import { MaterialsService } from '../materials/materials.service';
import { BatchQueryDto, CreateBatchDto, UpdateBatchDto } from './dto/batch.dto';
import { MaterialBatch } from './entities/material-batch.entity';
import { BatchStatus } from './enums/batch-status.enum';

export interface BatchResponse {
  id: string;
  batchNumber: string;
  materialId: string;
  material: { id: string; name: string; code: string };
  supplierName: string | null;
  initialQuantityKg: number;
  currentQuantityKg: number;
  receivedAt: string;
  notes: string | null;
  status: BatchStatus;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class BatchesService {
  constructor(
    @InjectRepository(MaterialBatch)
    private readonly batches: Repository<MaterialBatch>,
    private readonly materials: MaterialsService,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Creates the batch and, for a non-zero initial quantity, the opening IN
   * transaction in the same database transaction so the ledger always explains
   * the current balance.
   */
  async create(materialId: string, dto: CreateBatchDto): Promise<BatchResponse> {
    const material = await this.materials.getMaterialOrFail(materialId);
    if (!material.isActive) {
      throw new ConflictException({
        statusCode: 409,
        code: 'RAW_MATERIAL_INACTIVE',
        message: `Raw material '${material.code}' is inactive`,
      });
    }

    const initialQuantityKg = roundKg(dto.initialQuantityKg);
    const receivedAt = dto.receivedAt;

    const batchId = await this.dataSource.transaction(async (manager) => {
      const batchRepository = manager.getRepository(MaterialBatch);
      const batch = batchRepository.create({
        materialId: material.id,
        batchNumber: dto.batchNumber,
        supplierName: dto.supplierName?.trim() || null,
        initialQuantityKg,
        currentQuantityKg: initialQuantityKg,
        receivedAt,
        notes: dto.notes?.trim() || null,
        status: dto.status ?? BatchStatus.NO_VALID_INFORMATION,
      });

      try {
        await batchRepository.save(batch);
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new ConflictException({
            statusCode: 409,
            code: 'BATCH_NUMBER_TAKEN',
            message: `Batch number '${dto.batchNumber}' already exists for this raw material`,
          });
        }
        throw error;
      }

      if (initialQuantityKg > 0) {
        const ledger = manager.getRepository(InventoryTransaction);
        await ledger.save(
          ledger.create({
            batchId: batch.id,
            type: InventoryTransactionType.IN,
            quantityKg: initialQuantityKg,
            occurredAt: dateOnlyToUtcDate(receivedAt),
            reason: `Opening inventory for batch ${batch.batchNumber}`,
            referenceCode: batch.batchNumber,
          }),
        );
      }

      return batch.id;
    });

    return this.findOne(batchId);
  }

  async findAll(materialId: string, query: BatchQueryDto): Promise<Page<BatchResponse>> {
    await this.materials.getMaterialOrFail(materialId);

    const qb = this.batches
      .createQueryBuilder('batch')
      .innerJoinAndSelect('batch.material', 'material')
      .where('batch.material_id = :materialId', { materialId });

    if (query.status) {
      qb.andWhere('batch.status = :status', { status: query.status });
    }
    if (query.search) {
      qb.andWhere('(batch.batch_number ILIKE :search OR batch.supplier_name ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    const [items, total] = await qb
      // TypeORM resolves order-by paths through entity metadata, not column names.
      .orderBy('batch.receivedAt', 'DESC')
      .addOrderBy('batch.batchNumber', 'ASC')
      .skip(query.skip)
      .take(query.limit)
      .getManyAndCount();

    return buildPage(items.map((item) => this.toResponse(item)), total, query.page, query.limit);
  }

  async findOne(id: string): Promise<BatchResponse> {
    return this.toResponse(await this.getBatchOrFail(id));
  }

  async getBatchOrFail(id: string): Promise<MaterialBatch> {
    const batch = await this.batches.findOne({
      where: { id },
      relations: { material: true },
    });
    if (!batch) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'MATERIAL_BATCH_NOT_FOUND',
        message: `Material batch '${id}' was not found`,
      });
    }
    return batch;
  }

  async update(id: string, dto: UpdateBatchDto): Promise<BatchResponse> {
    const batch = await this.getBatchOrFail(id);

    if (dto.initialQuantityKg !== undefined) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'IMMUTABLE_QUANTITY',
        message:
          'initialQuantityKg cannot be updated; post an inventory ADJUSTMENT transaction instead',
      });
    }

    rejectNullFields(dto, ['batchNumber', 'receivedAt', 'status']);

    if (dto.batchNumber !== undefined) batch.batchNumber = dto.batchNumber;
    // supplierName and notes are nullable: null clears them, like an empty string.
    if (dto.supplierName !== undefined) batch.supplierName = dto.supplierName?.trim() || null;
    if (dto.receivedAt !== undefined) batch.receivedAt = dto.receivedAt;
    if (dto.notes !== undefined) batch.notes = dto.notes?.trim() || null;
    if (dto.status !== undefined) batch.status = dto.status;

    try {
      // A metadata edit must never write back a balance read before a concurrent issue.
      await this.dataSource.transaction(async (manager) => {
        await manager.update(MaterialBatch, id, {
          batchNumber: batch.batchNumber, supplierName: batch.supplierName,
          receivedAt: batch.receivedAt, notes: batch.notes, status: batch.status,
        });
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'BATCH_NUMBER_TAKEN',
          message: `Batch number '${dto.batchNumber}' already exists for this raw material`,
        });
      }
      throw error;
    }

    return this.findOne(batch.id);
  }

  toResponse(batch: MaterialBatch): BatchResponse {
    return {
      id: batch.id,
      batchNumber: batch.batchNumber,
      materialId: batch.materialId,
      material: {
        id: batch.material.id,
        name: batch.material.name,
        code: batch.material.code,
      },
      supplierName: batch.supplierName,
      initialQuantityKg: batch.initialQuantityKg,
      currentQuantityKg: batch.currentQuantityKg,
      receivedAt: batch.receivedAt,
      notes: batch.notes,
      status: batch.status,
      createdAt: batch.createdAt,
      updatedAt: batch.updatedAt,
    };
  }
}
