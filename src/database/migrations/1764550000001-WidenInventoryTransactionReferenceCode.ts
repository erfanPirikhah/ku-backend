import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * B3: `material_batches.batch_number` is varchar(80) and is copied into
 * `inventory_transactions.reference_code` as the opening-inventory reference.
 * The reference column was varchar(64), so an 80-character batch number made
 * batch creation fail. Widen the column; existing values are preserved.
 */
export class WidenInventoryTransactionReferenceCode1764550000001 implements MigrationInterface {
  name = 'WidenInventoryTransactionReferenceCode1764550000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "inventory_transactions" ALTER COLUMN "reference_code" TYPE varchar(80)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "inventory_transactions" ALTER COLUMN "reference_code" TYPE varchar(64)`,
    );
  }
}
