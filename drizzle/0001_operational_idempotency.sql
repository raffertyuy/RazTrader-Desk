CREATE TABLE `idempotency_records` (
	`scope` text NOT NULL,
	`key_hash` text NOT NULL,
	`request_hash` text NOT NULL,
	`state` text NOT NULL,
	`status_code` integer,
	`response_json` text,
	`created_at_ms` integer NOT NULL,
	`expires_at_ms` integer NOT NULL,
	PRIMARY KEY(`scope`, `key_hash`),
	CONSTRAINT "idempotency_records_scope_check" CHECK(length("idempotency_records"."scope") > 0 AND length("idempotency_records"."scope") <= 100),
	CONSTRAINT "idempotency_records_key_hash_check" CHECK(length("idempotency_records"."key_hash") = 64
    AND "idempotency_records"."key_hash" = lower("idempotency_records"."key_hash")
    AND "idempotency_records"."key_hash" NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "idempotency_records_request_hash_check" CHECK(length("idempotency_records"."request_hash") = 64
    AND "idempotency_records"."request_hash" = lower("idempotency_records"."request_hash")
    AND "idempotency_records"."request_hash" NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "idempotency_records_state_check" CHECK("idempotency_records"."state" IN ('PENDING', 'COMPLETED')),
	CONSTRAINT "idempotency_records_expiry_check" CHECK("idempotency_records"."created_at_ms" >= 0
        AND "idempotency_records"."expires_at_ms" > "idempotency_records"."created_at_ms"
        AND "idempotency_records"."expires_at_ms" - "idempotency_records"."created_at_ms" <= 86400000),
	CONSTRAINT "idempotency_records_response_check" CHECK((
          "idempotency_records"."state" = 'PENDING'
          AND "idempotency_records"."status_code" IS NULL
          AND "idempotency_records"."response_json" IS NULL
        ) OR (
          "idempotency_records"."state" = 'COMPLETED'
          AND "idempotency_records"."status_code" BETWEEN 200 AND 299
          AND "idempotency_records"."response_json" IS NOT NULL
          AND length(CAST("idempotency_records"."response_json" AS BLOB)) <= 262144
          AND json_valid("idempotency_records"."response_json")
        ))
);
--> statement-breakpoint
CREATE INDEX `idempotency_records_expires_idx` ON `idempotency_records` (`expires_at_ms`);