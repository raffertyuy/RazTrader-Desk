CREATE TABLE `asset_provider_bindings` (
	`id` text PRIMARY KEY NOT NULL,
	`asset_id` text NOT NULL,
	`provider` text NOT NULL,
	`provider_symbol` text NOT NULL,
	`provider_external_id` text,
	`exchange_code` text,
	`currency` text NOT NULL,
	`status` text NOT NULL,
	`identity_confidence` text NOT NULL,
	`last_validated_at_ms` integer,
	`last_failure_code` text,
	`created_at_ms` integer NOT NULL,
	`updated_at_ms` integer NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "asset_provider_bindings_id_uuid_check" CHECK(length("asset_provider_bindings"."id") = 36
    AND "asset_provider_bindings"."id" = lower("asset_provider_bindings"."id")
    AND substr("asset_provider_bindings"."id", 9, 1) = '-'
    AND substr("asset_provider_bindings"."id", 14, 1) = '-'
    AND substr("asset_provider_bindings"."id", 19, 1) = '-'
    AND substr("asset_provider_bindings"."id", 24, 1) = '-'
    AND replace("asset_provider_bindings"."id", '-', '') NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "asset_provider_bindings_provider_check" CHECK("asset_provider_bindings"."provider" IN ('YAHOO', 'IBKR', 'FIXTURE')),
	CONSTRAINT "asset_provider_bindings_symbol_check" CHECK(length("asset_provider_bindings"."provider_symbol") > 0 AND length("asset_provider_bindings"."provider_symbol") <= 32
        AND "asset_provider_bindings"."provider_symbol" = upper("asset_provider_bindings"."provider_symbol")
        AND "asset_provider_bindings"."provider_symbol" NOT GLOB '*[^A-Z0-9.^=_ -]*'),
	CONSTRAINT "asset_provider_bindings_external_id_check" CHECK(("asset_provider_bindings"."provider_external_id" IS NULL OR (length("asset_provider_bindings"."provider_external_id") > 0 AND length("asset_provider_bindings"."provider_external_id") <= 128))),
	CONSTRAINT "asset_provider_bindings_exchange_check" CHECK(("asset_provider_bindings"."exchange_code" IS NULL OR (length("asset_provider_bindings"."exchange_code") > 0 AND length("asset_provider_bindings"."exchange_code") <= 32))),
	CONSTRAINT "asset_provider_bindings_currency_check" CHECK(length("asset_provider_bindings"."currency") = 3 AND "asset_provider_bindings"."currency" GLOB '[A-Z][A-Z][A-Z]'),
	CONSTRAINT "asset_provider_bindings_status_check" CHECK("asset_provider_bindings"."status" IN ('RESOLVED', 'AMBIGUOUS', 'FAILED', 'DISABLED')),
	CONSTRAINT "asset_provider_bindings_confidence_check" CHECK("asset_provider_bindings"."identity_confidence" IN ('CONFIRMED', 'PARTIAL')),
	CONSTRAINT "asset_provider_bindings_failure_check" CHECK(("asset_provider_bindings"."last_failure_code" IS NULL OR (length("asset_provider_bindings"."last_failure_code") > 0 AND length("asset_provider_bindings"."last_failure_code") <= 100))),
	CONSTRAINT "asset_provider_bindings_timestamps_check" CHECK("asset_provider_bindings"."created_at_ms" >= 0
        AND "asset_provider_bindings"."updated_at_ms" >= "asset_provider_bindings"."created_at_ms"
        AND ("asset_provider_bindings"."last_validated_at_ms" IS NULL OR "asset_provider_bindings"."last_validated_at_ms" >= 0))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `asset_provider_bindings_asset_provider_unique` ON `asset_provider_bindings` (`asset_id`,`provider`);--> statement-breakpoint
CREATE UNIQUE INDEX `asset_provider_bindings_external_unique` ON `asset_provider_bindings` (`provider`,`provider_external_id`);--> statement-breakpoint
CREATE INDEX `asset_provider_bindings_symbol_idx` ON `asset_provider_bindings` (`provider`,`provider_symbol`,`exchange_code`,`currency`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`display_symbol` text NOT NULL,
	`provider_symbol` text NOT NULL,
	`name` text,
	`asset_type` text NOT NULL,
	`exchange_code` text,
	`exchange_name` text,
	`exchange_timezone` text,
	`native_currency` text NOT NULL,
	`provider` text NOT NULL,
	`provider_id` text,
	`metadata_source` text NOT NULL,
	`enrichment_status` text NOT NULL,
	`enrichment_error_code` text,
	`created_at_ms` integer NOT NULL,
	`updated_at_ms` integer NOT NULL,
	CONSTRAINT "assets_id_uuid_check" CHECK(length("__new_assets"."id") = 36
    AND "__new_assets"."id" = lower("__new_assets"."id")
    AND substr("__new_assets"."id", 9, 1) = '-'
    AND substr("__new_assets"."id", 14, 1) = '-'
    AND substr("__new_assets"."id", 19, 1) = '-'
    AND substr("__new_assets"."id", 24, 1) = '-'
    AND replace("__new_assets"."id", '-', '') NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "assets_display_symbol_check" CHECK(length("__new_assets"."display_symbol") > 0 AND length("__new_assets"."display_symbol") <= 32),
	CONSTRAINT "assets_provider_symbol_check" CHECK(length("__new_assets"."provider_symbol") > 0 AND length("__new_assets"."provider_symbol") <= 32
        AND "__new_assets"."provider_symbol" = upper("__new_assets"."provider_symbol")
        AND "__new_assets"."provider_symbol" NOT GLOB '*[^A-Z0-9.^=_-]*'),
	CONSTRAINT "assets_name_length_check" CHECK(("__new_assets"."name" IS NULL OR (length("__new_assets"."name") <= 256))),
	CONSTRAINT "assets_type_check" CHECK("__new_assets"."asset_type" IN ('US_STOCK', 'US_ETF', 'SG_STOCK', 'SG_ETF', 'FOREX', 'UNKNOWN')),
	CONSTRAINT "assets_exchange_code_check" CHECK(("__new_assets"."exchange_code" IS NULL OR (length("__new_assets"."exchange_code") <= 32))),
	CONSTRAINT "assets_exchange_name_check" CHECK(("__new_assets"."exchange_name" IS NULL OR (length("__new_assets"."exchange_name") <= 128))),
	CONSTRAINT "assets_exchange_timezone_check" CHECK(("__new_assets"."exchange_timezone" IS NULL OR (length("__new_assets"."exchange_timezone") > 0 AND length("__new_assets"."exchange_timezone") <= 64))),
	CONSTRAINT "assets_currency_check" CHECK(length("__new_assets"."native_currency") = 3 AND "__new_assets"."native_currency" GLOB '[A-Z][A-Z][A-Z]'),
	CONSTRAINT "assets_provider_check" CHECK("__new_assets"."provider" IN ('YAHOO', 'IBKR', 'FIXTURE')),
	CONSTRAINT "assets_provider_id_check" CHECK(("__new_assets"."provider_id" IS NULL OR (length("__new_assets"."provider_id") <= 128))),
	CONSTRAINT "assets_metadata_source_check" CHECK("__new_assets"."metadata_source" IN ('USER', 'INFERRED', 'PROVIDER')),
	CONSTRAINT "assets_enrichment_status_check" CHECK("__new_assets"."enrichment_status" IN ('PENDING', 'RESOLVED', 'FAILED')),
	CONSTRAINT "assets_enrichment_error_code_check" CHECK(("__new_assets"."enrichment_error_code" IS NULL OR (length("__new_assets"."enrichment_error_code") <= 100))),
	CONSTRAINT "assets_timestamp_order_check" CHECK("__new_assets"."created_at_ms" >= 0 AND "__new_assets"."updated_at_ms" >= "__new_assets"."created_at_ms")
);
--> statement-breakpoint
INSERT INTO `__new_assets`("id", "display_symbol", "provider_symbol", "name", "asset_type", "exchange_code", "exchange_name", "exchange_timezone", "native_currency", "provider", "provider_id", "metadata_source", "enrichment_status", "enrichment_error_code", "created_at_ms", "updated_at_ms") SELECT "id", "display_symbol", "provider_symbol", "name", "asset_type", "exchange_code", "exchange_name", "exchange_timezone", "native_currency", "provider", "provider_id", "metadata_source", "enrichment_status", "enrichment_error_code", "created_at_ms", "updated_at_ms" FROM `assets`;--> statement-breakpoint
DROP TABLE `assets`;--> statement-breakpoint
ALTER TABLE `__new_assets` RENAME TO `assets`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `assets_provider_symbol_unique` ON `assets` (`provider`,`provider_symbol`);--> statement-breakpoint
CREATE INDEX `assets_display_symbol_idx` ON `assets` (`display_symbol`);--> statement-breakpoint
CREATE INDEX `assets_enrichment_status_updated_idx` ON `assets` (`enrichment_status`,`updated_at_ms`);--> statement-breakpoint
CREATE TABLE `__new_market_cache_entries` (
	`cache_key` text PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`data_kind` text NOT NULL,
	`provider_symbol` text NOT NULL,
	`request_signature` text NOT NULL,
	`schema_version` integer NOT NULL,
	`asset_id` text,
	`payload_json` text,
	`source_at_ms` integer,
	`fetched_at_ms` integer,
	`last_success_at_ms` integer,
	`fresh_until_ms` integer,
	`last_attempt_at_ms` integer,
	`stale_since_ms` integer,
	`failure_count` integer DEFAULT 0 NOT NULL,
	`next_retry_at_ms` integer,
	`last_error_code` text,
	`last_error_message` text,
	`updated_at_ms` integer NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE cascade ON DELETE set null,
	CONSTRAINT "market_cache_entries_key_check" CHECK(length("__new_market_cache_entries"."cache_key") = 64
    AND "__new_market_cache_entries"."cache_key" = lower("__new_market_cache_entries"."cache_key")
    AND "__new_market_cache_entries"."cache_key" NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "market_cache_entries_provider_check" CHECK("__new_market_cache_entries"."provider" IN ('YAHOO', 'IBKR', 'FIXTURE')),
	CONSTRAINT "market_cache_entries_kind_check" CHECK("__new_market_cache_entries"."data_kind" IN ('SEARCH', 'QUOTE', 'CHART', 'FUNDAMENTALS', 'DIVIDENDS', 'ANALYST_TARGETS', 'EARNINGS', 'NEWS', 'FX')),
	CONSTRAINT "market_cache_entries_symbol_check" CHECK(length("__new_market_cache_entries"."provider_symbol") > 0 AND length("__new_market_cache_entries"."provider_symbol") <= 32),
	CONSTRAINT "market_cache_entries_request_signature_check" CHECK(length("__new_market_cache_entries"."request_signature") = 64
    AND "__new_market_cache_entries"."request_signature" = lower("__new_market_cache_entries"."request_signature")
    AND "__new_market_cache_entries"."request_signature" NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "market_cache_entries_schema_version_check" CHECK("__new_market_cache_entries"."schema_version" > 0),
	CONSTRAINT "market_cache_entries_payload_check" CHECK("__new_market_cache_entries"."payload_json" IS NULL OR (length("__new_market_cache_entries"."payload_json") <= 1048576 AND json_valid("__new_market_cache_entries"."payload_json"))),
	CONSTRAINT "market_cache_entries_values_check" CHECK("__new_market_cache_entries"."failure_count" >= 0
        AND "__new_market_cache_entries"."updated_at_ms" >= 0
        AND ("__new_market_cache_entries"."source_at_ms" IS NULL OR "__new_market_cache_entries"."source_at_ms" >= 0)
        AND ("__new_market_cache_entries"."fetched_at_ms" IS NULL OR "__new_market_cache_entries"."fetched_at_ms" >= 0)
        AND ("__new_market_cache_entries"."last_success_at_ms" IS NULL OR "__new_market_cache_entries"."last_success_at_ms" >= 0)
        AND ("__new_market_cache_entries"."fresh_until_ms" IS NULL OR "__new_market_cache_entries"."fresh_until_ms" >= 0)
        AND ("__new_market_cache_entries"."last_attempt_at_ms" IS NULL OR "__new_market_cache_entries"."last_attempt_at_ms" >= 0)
        AND ("__new_market_cache_entries"."stale_since_ms" IS NULL OR "__new_market_cache_entries"."stale_since_ms" >= 0)
        AND ("__new_market_cache_entries"."next_retry_at_ms" IS NULL OR "__new_market_cache_entries"."next_retry_at_ms" >= 0)),
	CONSTRAINT "market_cache_entries_error_code_check" CHECK(("__new_market_cache_entries"."last_error_code" IS NULL OR (length("__new_market_cache_entries"."last_error_code") <= 100))),
	CONSTRAINT "market_cache_entries_error_message_check" CHECK(("__new_market_cache_entries"."last_error_message" IS NULL OR (length("__new_market_cache_entries"."last_error_message") <= 512)))
);
--> statement-breakpoint
INSERT INTO `__new_market_cache_entries`("cache_key", "provider", "data_kind", "provider_symbol", "request_signature", "schema_version", "asset_id", "payload_json", "source_at_ms", "fetched_at_ms", "last_success_at_ms", "fresh_until_ms", "last_attempt_at_ms", "stale_since_ms", "failure_count", "next_retry_at_ms", "last_error_code", "last_error_message", "updated_at_ms") SELECT "cache_key", "provider", "data_kind", "provider_symbol", "request_signature", "schema_version", "asset_id", "payload_json", "source_at_ms", "fetched_at_ms", "last_success_at_ms", "fresh_until_ms", "last_attempt_at_ms", "stale_since_ms", "failure_count", "next_retry_at_ms", "last_error_code", "last_error_message", "updated_at_ms" FROM `market_cache_entries`;--> statement-breakpoint
DROP TABLE `market_cache_entries`;--> statement-breakpoint
ALTER TABLE `__new_market_cache_entries` RENAME TO `market_cache_entries`;--> statement-breakpoint
CREATE UNIQUE INDEX `market_cache_entries_tuple_unique` ON `market_cache_entries` (`provider`,`data_kind`,`provider_symbol`,`request_signature`,`schema_version`);--> statement-breakpoint
CREATE INDEX `market_cache_entries_kind_fresh_idx` ON `market_cache_entries` (`data_kind`,`fresh_until_ms`);--> statement-breakpoint
CREATE INDEX `market_cache_entries_asset_kind_idx` ON `market_cache_entries` (`asset_id`,`data_kind`);--> statement-breakpoint
CREATE INDEX `market_cache_entries_retry_idx` ON `market_cache_entries` (`next_retry_at_ms`);--> statement-breakpoint
INSERT OR IGNORE INTO `asset_provider_bindings` (
  `id`, `asset_id`, `provider`, `provider_symbol`, `provider_external_id`,
  `exchange_code`, `currency`, `status`, `identity_confidence`,
  `last_validated_at_ms`, `last_failure_code`, `created_at_ms`, `updated_at_ms`
)
SELECT
  lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
    substr(lower(hex(randomblob(2))), 2) || '-' ||
    substr('89ab', abs(random()) % 4 + 1, 1) ||
    substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
  `id`, `provider`, `provider_symbol`, `provider_id`, `exchange_code`,
  `native_currency`, 'RESOLVED', 'CONFIRMED', `updated_at_ms`, NULL,
  `created_at_ms`, `updated_at_ms`
FROM `assets`;
