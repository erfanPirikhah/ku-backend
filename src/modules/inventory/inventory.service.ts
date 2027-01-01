import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { buildPage, Page } from '../../common/pagination';
import { roundKg } from '../../common/rounding';
import { MaterialBatch } from '../batches/entities/material-batch.entity';
import { BatchStatus, CONSUMABLE_BATCH_STATUSES } from '../batches/enums/batch-status.enum';
import { RawMaterial } from '../materials/entities/raw-material.entity';
import {
  CreateInventoryTransactionDto,
  InventoryTransactionQueryDto,
} from './dto/inventory-transaction.dto';
import { InventoryTransaction } from './entities/inventory-transaction.entity';
import { InventoryTransactionType } from './enums/inventory-transaction-type.enum';
import {
  assertValidTransactionQuantity,
  InventoryRuleError,
  nextBalanceKg,
  signedQuantity,
} from './inventory-quantity';

export interface InventoryTransactionResponse {
  id: string;
  batchId: string;
  type: InventoryTransactionType;
  quantityKg: number;
  signedQuantityKg: number;
  occurredAt: Date;
  reason: string;
  referenceCode: string | null;
  createdAt: Date;
}

export interface BatchInventoryResponse {
  batchId: string;
  material: { id: string; name: string; code: string };
  status: BatchStatus;
  isApprovedInventory: boolean;
  initialQuantityKg: number;
  currentQuantityKg: number;
  ledgerQuantityKg: number;
  consistent: boolean;
  checkedAt: string;
}

export interface InventorySummaryResponse {
  unit: 'kg';
  generatedAt: string;
  materials: Array<{
    materialId: string;
    code: string;
    name: string;
    isActive: boolean;
    batchCount: number;
    totalQuantityKg: number;
    approvedQuantityKg: number;
    quantitiesByStatus: Record<BatchStatus, number>;
  }>;
}

@Injectable()
export class InventoryService {
  constructor(
    @InjectRepository(InventoryTransaction)
    private readonly transactions: Repository<InventoryTransaction>,
    @InjectRepository(MaterialBatch)
    private readonly batches: Repository<MaterialBatch>,
    @InjectRepository(RawMaterial)
    private readonly materials: Repository<RawMaterial>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Posts a ledger entry and updates the batch balance inside one database
   * transaction, holding a write lock on the batch row so concurrent movements
   * cannot both read the same balance.
   */
  async record(
    batchId: string,
    dto: CreateInventoryTransactionDto,
  ): Promise<InventoryTransactionResponse> {
    try {
      assertValidTransactionQuantity(dto.type, dto.quantityKg);
    } catch (error) {
      if (error instanceof InventoryRuleError) this.throwRuleViolation(error);
      throw error;
    }

    const delta = signedQuantity(dto.type, dto.quantityKg);
    const occurredAt = dto.occurredAt ? new Date(dto.occurredAt) : new Date();

    const transactionId = await this.dataSource.transaction(async (manager) => {
      const batchRepository = manager.getRepository(MaterialBatch);
      const batch = await batchRepository.findOne({
        where: { id: batchId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!batch) {
        throw new NotFoundException({
          statusCode: 404,
          code: 'MATERIAL_BATCH_NOT_FOUND',
          message: `Material batch '${batchId}' was not found`,
        });
      }

      // Only APPROVED batches count as consumable inventory: OUT and negative
      // ADJUSTMENT are gated, while receipts and positive corrections are allowed
      // in any status so quarantine stock can be received and fixed before approval.
      const isConsumption =
        dto.type === InventoryTransactionType.OUT ||
        (dto.type === InventoryTransactionType.ADJUSTMENT && roundKg(dto.quantityKg) < 0);

      if (isConsumption && !CONSUMABLE_BATCH_STATUSES.includes(batch.status)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'BATCH_NOT_APPROVED',
          message: `Batch ${batch.batchNumber} has status ${batch.status}; only APPROVED batches can be consumed`,
        });
      }

      let nextBalance: number;
      try {
        nextBalance = nextBalanceKg(batch.currentQuantityKg, delta);
      } catch (error) {
        if (error instanceof InventoryRuleError) this.throwRuleViolation(error);
        throw error;
      }

      if (isConsumption) {
        const [managed] = await manager.query(
          "select exists(select from revisions where (material_id=$1 or batch_id=$2) and kind in ('policy','qc') and (body->>'effective')::timestamptz<=clock_timestamp()) managed",
          [batch.materialId, batchId],
        );
        if (managed.managed && dto.type===InventoryTransactionType.OUT) throw new ConflictException('Managed batch requires an issued melt instruction');
        const [held] = await manager.query(
          'SELECT coalesce(sum(planned),0) > $2::numeric AS conflict FROM reservations WHERE batch_id=$1 AND NOT released',
          [batchId, nextBalance],
        );
        if (held.conflict) throw new ConflictException('Stock reserved for a melt');
      }

      const ledger = manager.getRepository(InventoryTransaction);
      const transaction = ledger.create({
        batchId: batch.id,
        type: dto.type,
        quantityKg: roundKg(dto.quantityKg),
        occurredAt,
        reason: dto.reason,
        referenceCode: dto.referenceCode?.trim() || null,
      });
      await ledger.save(transaction);

      batch.currentQuantityKg = nextBalance;
      await batchRepository.save(batch);

      return transaction.id;
    });

    return this.getTransactionOrFail(transactionId);
  }

  async getBalance(batchId: string): Promise<BatchInventoryResponse> {
    const batch = await this.batches.findOne({
      where: { id: batchId },
      relations: { material: true },
    });
    if (!batch) throw this.batchNotFound(batchId);

    const ledgerQuantityKg = await this.ledgerTotal(batchId);
    const currentQuantityKg = roundKg(batch.currentQuantityKg);

    return {
      batchId: batch.id,
      material: {
        id: batch.material.id,
        name: batch.material.name,
        code: batch.material.code,
      },
      status: batch.status,
      isApprovedInventory: batch.status === BatchStatus.APPROVED,
      initialQuantityKg: roundKg(batch.initialQuantityKg),
      currentQuantityKg,
      ledgerQuantityKg,
      // The stored balance must always be explainable by the ledger.
      consistent: currentQuantityKg === ledgerQuantityKg,
      checkedAt: new Date().toISOString(),
    };
  }

  async findHistory(
    batchId: string,
    query: InventoryTransactionQueryDto,
  ): Promise<Page<InventoryTransactionResponse>> {
    const batch = await this.batches.findOne({ where: { id: batchId } });
    if (!batch) throw this.batchNotFound(batchId);

    const qb = this.transactions
      .createQueryBuilder('transaction')
      .where('transaction.batch_id = :batchId', { batchId });

    if (query.type) {
      qb.andWhere('transaction.type = :type', { type: query.type });
    }
    if (query.from) {
      qb.andWhere('transaction.occurred_at >= :from', { from: new Date(query.from) });
    }
    if (query.to) {
      qb.andWhere('transaction.occurred_at <= :to', { to: new Date(query.to) });
    }

    const [items, total] = await qb
      .orderBy('transaction.occurred_at', 'DESC')
      .addOrderBy('transaction.created_at', 'DESC')
      .skip(query.skip)
      .take(query.limit)
      .getManyAndCount();

    return buildPage(items.map((item) => this.toResponse(item)), total, query.page, query.limit);
  }

  /** Current quantity per raw material, with an approved-only subtotal per status. */
  async getSummary(): Promise<InventorySummaryResponse> {
    const rows = await this.materials
      .createQueryBuilder('material')
      // Start from materials so products without any batch still appear with zero stock.
      .leftJoin('material_batches', 'batch', 'batch."material_id" = material."id"')
      .select('material."id"', 'material_id')
      .addSelect('material."code"', 'material_code')
      .addSelect('material."name"', 'material_name')
      .addSelect('material."is_active"', 'material_is_active')
      .addSelect('COUNT(batch."id")', 'batch_count')
      .addSelect('COALESCE(SUM(batch."current_quantity_kg"), 0)', 'total_quantity_kg')
      .addSelect(
        `COALESCE(SUM(CASE WHEN batch."status" = 'APPROVED' THEN batch."current_quantity_kg" ELSE 0 END), 0)`,
        'approved_quantity_kg',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN batch."status" = 'CONDITIONAL' THEN batch."current_quantity_kg" ELSE 0 END), 0)`,
        'conditional_quantity_kg',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN batch."status" = 'QUARANTINE' THEN batch."current_quantity_kg" ELSE 0 END), 0)`,
        'quarantine_quantity_kg',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN batch."status" = 'NO_VALID_INFORMATION' THEN batch."current_quantity_kg" ELSE 0 END), 0)`,
        'no_valid_information_quantity_kg',
      )
      .groupBy('material."id"')
      .addGroupBy('material."code"')
      .addGroupBy('material."name"')
      .addGroupBy('material."is_active"')
      .orderBy('material."name"', 'ASC')
      .getRawMany<Record<string, string | boolean | number>>();

    return {
      unit: 'kg',
      generatedAt: new Date().toISOString(),
      materials: rows.map((row) => ({
        materialId: String(row.material_id),
        code: String(row.material_code),
        name: String(row.material_name),
        isActive: row.material_is_active === true,
        batchCount: Number(row.batch_count),
        totalQuantityKg: roundKg(Number(row.total_quantity_kg)),
        approvedQuantityKg: roundKg(Number(row.approved_quantity_kg)),
        quantitiesByStatus: {
          [BatchStatus.APPROVED]: roundKg(Number(row.approved_quantity_kg)),
          [BatchStatus.CONDITIONAL]: roundKg(Number(row.conditional_quantity_kg)),
          [BatchStatus.QUARANTINE]: roundKg(Number(row.quarantine_quantity_kg)),
          [BatchStatus.NO_VALID_INFORMATION]: roundKg(
            Number(row.no_valid_information_quantity_kg),
          ),
        },
      })),
    };
  }

  private async getTransactionOrFail(id: string): Promise<InventoryTransactionResponse> {
    const transaction = await this.transactions.findOne({ where: { id } });
    if (!transaction) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'INVENTORY_TRANSACTION_NOT_FOUND',
        message: `Inventory transaction '${id}' was not found`,
      });
    }
    return this.toResponse(transaction);
  }

  private async ledgerTotal(batchId: string): Promise<number> {
    const row = await this.transactions
      .createQueryBuilder('transaction')
      .select(
        `COALESCE(SUM(
          CASE WHEN transaction."type" = 'IN' THEN transaction."quantity_kg"
               WHEN transaction."type" = 'OUT' THEN -transaction."quantity_kg"
               ELSE transaction."quantity_kg" END
        ), 0)`,
        'total',
      )
      .where('transaction."batch_id" = :batchId', { batchId })
      .getRawOne<{ total: string }>();

    return roundKg(Number(row?.total ?? 0));
  }

  toResponse(transaction: InventoryTransaction): InventoryTransactionResponse {
    return {
      id: transaction.id,
      batchId: transaction.batchId,
      type: transaction.type,
      quantityKg: transaction.quantityKg,
      signedQuantityKg: signedQuantity(transaction.type, transaction.quantityKg),
      occurredAt: transaction.occurredAt,
      reason: transaction.reason,
      referenceCode: transaction.referenceCode,
      createdAt: transaction.createdAt,
    };
  }

  private throwRuleViolation(error: InventoryRuleError): never {
    if (error.code === 'INSUFFICIENT_INVENTORY') {
      throw new ConflictException({
        statusCode: 409,
        code: error.code,
        message: error.message,
      });
    }
    throw new BadRequestException({
      statusCode: 400,
      code: error.code,
      message: error.message,
    });
  }

  private batchNotFound(batchId: string): NotFoundException {
    return new NotFoundException({
      statusCode: 404,
      code: 'MATERIAL_BATCH_NOT_FOUND',
      message: `Material batch '${batchId}' was not found`,
    });
  }
}
