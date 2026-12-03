import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Stage 3.2 (audit finding F-02): defence-in-depth upper-case CHECK on
 * `calculation_parameters.code`, matching `grades.code` and `furnaces.code`.
 *
 * The API always normalises codes to upper case; this constraint only stops a
 * direct SQL insert from creating a semantically duplicate code that differs by
 * case. The scoped uniqueness index is unchanged.
 */
export class AddCalculationParameterCodeConstraint1764550000003 implements MigrationInterface {
  name = 'AddCalculationParameterCodeConstraint1764550000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "calculation_parameters"
      ADD CONSTRAINT "ck_calculation_parameters_code_upper" CHECK ("code" = upper("code"))
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "calculation_parameters"
      DROP CONSTRAINT "ck_calculation_parameters_code_upper"
    `);
  }
}
