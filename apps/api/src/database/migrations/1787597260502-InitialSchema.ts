import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1787597260502 implements MigrationInterface {
    name = 'InitialSchema1787597260502'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "categories" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "slug" character varying(60) NOT NULL, "name" character varying(100) NOT NULL, "name_el" character varying(100), CONSTRAINT "PK_24dbc6126a28ff948da33e97d3b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_categories_slug" ON "categories"  ("slug") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_categories_name" ON "categories"  ("name") `);
        await queryRunner.query(`CREATE TABLE "event_photos" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "event_id" uuid NOT NULL, "filename" character varying(255) NOT NULL, "original_name" character varying(255) NOT NULL, "mime_type" character varying(100) NOT NULL, "size_bytes" integer NOT NULL, "sort_order" integer NOT NULL DEFAULT '0', "is_cover" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_3ae7fe5551760b225af691cee83" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_event_photos_event" ON "event_photos"  ("event_id") `);
        await queryRunner.query(`CREATE TABLE "event_views" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" uuid NOT NULL, "event_id" uuid NOT NULL, "view_count" integer NOT NULL DEFAULT '1', "last_viewed_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "uq_event_views_user_event" UNIQUE ("user_id", "event_id"), CONSTRAINT "PK_d9f3f5278b67a348de39c7b6e42" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_event_views_user" ON "event_views"  ("user_id") `);
        await queryRunner.query(`CREATE TABLE "ticket_types" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "code" character varying(20) NOT NULL, "event_id" uuid NOT NULL, "name" character varying(100) NOT NULL, "price" numeric(10,2) NOT NULL, "quantity" integer NOT NULL, "available" integer NOT NULL, CONSTRAINT "uq_ticket_types_event_code" UNIQUE ("event_id", "code"), CONSTRAINT "PK_5510ce7e18a4edc648c9fbfc283" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_ticket_types_event" ON "ticket_types"  ("event_id") `);
        await queryRunner.query(`CREATE TYPE "public"."events_status_enum" AS ENUM('DRAFT', 'PUBLISHED', 'COMPLETED', 'CANCELLED')`);
        await queryRunner.query(`INSERT INTO "typeorm_metadata"("database", "schema", "table", "type", "name", "value") VALUES ($1, $2, $3, $4, $5, $6)`, ["tedi_db","public","events","GENERATED_COLUMN","search_vector","\n      setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||\n      setweight(to_tsvector('simple', coalesce(description, '')), 'B') ||\n      setweight(to_tsvector('simple', coalesce(venue, '')), 'C') ||\n      setweight(to_tsvector('simple', coalesce(city, '')), 'C')\n    "]);
        await queryRunner.query(`CREATE TABLE "events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "code" character varying(20) NOT NULL, "title" character varying(200) NOT NULL, "event_type" character varying(100) NOT NULL, "venue" character varying(200) NOT NULL, "address" character varying(255) NOT NULL, "city" character varying(100) NOT NULL, "country" character varying(100) NOT NULL, "latitude" numeric(10,7), "longitude" numeric(10,7), "start_date_time" TIMESTAMP WITH TIME ZONE NOT NULL, "end_date_time" TIMESTAMP WITH TIME ZONE NOT NULL, "capacity" integer NOT NULL, "reserved_seats" integer NOT NULL DEFAULT '0', "status" "public"."events_status_enum" NOT NULL DEFAULT 'DRAFT', "description" text NOT NULL, "search_vector" tsvector GENERATED ALWAYS AS (
      setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
      setweight(to_tsvector('simple', coalesce(description, '')), 'B') ||
      setweight(to_tsvector('simple', coalesce(venue, '')), 'C') ||
      setweight(to_tsvector('simple', coalesce(city, '')), 'C')
    ) STORED, "published_at" TIMESTAMP WITH TIME ZONE, "cancelled_at" TIMESTAMP WITH TIME ZONE, "cancellation_reason" character varying(500), "organizer_id" uuid NOT NULL, CONSTRAINT "PK_40731c7151fe4be3116e45ddf73" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_events_code" ON "events"  ("code") `);
        await queryRunner.query(`CREATE INDEX "idx_events_country" ON "events"  ("country") `);
        await queryRunner.query(`CREATE INDEX "idx_events_city" ON "events"  ("city") `);
        await queryRunner.query(`CREATE INDEX "idx_events_organizer" ON "events"  ("organizer_id") `);
        await queryRunner.query(`CREATE INDEX "idx_events_status_start" ON "events"  ("status", "start_date_time") `);
        await queryRunner.query(`CREATE TYPE "public"."messages_kind_enum" AS ENUM('DIRECT', 'EVENT_CANCELLATION')`);
        await queryRunner.query(`CREATE TABLE "messages" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "sender_id" uuid NOT NULL, "recipient_id" uuid NOT NULL, "event_id" uuid, "parent_id" uuid, "subject" character varying(200) NOT NULL, "body" text NOT NULL, "kind" "public"."messages_kind_enum" NOT NULL DEFAULT 'DIRECT', "read_at" TIMESTAMP WITH TIME ZONE, "deleted_by_sender" boolean NOT NULL DEFAULT false, "deleted_by_recipient" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_18325f38ae6de43878487eff986" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_messages_event" ON "messages"  ("event_id") `);
        await queryRunner.query(`CREATE INDEX "idx_messages_sent" ON "messages"  ("sender_id", "deleted_by_sender") `);
        await queryRunner.query(`CREATE INDEX "idx_messages_inbox" ON "messages"  ("recipient_id", "deleted_by_recipient", "read_at") `);
        await queryRunner.query(`CREATE TYPE "public"."users_role_enum" AS ENUM('ADMIN', 'USER')`);
        await queryRunner.query(`CREATE TYPE "public"."users_status_enum" AS ENUM('PENDING', 'APPROVED', 'REJECTED')`);
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "username" character varying(50) NOT NULL, "password_hash" character varying(255) NOT NULL, "first_name" character varying(100) NOT NULL, "last_name" character varying(100) NOT NULL, "email" character varying(255) NOT NULL, "phone" character varying(30) NOT NULL, "address" character varying(255) NOT NULL, "city" character varying(100) NOT NULL, "postal_code" character varying(20), "country" character varying(100) NOT NULL, "latitude" numeric(10,7), "longitude" numeric(10,7), "tax_id" character varying(20) NOT NULL, "role" "public"."users_role_enum" NOT NULL DEFAULT 'USER', "status" "public"."users_status_enum" NOT NULL DEFAULT 'PENDING', "reviewed_at" TIMESTAMP WITH TIME ZONE, "reviewed_by_id" uuid, "rejection_reason" character varying(500), "last_login_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_users_username" ON "users"  ("username") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_users_email" ON "users"  ("email") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_users_tax_id" ON "users"  ("tax_id") `);
        await queryRunner.query(`CREATE INDEX "idx_users_status" ON "users"  ("status") `);
        await queryRunner.query(`CREATE TYPE "public"."bookings_status_enum" AS ENUM('PENDING', 'CONFIRMED', 'CANCELLED')`);
        await queryRunner.query(`CREATE TABLE "bookings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "code" character varying(20) NOT NULL, "event_id" uuid NOT NULL, "attendee_id" uuid NOT NULL, "ticket_type_id" uuid NOT NULL, "number_of_tickets" integer NOT NULL, "unit_price" numeric(10,2) NOT NULL, "total_cost" numeric(12,2) NOT NULL, "status" "public"."bookings_status_enum" NOT NULL DEFAULT 'CONFIRMED', "booked_at" TIMESTAMP WITH TIME ZONE NOT NULL, "cancelled_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_bee6805982cc1e248e94ce94957" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_bookings_code" ON "bookings"  ("code") `);
        await queryRunner.query(`CREATE INDEX "idx_bookings_status" ON "bookings"  ("status") `);
        await queryRunner.query(`CREATE INDEX "idx_bookings_attendee" ON "bookings"  ("attendee_id") `);
        await queryRunner.query(`CREATE INDEX "idx_bookings_event" ON "bookings"  ("event_id") `);
        await queryRunner.query(`CREATE TABLE "refresh_tokens" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "token_hash" character varying(128) NOT NULL, "user_id" uuid NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "revoked_at" TIMESTAMP WITH TIME ZONE, "created_by_ip" character varying(45), CONSTRAINT "PK_7d8bee0204106019488c4c50ffa" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "uq_refresh_tokens_hash" ON "refresh_tokens"  ("token_hash") `);
        await queryRunner.query(`CREATE INDEX "idx_refresh_tokens_user" ON "refresh_tokens"  ("user_id") `);
        await queryRunner.query(`CREATE TABLE "user_factors" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "model_id" uuid NOT NULL, "user_id" uuid NOT NULL, "factors" double precision array NOT NULL, "bias" double precision NOT NULL DEFAULT '0', CONSTRAINT "uq_user_factors_model_user" UNIQUE ("model_id", "user_id"), CONSTRAINT "PK_b5da356d45492ee36c26ec8c8a5" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_user_factors_model" ON "user_factors"  ("model_id") `);
        await queryRunner.query(`CREATE TYPE "public"."recommendation_models_status_enum" AS ENUM('TRAINING', 'READY', 'FAILED')`);
        await queryRunner.query(`CREATE TABLE "recommendation_models" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "version" integer NOT NULL, "status" "public"."recommendation_models_status_enum" NOT NULL DEFAULT 'TRAINING', "global_mean" double precision NOT NULL DEFAULT '0', "num_factors" integer NOT NULL, "learning_rate" double precision NOT NULL, "regularization" double precision NOT NULL, "epochs" integer NOT NULL, "interaction_count" integer NOT NULL DEFAULT '0', "train_rmse" double precision, "validation_rmse" double precision, "training_duration_ms" integer, "trained_at" TIMESTAMP WITH TIME ZONE, "error_message" text, CONSTRAINT "PK_d1f49e6b64ef3aa266e1114782f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_rec_models_status" ON "recommendation_models"  ("status") `);
        await queryRunner.query(`CREATE TABLE "event_factors" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "model_id" uuid NOT NULL, "event_id" uuid NOT NULL, "factors" double precision array NOT NULL, "bias" double precision NOT NULL DEFAULT '0', CONSTRAINT "uq_event_factors_model_event" UNIQUE ("model_id", "event_id"), CONSTRAINT "PK_ce668ef9853e8d2961883b7e7ca" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_event_factors_model" ON "event_factors"  ("model_id") `);
        await queryRunner.query(`CREATE TYPE "public"."interactions_source_enum" AS ENUM('VIEW', 'BOOKING', 'IMPORTED')`);
        await queryRunner.query(`CREATE TABLE "interactions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "user_id" uuid, "event_id" uuid, "external_user_ref" character varying(100), "external_event_ref" character varying(100), "source" "public"."interactions_source_enum" NOT NULL, "rating" real NOT NULL, "occurred_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "uq_interactions_user_event_source" UNIQUE ("user_id", "event_id", "source"), CONSTRAINT "PK_911b7416a6671b4148b18c18ecb" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_interactions_source" ON "interactions"  ("source") `);
        await queryRunner.query(`CREATE INDEX "idx_interactions_event" ON "interactions"  ("event_id") `);
        await queryRunner.query(`CREATE INDEX "idx_interactions_user" ON "interactions"  ("user_id") `);
        await queryRunner.query(`CREATE TABLE "event_categories" ("event_id" uuid NOT NULL, "category_id" uuid NOT NULL, CONSTRAINT "PK_612fc92db0790503827c0b82af9" PRIMARY KEY ("event_id", "category_id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_c78c7b670b392b79ee76f01b67" ON "event_categories"  ("event_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_372a350b878524310e04d0ddec" ON "event_categories"  ("category_id") `);
        await queryRunner.query(`ALTER TABLE "event_photos" ADD CONSTRAINT "FK_6d1b8cfb5b20ebfb0291b278429" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "event_views" ADD CONSTRAINT "FK_35dafc2e47973eab2621fe0b511" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "event_views" ADD CONSTRAINT "FK_01df6eaac0c4f1675f870480923" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "ticket_types" ADD CONSTRAINT "FK_9dfa62b35548ea1e0b7e4675b20" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "events" ADD CONSTRAINT "FK_14c9ce53a2c2a1c781b8390123e" FOREIGN KEY ("organizer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "messages" ADD CONSTRAINT "FK_22133395bd13b970ccd0c34ab22" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "messages" ADD CONSTRAINT "FK_566c3d68184e83d4307b86f85ab" FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "messages" ADD CONSTRAINT "FK_46b8af64422890b3ca2511cb31d" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "messages" ADD CONSTRAINT "FK_932abe146b78bd584b4d1851ce3" FOREIGN KEY ("parent_id") REFERENCES "messages"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "bookings" ADD CONSTRAINT "FK_976c0fe23c870f914acd2378e4e" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "bookings" ADD CONSTRAINT "FK_faf5ce6f1ba7d9489f6283f6e2b" FOREIGN KEY ("attendee_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "bookings" ADD CONSTRAINT "FK_3610dc638272740eed9980da00a" FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_types"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "refresh_tokens" ADD CONSTRAINT "FK_3ddc983c5f7bcf132fd8732c3f4" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "user_factors" ADD CONSTRAINT "FK_a5a0f21ca1c3b440607c53d5a9d" FOREIGN KEY ("model_id") REFERENCES "recommendation_models"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "user_factors" ADD CONSTRAINT "FK_5beffb2168bd71fccf566f6ba3f" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "event_factors" ADD CONSTRAINT "FK_83b6f62ea03ac476e8db8b3d751" FOREIGN KEY ("model_id") REFERENCES "recommendation_models"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "event_factors" ADD CONSTRAINT "FK_3a8d1e4fd2f7891c473483a811a" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "interactions" ADD CONSTRAINT "FK_59962fa0fe4a491273c402e93fa" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "interactions" ADD CONSTRAINT "FK_cf55eff94370b81cc15778d2ca2" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "event_categories" ADD CONSTRAINT "FK_c78c7b670b392b79ee76f01b675" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "event_categories" ADD CONSTRAINT "FK_372a350b878524310e04d0ddec2" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "event_categories" DROP CONSTRAINT "FK_372a350b878524310e04d0ddec2"`);
        await queryRunner.query(`ALTER TABLE "event_categories" DROP CONSTRAINT "FK_c78c7b670b392b79ee76f01b675"`);
        await queryRunner.query(`ALTER TABLE "interactions" DROP CONSTRAINT "FK_cf55eff94370b81cc15778d2ca2"`);
        await queryRunner.query(`ALTER TABLE "interactions" DROP CONSTRAINT "FK_59962fa0fe4a491273c402e93fa"`);
        await queryRunner.query(`ALTER TABLE "event_factors" DROP CONSTRAINT "FK_3a8d1e4fd2f7891c473483a811a"`);
        await queryRunner.query(`ALTER TABLE "event_factors" DROP CONSTRAINT "FK_83b6f62ea03ac476e8db8b3d751"`);
        await queryRunner.query(`ALTER TABLE "user_factors" DROP CONSTRAINT "FK_5beffb2168bd71fccf566f6ba3f"`);
        await queryRunner.query(`ALTER TABLE "user_factors" DROP CONSTRAINT "FK_a5a0f21ca1c3b440607c53d5a9d"`);
        await queryRunner.query(`ALTER TABLE "refresh_tokens" DROP CONSTRAINT "FK_3ddc983c5f7bcf132fd8732c3f4"`);
        await queryRunner.query(`ALTER TABLE "bookings" DROP CONSTRAINT "FK_3610dc638272740eed9980da00a"`);
        await queryRunner.query(`ALTER TABLE "bookings" DROP CONSTRAINT "FK_faf5ce6f1ba7d9489f6283f6e2b"`);
        await queryRunner.query(`ALTER TABLE "bookings" DROP CONSTRAINT "FK_976c0fe23c870f914acd2378e4e"`);
        await queryRunner.query(`ALTER TABLE "messages" DROP CONSTRAINT "FK_932abe146b78bd584b4d1851ce3"`);
        await queryRunner.query(`ALTER TABLE "messages" DROP CONSTRAINT "FK_46b8af64422890b3ca2511cb31d"`);
        await queryRunner.query(`ALTER TABLE "messages" DROP CONSTRAINT "FK_566c3d68184e83d4307b86f85ab"`);
        await queryRunner.query(`ALTER TABLE "messages" DROP CONSTRAINT "FK_22133395bd13b970ccd0c34ab22"`);
        await queryRunner.query(`ALTER TABLE "events" DROP CONSTRAINT "FK_14c9ce53a2c2a1c781b8390123e"`);
        await queryRunner.query(`ALTER TABLE "ticket_types" DROP CONSTRAINT "FK_9dfa62b35548ea1e0b7e4675b20"`);
        await queryRunner.query(`ALTER TABLE "event_views" DROP CONSTRAINT "FK_01df6eaac0c4f1675f870480923"`);
        await queryRunner.query(`ALTER TABLE "event_views" DROP CONSTRAINT "FK_35dafc2e47973eab2621fe0b511"`);
        await queryRunner.query(`ALTER TABLE "event_photos" DROP CONSTRAINT "FK_6d1b8cfb5b20ebfb0291b278429"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_372a350b878524310e04d0ddec"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_c78c7b670b392b79ee76f01b67"`);
        await queryRunner.query(`DROP TABLE "event_categories"`);
        await queryRunner.query(`DROP INDEX "public"."idx_interactions_user"`);
        await queryRunner.query(`DROP INDEX "public"."idx_interactions_event"`);
        await queryRunner.query(`DROP INDEX "public"."idx_interactions_source"`);
        await queryRunner.query(`DROP TABLE "interactions"`);
        await queryRunner.query(`DROP TYPE "public"."interactions_source_enum"`);
        await queryRunner.query(`DROP INDEX "public"."idx_event_factors_model"`);
        await queryRunner.query(`DROP TABLE "event_factors"`);
        await queryRunner.query(`DROP INDEX "public"."idx_rec_models_status"`);
        await queryRunner.query(`DROP TABLE "recommendation_models"`);
        await queryRunner.query(`DROP TYPE "public"."recommendation_models_status_enum"`);
        await queryRunner.query(`DROP INDEX "public"."idx_user_factors_model"`);
        await queryRunner.query(`DROP TABLE "user_factors"`);
        await queryRunner.query(`DROP INDEX "public"."idx_refresh_tokens_user"`);
        await queryRunner.query(`DROP INDEX "public"."uq_refresh_tokens_hash"`);
        await queryRunner.query(`DROP TABLE "refresh_tokens"`);
        await queryRunner.query(`DROP INDEX "public"."idx_bookings_event"`);
        await queryRunner.query(`DROP INDEX "public"."idx_bookings_attendee"`);
        await queryRunner.query(`DROP INDEX "public"."idx_bookings_status"`);
        await queryRunner.query(`DROP INDEX "public"."uq_bookings_code"`);
        await queryRunner.query(`DROP TABLE "bookings"`);
        await queryRunner.query(`DROP TYPE "public"."bookings_status_enum"`);
        await queryRunner.query(`DROP INDEX "public"."idx_users_status"`);
        await queryRunner.query(`DROP INDEX "public"."uq_users_tax_id"`);
        await queryRunner.query(`DROP INDEX "public"."uq_users_email"`);
        await queryRunner.query(`DROP INDEX "public"."uq_users_username"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TYPE "public"."users_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."users_role_enum"`);
        await queryRunner.query(`DROP INDEX "public"."idx_messages_inbox"`);
        await queryRunner.query(`DROP INDEX "public"."idx_messages_sent"`);
        await queryRunner.query(`DROP INDEX "public"."idx_messages_event"`);
        await queryRunner.query(`DROP TABLE "messages"`);
        await queryRunner.query(`DROP TYPE "public"."messages_kind_enum"`);
        await queryRunner.query(`DROP INDEX "public"."idx_events_status_start"`);
        await queryRunner.query(`DROP INDEX "public"."idx_events_organizer"`);
        await queryRunner.query(`DROP INDEX "public"."idx_events_city"`);
        await queryRunner.query(`DROP INDEX "public"."idx_events_country"`);
        await queryRunner.query(`DROP INDEX "public"."uq_events_code"`);
        await queryRunner.query(`DROP TABLE "events"`);
        await queryRunner.query(`DELETE FROM "typeorm_metadata" WHERE "type" = $1 AND "name" = $2 AND "database" = $3 AND "schema" = $4 AND "table" = $5`, ["GENERATED_COLUMN","search_vector","tedi_db","public","events"]);
        await queryRunner.query(`DROP TYPE "public"."events_status_enum"`);
        await queryRunner.query(`DROP INDEX "public"."idx_ticket_types_event"`);
        await queryRunner.query(`DROP TABLE "ticket_types"`);
        await queryRunner.query(`DROP INDEX "public"."idx_event_views_user"`);
        await queryRunner.query(`DROP TABLE "event_views"`);
        await queryRunner.query(`DROP INDEX "public"."idx_event_photos_event"`);
        await queryRunner.query(`DROP TABLE "event_photos"`);
        await queryRunner.query(`DROP INDEX "public"."uq_categories_name"`);
        await queryRunner.query(`DROP INDEX "public"."uq_categories_slug"`);
        await queryRunner.query(`DROP TABLE "categories"`);
    }

}
