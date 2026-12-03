import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Stage 3 schema: grades, chemical elements, per-grade composition limits, furnaces
 * and calculation parameters.
 *
 * No composition value is seeded. The only seeded row is the GG25 grade identity
 * (code, name, description); its chemical limits stay unconfigured until the
 * foundry supplies approved values.
 */
export class GradeChemicalFurnaceConfiguration1764550000002 implements MigrationInterface {
  name = 'GradeChemicalFurnaceConfiguration1764550000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "grades" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(160) NOT NULL,
        "code" varchar(40) NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_grades" PRIMARY KEY ("id"),
        CONSTRAINT "uq_grades_code" UNIQUE ("code"),
        CONSTRAINT "ck_grades_code_upper" CHECK ("code" = upper("code"))
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "chemical_elements" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(120) NOT NULL,
        "symbol" varchar(8) NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_chemical_elements" PRIMARY KEY ("id"),
        CONSTRAINT "uq_chemical_elements_symbol" UNIQUE ("symbol"),
        CONSTRAINT "ck_chemical_elements_symbol" CHECK ("symbol" ~ '^[A-Z]{1,3}$')
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "furnaces" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(160) NOT NULL,
        "code" varchar(40) NOT NULL,
        "nominal_capacity_kg" numeric(14,3) NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_furnaces" PRIMARY KEY ("id"),
        CONSTRAINT "uq_furnaces_code" UNIQUE ("code"),
        CONSTRAINT "ck_furnaces_code_upper" CHECK ("code" = upper("code")),
        CONSTRAINT "ck_furnaces_capacity_positive" CHECK ("nominal_capacity_kg" > 0)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "grade_element_limits" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "grade_id" uuid NOT NULL,
        "chemical_element_id" uuid NOT NULL,
        "minimum_percentage" numeric(8,4),
        "maximum_percentage" numeric(8,4),
        "target_percentage" numeric(8,4),
        "notes" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_grade_element_limits" PRIMARY KEY ("id"),
        CONSTRAINT "uq_grade_element_limits_grade_element" UNIQUE ("grade_id", "chemical_element_id"),
        CONSTRAINT "ck_grade_element_limits_minimum" CHECK (
          "minimum_percentage" IS NULL OR ("minimum_percentage" >= 0 AND "minimum_percentage" <= 100)
        ),
        CONSTRAINT "ck_grade_element_limits_maximum" CHECK (
          "maximum_percentage" IS NULL OR ("maximum_percentage" >= 0 AND "maximum_percentage" <= 100)
        ),
        CONSTRAINT "ck_grade_element_limits_target" CHECK (
          "target_percentage" IS NULL OR ("target_percentage" >= 0 AND "target_percentage" <= 100)
        ),
        CONSTRAINT "ck_grade_element_limits_min_max" CHECK (
          "minimum_percentage" IS NULL OR "maximum_percentage" IS NULL
          OR "minimum_percentage" <= "maximum_percentage"
        ),
        CONSTRAINT "ck_grade_element_limits_target_min" CHECK (
          "target_percentage" IS NULL OR "minimum_percentage" IS NULL
          OR "target_percentage" >= "minimum_percentage"
        ),
        CONSTRAINT "ck_grade_element_limits_target_max" CHECK (
          "target_percentage" IS NULL OR "maximum_percentage" IS NULL
          OR "target_percentage" <= "maximum_percentage"
        ),
        CONSTRAINT "ck_grade_element_limits_at_least_one" CHECK (
          "minimum_percentage" IS NOT NULL
          OR "maximum_percentage" IS NOT NULL
          OR "target_percentage" IS NOT NULL
        ),
        CONSTRAINT "fk_grade_element_limits_grade" FOREIGN KEY ("grade_id")
          REFERENCES "grades" ("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_grade_element_limits_element" FOREIGN KEY ("chemical_element_id")
          REFERENCES "chemical_elements" ("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "ix_grade_element_limits_element_id" ON "grade_element_limits" ("chemical_element_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "calculation_parameters" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "code" varchar(80) NOT NULL,
        "name" varchar(160) NOT NULL,
        "numeric_value" numeric(18,6) NOT NULL,
        "unit" varchar(32),
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "grade_id" uuid,
        "furnace_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_calculation_parameters" PRIMARY KEY ("id"),
        CONSTRAINT "fk_calculation_parameters_grade" FOREIGN KEY ("grade_id")
          REFERENCES "grades" ("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_calculation_parameters_furnace" FOREIGN KEY ("furnace_id")
          REFERENCES "furnaces" ("id") ON DELETE RESTRICT
      )
    `);
    // `code` is unique per scope. NULL means "no scope", so COALESCE maps nulls to a
    // sentinel uuid: Postgres unique indexes treat NULLs as distinct and would
    // otherwise accept duplicate global parameters.
    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_calculation_parameters_scope"
      ON "calculation_parameters" (
        "code",
        COALESCE("grade_id", '00000000-0000-0000-0000-000000000000'::uuid),
        COALESCE("furnace_id", '00000000-0000-0000-0000-000000000000'::uuid)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "ix_calculation_parameters_grade_id" ON "calculation_parameters" ("grade_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "ix_calculation_parameters_furnace_id" ON "calculation_parameters" ("furnace_id")`,
    );

    // Initial data: GG25 identity only. No chemical limits, no invented standard.
    await queryRunner.query(`
      INSERT INTO "grades" ("name", "code", "description", "is_active")
      VALUES (
        'Grey cast iron GG25',
        'GG25',
        'Grade identity seeded by the Stage 3 migration. Chemical composition limits are not configured; enter foundry-approved values.',
        true
      )
      ON CONFLICT ("code") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "calculation_parameters"`);
    await queryRunner.query(`DROP TABLE "grade_element_limits"`);
    await queryRunner.query(`DROP TABLE "furnaces"`);
    await queryRunner.query(`DROP TABLE "chemical_elements"`);
    await queryRunner.query(`DROP TABLE "grades"`);
  }
}
