// apps/api/src/database/migrations/1787597260504-CodeSequences.ts
import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Sequences behind the human-readable identifiers in the DTD (EV1024, B501).
 *
 * Start values are cosmetic — they make generated codes look like the ones in
 * the assignment's sample XML rather than starting at 1.
 */
export class CodeSequences1787597260504 implements MigrationInterface {
  name = 'CodeSequences1787597260504';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE SEQUENCE IF NOT EXISTS event_code_seq START WITH 1000 INCREMENT BY 1`);
    await queryRunner.query(`CREATE SEQUENCE IF NOT EXISTS booking_code_seq START WITH 500 INCREMENT BY 1`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP SEQUENCE IF EXISTS booking_code_seq`);
    await queryRunner.query(`DROP SEQUENCE IF EXISTS event_code_seq`);
  }
}