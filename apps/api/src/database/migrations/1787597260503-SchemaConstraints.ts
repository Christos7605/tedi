// apps/api/src/database/migrations/1787597260503-SchemaConstraints.ts
import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Everything the entity decorators cannot express: CHECK constraints,
 * cross-row invariants enforced by triggers, partial unique indexes,
 * and the search indexes behind spec Β§8.
 *
 * These live in the database rather than only in the service layer because a
 * bug, a manual psql session, or a concurrent request must not be able to
 * violate them.
 */
export class SchemaConstraints1787597260503 implements MigrationInterface {
  name = 'SchemaConstraints1787597260503';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // β”€β”€ Extensions β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS unaccent`);

    // β”€β”€ CHECK constraints: users β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€
    await queryRunner.query(`
      ALTER TABLE users ADD CONSTRAINT chk_users_email
        CHECK (email ~* '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$')
    `);
    await queryRunner.query(`
      ALTER TABLE users ADD CONSTRAINT chk_users_tax_id
        CHECK (tax_id ~ '^[0-9]{9,20}$')
    `);
    await queryRunner.query(`
      ALTER TABLE users ADD CONSTRAINT chk_users_latitude
        CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90))
    `);
    await queryRunner.query(`
      ALTER TABLE users ADD CONSTRAINT chk_users_longitude
        CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180))
    `);

    // β”€β”€ CHECK constraints: events (spec Β§7Ξ΄) β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€
    await queryRunner.query(`
      ALTER TABLE events ADD CONSTRAINT chk_events_dates
        CHECK (end_date_time > start_date_time)
    `);
    await queryRunner.query(`
      ALTER TABLE events ADD CONSTRAINT chk_events_capacity
        CHECK (capacity > 0)
    `);
    await queryRunner.query(`
      ALTER TABLE events ADD CONSTRAINT chk_events_reserved_seats
        CHECK (reserved_seats >= 0 AND reserved_seats <= capacity)
    `);
    await queryRunner.query(`
      ALTER TABLE events ADD CONSTRAINT chk_events_latitude
        CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90))
    `);
    await queryRunner.query(`
      ALTER TABLE events ADD CONSTRAINT chk_events_longitude
        CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180))
    `);

    // β”€β”€ CHECK constraints: ticket_types β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€
    await queryRunner.query(`
      ALTER TABLE ticket_types ADD CONSTRAINT chk_ticket_types_price
        CHECK (price >= 0)
    `);
    await queryRunner.query(`
      ALTER TABLE ticket_types ADD CONSTRAINT chk_ticket_types_quantity
        CHECK (quantity > 0)
    `);
    await queryRunner.query(`
      ALTER TABLE ticket_types ADD CONSTRAINT chk_ticket_types_available
        CHECK (available >= 0 AND available <= quantity)
    `);

    // β”€β”€ CHECK constraints: bookings β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€
    await queryRunner.query(`
      ALTER TABLE bookings ADD CONSTRAINT chk_bookings_tickets
        CHECK (number_of_tickets > 0)
    `);
    await queryRunner.query(`
      ALTER TABLE bookings ADD CONSTRAINT chk_bookings_costs
        CHECK (unit_price >= 0 AND total_cost >= 0)
    `);

    // β”€β”€ CHECK constraints: interactions / models β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€
    await queryRunner.query(`
      ALTER TABLE interactions ADD CONSTRAINT chk_interactions_identity
        CHECK (
          (user_id IS NOT NULL OR external_user_ref IS NOT NULL) AND
          (event_id IS NOT NULL OR external_event_ref IS NOT NULL)
        )
    `);
    await queryRunner.query(`
      ALTER TABLE recommendation_models ADD CONSTRAINT chk_rec_models_hyperparams
        CHECK (num_factors > 0 AND epochs > 0 AND learning_rate > 0 AND regularization >= 0)
    `);

    // β”€β”€ Messages: no self-messaging β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€
    await queryRunner.query(`
      ALTER TABLE messages ADD CONSTRAINT chk_messages_not_self
        CHECK (sender_id <> recipient_id)
    `);

    // β”€β”€ Partial unique index: one cover photo per event β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_event_photos_one_cover
        ON event_photos (event_id) WHERE is_cover = true
    `);

    // β”€β”€ Trigger: SUM(ticket_types.quantity) <= events.capacity β”€β”€β”€β”€
    // Spec Β§7Ξ±/Β§7Ξ΄. Cannot be a CHECK constraint because it spans rows.
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION enforce_event_capacity()
      RETURNS TRIGGER AS $$
      DECLARE
        target_event_id uuid;
        allocated       integer;
        event_capacity  integer;
      BEGIN
        target_event_id := COALESCE(NEW.event_id, OLD.event_id);

        SELECT capacity INTO event_capacity
          FROM events WHERE id = target_event_id FOR UPDATE;

        IF event_capacity IS NULL THEN
          RETURN COALESCE(NEW, OLD);
        END IF;

        SELECT COALESCE(SUM(quantity), 0) INTO allocated
          FROM ticket_types WHERE event_id = target_event_id;

        IF allocated > event_capacity THEN
          RAISE EXCEPTION
            'Ticket allocation (%) exceeds event capacity (%) for event %',
            allocated, event_capacity, target_event_id
            USING ERRCODE = 'check_violation';
        END IF;

        RETURN COALESCE(NEW, OLD);
      END;
      $$ LANGUAGE plpgsql
    `);
    await queryRunner.query(`
      CREATE CONSTRAINT TRIGGER trg_ticket_types_capacity
        AFTER INSERT OR UPDATE OR DELETE ON ticket_types
        DEFERRABLE INITIALLY IMMEDIATE
        FOR EACH ROW EXECUTE FUNCTION enforce_event_capacity()
    `);

    // Lowering events.capacity must not orphan existing allocations.
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION enforce_capacity_on_event_update()
      RETURNS TRIGGER AS $$
      DECLARE
        allocated integer;
      BEGIN
        IF NEW.capacity < OLD.capacity THEN
          SELECT COALESCE(SUM(quantity), 0) INTO allocated
            FROM ticket_types WHERE event_id = NEW.id;

          IF allocated > NEW.capacity THEN
            RAISE EXCEPTION
              'Cannot reduce capacity to %: % seats are already allocated to ticket types',
              NEW.capacity, allocated
              USING ERRCODE = 'check_violation';
          END IF;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await queryRunner.query(`
      CREATE TRIGGER trg_events_capacity
        BEFORE UPDATE OF capacity ON events
        FOR EACH ROW EXECUTE FUNCTION enforce_capacity_on_event_update()
    `);

    // β”€β”€ Trigger: a booking's ticket type must belong to its event β”€
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION enforce_booking_ticket_event_match()
      RETURNS TRIGGER AS $$
      DECLARE
        owning_event_id uuid;
      BEGIN
        SELECT event_id INTO owning_event_id
          FROM ticket_types WHERE id = NEW.ticket_type_id;

        IF owning_event_id IS DISTINCT FROM NEW.event_id THEN
          RAISE EXCEPTION
            'Ticket type % does not belong to event %',
            NEW.ticket_type_id, NEW.event_id
            USING ERRCODE = 'foreign_key_violation';
        END IF;

        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await queryRunner.query(`
      CREATE TRIGGER trg_bookings_ticket_event_match
        BEFORE INSERT OR UPDATE OF ticket_type_id, event_id ON bookings
        FOR EACH ROW EXECUTE FUNCTION enforce_booking_ticket_event_match()
    `);

    // β”€β”€ Trigger: no new bookings on a cancelled event (spec Β§7Ξ³) β”€β”€
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION enforce_bookable_event()
      RETURNS TRIGGER AS $$
      DECLARE
        current_status text;
      BEGIN
        SELECT status::text INTO current_status
          FROM events WHERE id = NEW.event_id;

        IF current_status <> 'PUBLISHED' THEN
          RAISE EXCEPTION
            'Cannot book event % β€” status is %', NEW.event_id, current_status
            USING ERRCODE = 'check_violation';
        END IF;

        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await queryRunner.query(`
      CREATE TRIGGER trg_bookings_event_bookable
        BEFORE INSERT ON bookings
        FOR EACH ROW EXECUTE FUNCTION enforce_bookable_event()
    `);

    // β”€β”€ Search indexes (spec Β§8) β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€β”€
    await queryRunner.query(`
      CREATE INDEX idx_events_search_vector ON events USING GIN (search_vector)
    `);
    await queryRunner.query(`
      CREATE INDEX idx_events_title_trgm ON events USING GIN (title gin_trgm_ops)
    `);
    await queryRunner.query(`
      CREATE INDEX idx_events_city_trgm ON events USING GIN (city gin_trgm_ops)
    `);
    await queryRunner.query(`
      CREATE INDEX idx_events_venue_trgm ON events USING GIN (venue gin_trgm_ops)
    `);
    // Covers the default browse query: published events, soonest first.
    await queryRunner.query(`
      CREATE INDEX idx_events_published_upcoming
        ON events (start_date_time)
        WHERE status = 'PUBLISHED'
    `);
    // Price-range filtering joins through ticket_types.
    await queryRunner.query(`
      CREATE INDEX idx_ticket_types_price ON ticket_types (price)
    `);
    // Unread-badge query (spec Β§10).
    await queryRunner.query(`
      CREATE INDEX idx_messages_unread
        ON messages (recipient_id)
        WHERE read_at IS NULL AND deleted_by_recipient = false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_messages_unread`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_ticket_types_price`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_events_published_upcoming`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_events_venue_trgm`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_events_city_trgm`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_events_title_trgm`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_events_search_vector`);

    await queryRunner.query(`DROP TRIGGER IF EXISTS trg_bookings_event_bookable ON bookings`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS enforce_bookable_event()`);
    await queryRunner.query(`DROP TRIGGER IF EXISTS trg_bookings_ticket_event_match ON bookings`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS enforce_booking_ticket_event_match()`);
    await queryRunner.query(`DROP TRIGGER IF EXISTS trg_events_capacity ON events`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS enforce_capacity_on_event_update()`);
    await queryRunner.query(`DROP TRIGGER IF EXISTS trg_ticket_types_capacity ON ticket_types`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS enforce_event_capacity()`);

    await queryRunner.query(`DROP INDEX IF EXISTS uq_event_photos_one_cover`);

    await queryRunner.query(`ALTER TABLE messages DROP CONSTRAINT IF EXISTS chk_messages_not_self`);
    await queryRunner.query(`ALTER TABLE recommendation_models DROP CONSTRAINT IF EXISTS chk_rec_models_hyperparams`);
    await queryRunner.query(`ALTER TABLE interactions DROP CONSTRAINT IF EXISTS chk_interactions_identity`);
    await queryRunner.query(`ALTER TABLE bookings DROP CONSTRAINT IF EXISTS chk_bookings_costs`);
    await queryRunner.query(`ALTER TABLE bookings DROP CONSTRAINT IF EXISTS chk_bookings_tickets`);
    await queryRunner.query(`ALTER TABLE ticket_types DROP CONSTRAINT IF EXISTS chk_ticket_types_available`);
    await queryRunner.query(`ALTER TABLE ticket_types DROP CONSTRAINT IF EXISTS chk_ticket_types_quantity`);
    await queryRunner.query(`ALTER TABLE ticket_types DROP CONSTRAINT IF EXISTS chk_ticket_types_price`);
    await queryRunner.query(`ALTER TABLE events DROP CONSTRAINT IF EXISTS chk_events_longitude`);
    await queryRunner.query(`ALTER TABLE events DROP CONSTRAINT IF EXISTS chk_events_latitude`);
    await queryRunner.query(`ALTER TABLE events DROP CONSTRAINT IF EXISTS chk_events_reserved_seats`);
    await queryRunner.query(`ALTER TABLE events DROP CONSTRAINT IF EXISTS chk_events_capacity`);
    await queryRunner.query(`ALTER TABLE events DROP CONSTRAINT IF EXISTS chk_events_dates`);
    await queryRunner.query(`ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_longitude`);
    await queryRunner.query(`ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_latitude`);
    await queryRunner.query(`ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_tax_id`);
    await queryRunner.query(`ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_email`);
  }
}
