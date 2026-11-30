import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Stage 2 schema: raw materials, material categories, batches, chemical analyses
 * and the append-only inventory ledger.
 *
 * Quantities use numeric(14,3) and percentages numeric(8,4); no floating point
 * columns are used for stored values.
 */
export class InitialMaterialsInventorySchema1764550000000 implements MigrationInterface {
  name = 'InitialMaterialsInventorySchema1764550000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "material_categories" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(120) NOT NULL,
        "code" varchar(40) NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_material_categories" PRIMARY KEY ("id"),
        CONSTRAINT "uq_material_categories_code" UNIQUE ("code"),
        CONSTRAINT "ck_material_categories_code_upper" CHECK ("code" = upper("code"))
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "raw_materials" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(160) NOT NULL,
        "code" varchar(40) NOT NULL,
        "category_id" uuid NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_raw_materials" PRIMARY KEY ("id"),
        CONSTRAINT "uq_raw_materials_code" UNIQUE ("code"),
        CONSTRAINT "ck_raw_materials_code_upper" CHECK ("code" = upper("code")),
        CONSTRAINT "fk_raw_materials_category" FOREIGN KEY ("category_id")
          REFERENCES "material_categories" ("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "ix_raw_materials_category_id" ON "raw_materials" ("category_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "material_batches" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "material_id" uuid NOT NULL,
        "batch_number" varchar(80) NOT NULL,
        "supplier_name" varchar(160),
        "initial_quantity_kg" numeric(14,3) NOT NULL,
        "current_quantity_kg" numeric(14,3) NOT NULL,
        "received_at" date NOT NULL,
        "notes" text,
        "status" varchar(32) NOT NULL DEFAULT 'NO_VALID_INFORMATION',
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_material_batches" PRIMARY KEY ("id"),
        CONSTRAINT "uq_material_batches_material_number" UNIQUE ("material_id", "batch_number"),
        CONSTRAINT "ck_material_batches_initial_non_negative" CHECK ("initial_quantity_kg" >= 0),
        CONSTRAINT "ck_material_batches_current_non_negative" CHECK ("current_quantity_kg" >= 0),
        CONSTRAINT "ck_material_batches_status" CHECK (
          "status" IN ('APPROVED', 'CONDITIONAL', 'QUARANTINE', 'NO_VALID_INFORMATION')
        ),
        CONSTRAINT "fk_material_batches_material" FOREIGN KEY ("material_id")
          REFERENCES "raw_materials" ("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "ix_material_batches_material_id" ON "material_batches" ("material_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "ix_material_batches_status" ON "material_batches" ("status")`,
    );

    await queryRunner.query(`
      CREATE TABLE "chemical_analyses" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "batch_id" uuid NOT NULL,
        "element_symbol" varchar(8) NOT NULL,
        "percentage" numeric(8,4) NOT NULL,
        "analysis_date" date NOT NULL,
        "source" varchar(32) NOT NULL,
        "validity_status" varchar(32) NOT NULL,
        "notes" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_chemical_analyses" PRIMARY KEY ("id"),
        CONSTRAINT "ck_chemical_analyses_element_symbol" CHECK (
          "element_symbol" ~ '^[A-Z]{1,3}$'
        ),
        CONSTRAINT "ck_chemical_analyses_percentage" CHECK (
          "percentage" >= 0 AND "percentage" <= 100
        ),
        CONSTRAINT "ck_chemical_analyses_source" CHECK (
          "source" IN ('SUPPLIER_CERTIFICATE', 'LABORATORY', 'MANUAL_ENTRY', 'OTHER')
        ),
        CONSTRAINT "ck_chemical_analyses_validity" CHECK (
          "validity_status" IN ('VALID', 'INVALID', 'PENDING')
        ),
        CONSTRAINT "fk_chemical_analyses_batch" FOREIGN KEY ("batch_id")
          REFERENCES "material_batches" ("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "ix_chemical_analyses_batch_element" ON "chemical_analyses" ("batch_id", "element_symbol")`,
    );
    await queryRunner.query(
      `CREATE INDEX "ix_chemical_analyses_batch_date" ON "chemical_analyses" ("batch_id", "analysis_date")`,
    );

    await queryRunner.query(`
      CREATE TABLE "inventory_transactions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "batch_id" uuid NOT NULL,
        "type" varchar(16) NOT NULL,
        "quantity_kg" numeric(14,3) NOT NULL,
        "occurred_at" timestamptz NOT NULL,
        "reason" varchar(500) NOT NULL,
        "reference_code" varchar(64),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_inventory_transactions" PRIMARY KEY ("id"),
        CONSTRAINT "ck_inventory_transactions_type" CHECK ("type" IN ('IN', 'OUT', 'ADJUSTMENT')),
        CONSTRAINT "ck_inventory_transactions_quantity" CHECK (
          ("type" = 'IN' AND "quantity_kg" > 0) OR
          ("type" = 'OUT' AND "quantity_kg" > 0) OR
          ("type" = 'ADJUSTMENT' AND "quantity_kg" <> 0)
        ),
        CONSTRAINT "fk_inventory_transactions_batch" FOREIGN KEY ("batch_id")
          REFERENCES "material_batches" ("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "ix_inventory_transactions_batch_occurred" ON "inventory_transactions" ("batch_id", "occurred_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "inventory_transactions"`);
    await queryRunner.query(`DROP TABLE "chemical_analyses"`);
    await queryRunner.query(`DROP TABLE "material_batches"`);
    await queryRunner.query(`DROP TABLE "raw_materials"`);
    await queryRunner.query(`DROP TABLE "material_categories"`);
  }
}
