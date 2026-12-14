//generated from script: typeorm-migration-generator
import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateTable1797083329999 implements MigrationInterface {
    name = 'CreateTable1797083329999'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE EXTENSION IF NOT EXISTS "uuid-ossp"
        `);

        await queryRunner.query(`CREATE TABLE "users" ("createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(255) NOT NULL, "email" character varying(255) NOT NULL, "session_id" character varying(255) NOT NULL, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "UQ_8010a1ca1f72425183803cc5e44" UNIQUE ("session_id"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "events" ("createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(255) NOT NULL, "description" text, "venue" character varying(255), "starts_at" TIMESTAMP WITH TIME ZONE NOT NULL, "ends_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_40731c7151fe4be3116e45ddf73" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "ticket_types" ("createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(255) NOT NULL, "price" numeric(10,2) NOT NULL, "total_seats" integer NOT NULL, "available_seats" integer NOT NULL, "event_id" uuid NOT NULL, CONSTRAINT "PK_5510ce7e18a4edc648c9fbfc283" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "bookings" ("createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "quantity" integer NOT NULL, "unit_price" integer NOT NULL, "status" character varying(255) NOT NULL, "idempotency_key" character varying(255) NOT NULL, "user_id" uuid NOT NULL, "ticket_type_id" uuid NOT NULL, CONSTRAINT "UQ_c827474891843af75341a82ceda" UNIQUE ("idempotency_key"), CONSTRAINT "PK_bee6805982cc1e248e94ce94957" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "ticket_types" ADD CONSTRAINT "FK_9dfa62b35548ea1e0b7e4675b20" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);

        await queryRunner.query(`
            ALTER TABLE "bookings"
            ADD CONSTRAINT "FK_64cd97487c5c42806458ab5520c"
            FOREIGN KEY ("user_id") REFERENCES "users"("id")
            ON DELETE RESTRICT ON UPDATE NO ACTION
        `);

        await queryRunner.query(`
            ALTER TABLE "bookings"
            ADD CONSTRAINT "FK_3610dc638272740eed9980da00a"
            FOREIGN KEY ("ticket_type_id") REFERENCES "ticket_types"("id")
            ON DELETE RESTRICT ON UPDATE NO ACTION
        `);

        // Ensure inventory remains within valid boundaries.
        await queryRunner.query(`
            ALTER TABLE "ticket_types"
            ADD CONSTRAINT "CHK_ticket_inventory"
            CHECK (
                total_seats >= 0
                AND available_seats >= 0
                AND available_seats <= total_seats
            )
        `);

        // Prevent invalid booking quantities.
        await queryRunner.query(`
            ALTER TABLE "bookings"
            ADD CONSTRAINT "CHK_booking_quantity"
            CHECK (quantity > 0)
        `);

        await queryRunner.query(`
            ALTER TABLE "bookings"
            ADD CONSTRAINT "CHK_booking_unit_price"
            CHECK (unit_price >= 0)
        `);

        // Prevent negative ticket prices.
        await queryRunner.query(`
            ALTER TABLE "ticket_types"
            ADD CONSTRAINT "CHK_ticket_price"
            CHECK (price >= 0)
        `);

        // Create indexes to optimize query performance for common access patterns.
        await queryRunner.query(`
            CREATE INDEX "IDX_ticket_types_event_id"
            ON "ticket_types" ("event_id")
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_bookings_user_created_at"
            ON "bookings" ("user_id", "createdAt" DESC)
        `);

        await queryRunner.query(`
            CREATE INDEX "IDX_bookings_ticket_type_id"
            ON "bookings" ("ticket_type_id")
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "bookings" DROP CONSTRAINT "FK_3610dc638272740eed9980da00a"`);
        await queryRunner.query(`ALTER TABLE "bookings" DROP CONSTRAINT "FK_64cd97487c5c42806458ab5520c"`);
        await queryRunner.query(`ALTER TABLE "ticket_types" DROP CONSTRAINT "FK_9dfa62b35548ea1e0b7e4675b20"`);
        await queryRunner.query(`DROP TABLE "bookings"`);
        await queryRunner.query(`DROP TABLE "ticket_types"`);
        await queryRunner.query(`DROP TABLE "events"`);
        await queryRunner.query(`DROP TABLE "users"`);
    }

}
