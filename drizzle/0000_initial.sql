CREATE TABLE `assets` (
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
	CONSTRAINT "assets_id_uuid_check" CHECK(length("assets"."id") = 36
    AND "assets"."id" = lower("assets"."id")
    AND substr("assets"."id", 9, 1) = '-'
    AND substr("assets"."id", 14, 1) = '-'
    AND substr("assets"."id", 19, 1) = '-'
    AND substr("assets"."id", 24, 1) = '-'
    AND replace("assets"."id", '-', '') NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "assets_display_symbol_check" CHECK(length("assets"."display_symbol") > 0 AND length("assets"."display_symbol") <= 32),
	CONSTRAINT "assets_provider_symbol_check" CHECK(length("assets"."provider_symbol") > 0 AND length("assets"."provider_symbol") <= 32
        AND "assets"."provider_symbol" = upper("assets"."provider_symbol")
        AND "assets"."provider_symbol" NOT GLOB '*[^A-Z0-9.^=_-]*'),
	CONSTRAINT "assets_name_length_check" CHECK(("assets"."name" IS NULL OR (length("assets"."name") <= 256))),
	CONSTRAINT "assets_type_check" CHECK("assets"."asset_type" IN ('US_STOCK', 'US_ETF', 'SG_STOCK', 'SG_ETF', 'FOREX', 'UNKNOWN')),
	CONSTRAINT "assets_exchange_code_check" CHECK(("assets"."exchange_code" IS NULL OR (length("assets"."exchange_code") <= 32))),
	CONSTRAINT "assets_exchange_name_check" CHECK(("assets"."exchange_name" IS NULL OR (length("assets"."exchange_name") <= 128))),
	CONSTRAINT "assets_exchange_timezone_check" CHECK(("assets"."exchange_timezone" IS NULL OR (length("assets"."exchange_timezone") > 0 AND length("assets"."exchange_timezone") <= 64))),
	CONSTRAINT "assets_currency_check" CHECK(length("assets"."native_currency") = 3 AND "assets"."native_currency" GLOB '[A-Z][A-Z][A-Z]'),
	CONSTRAINT "assets_provider_check" CHECK("assets"."provider" IN ('YAHOO', 'FIXTURE')),
	CONSTRAINT "assets_provider_id_check" CHECK(("assets"."provider_id" IS NULL OR (length("assets"."provider_id") <= 128))),
	CONSTRAINT "assets_metadata_source_check" CHECK("assets"."metadata_source" IN ('USER', 'INFERRED', 'PROVIDER')),
	CONSTRAINT "assets_enrichment_status_check" CHECK("assets"."enrichment_status" IN ('PENDING', 'RESOLVED', 'FAILED')),
	CONSTRAINT "assets_enrichment_error_code_check" CHECK(("assets"."enrichment_error_code" IS NULL OR (length("assets"."enrichment_error_code") <= 100))),
	CONSTRAINT "assets_timestamp_order_check" CHECK("assets"."created_at_ms" >= 0 AND "assets"."updated_at_ms" >= "assets"."created_at_ms")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `assets_provider_symbol_unique` ON `assets` (`provider`,`provider_symbol`);--> statement-breakpoint
CREATE INDEX `assets_display_symbol_idx` ON `assets` (`display_symbol`);--> statement-breakpoint
CREATE INDEX `assets_enrichment_status_updated_idx` ON `assets` (`enrichment_status`,`updated_at_ms`);--> statement-breakpoint
CREATE TABLE `import_batches` (
	`id` text PRIMARY KEY NOT NULL,
	`original_filename` text,
	`content_sha256` text NOT NULL,
	`mode` text NOT NULL,
	`status` text NOT NULL,
	`timezone` text NOT NULL,
	`started_at_ms` integer NOT NULL,
	`completed_at_ms` integer NOT NULL,
	`shared_blank_date_effective_at_ms` integer,
	`total_rows` integer NOT NULL,
	`accepted_rows` integer NOT NULL,
	`skipped_rows` integer NOT NULL,
	`reset_rows` integer NOT NULL,
	`error_rows` integer NOT NULL,
	`snapshot_count` integer NOT NULL,
	`buy_count` integer NOT NULL,
	`sell_count` integer NOT NULL,
	`watchlist_membership_count` integer NOT NULL,
	`warning_count` integer NOT NULL,
	`native_cost_basis_json` text,
	`safe_error_summary_json` text,
	`created_at_ms` integer NOT NULL,
	CONSTRAINT "import_batches_id_uuid_check" CHECK(length("import_batches"."id") = 36
    AND "import_batches"."id" = lower("import_batches"."id")
    AND substr("import_batches"."id", 9, 1) = '-'
    AND substr("import_batches"."id", 14, 1) = '-'
    AND substr("import_batches"."id", 19, 1) = '-'
    AND substr("import_batches"."id", 24, 1) = '-'
    AND replace("import_batches"."id", '-', '') NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "import_batches_filename_check" CHECK("import_batches"."original_filename" IS NULL OR (
        length("import_batches"."original_filename") > 0 AND length("import_batches"."original_filename") <= 255
        AND "import_batches"."original_filename" NOT LIKE '%/%'
        AND instr("import_batches"."original_filename", char(92)) = 0
      )),
	CONSTRAINT "import_batches_digest_check" CHECK(length("import_batches"."content_sha256") = 64
    AND "import_batches"."content_sha256" = lower("import_batches"."content_sha256")
    AND "import_batches"."content_sha256" NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "import_batches_mode_check" CHECK("import_batches"."mode" IN ('ADD_NEW_ONLY', 'RESET_MATCHING')),
	CONSTRAINT "import_batches_status_check" CHECK("import_batches"."status" IN ('SUCCEEDED', 'FAILED')),
	CONSTRAINT "import_batches_timezone_check" CHECK(length("import_batches"."timezone") > 0 AND length("import_batches"."timezone") <= 64),
	CONSTRAINT "import_batches_timestamp_order_check" CHECK("import_batches"."started_at_ms" >= 0
        AND "import_batches"."completed_at_ms" >= "import_batches"."started_at_ms"
        AND ("import_batches"."shared_blank_date_effective_at_ms" IS NULL OR "import_batches"."shared_blank_date_effective_at_ms" >= 0)
        AND "import_batches"."created_at_ms" >= 0),
	CONSTRAINT "import_batches_counts_check" CHECK("import_batches"."total_rows" BETWEEN 0 AND 1000
        AND "import_batches"."accepted_rows" BETWEEN 0 AND 1000
        AND "import_batches"."skipped_rows" BETWEEN 0 AND 1000
        AND "import_batches"."reset_rows" BETWEEN 0 AND 1000
        AND "import_batches"."error_rows" BETWEEN 0 AND 1000
        AND "import_batches"."snapshot_count" BETWEEN 0 AND 1000
        AND "import_batches"."buy_count" = 0
        AND "import_batches"."sell_count" = 0
        AND "import_batches"."watchlist_membership_count" BETWEEN 0 AND 1000
        AND "import_batches"."warning_count" BETWEEN 0 AND 1000
        AND "import_batches"."accepted_rows" + "import_batches"."skipped_rows" + "import_batches"."error_rows" <= "import_batches"."total_rows"
        AND "import_batches"."snapshot_count" <= "import_batches"."accepted_rows"),
	CONSTRAINT "import_batches_native_summary_check" CHECK("import_batches"."native_cost_basis_json" IS NULL OR (length("import_batches"."native_cost_basis_json") <= 65536 AND json_valid("import_batches"."native_cost_basis_json"))),
	CONSTRAINT "import_batches_error_summary_check" CHECK("import_batches"."safe_error_summary_json" IS NULL OR (length("import_batches"."safe_error_summary_json") <= 65536 AND json_valid("import_batches"."safe_error_summary_json")))
);
--> statement-breakpoint
CREATE INDEX `import_batches_digest_mode_completed_idx` ON `import_batches` (`content_sha256`,`mode`,`completed_at_ms`);--> statement-breakpoint
CREATE INDEX `import_batches_status_completed_idx` ON `import_batches` (`status`,`completed_at_ms`);--> statement-breakpoint
CREATE TABLE `ledger_events` (
	`id` text PRIMARY KEY NOT NULL,
	`asset_id` text NOT NULL,
	`event_type` text NOT NULL,
	`event_order` integer NOT NULL,
	`effective_at_ms` integer NOT NULL,
	`quantity_text` text NOT NULL,
	`unit_price_text` text NOT NULL,
	`currency` text NOT NULL,
	`fees_text` text NOT NULL,
	`notes_markdown` text,
	`source` text NOT NULL,
	`import_batch_id` text,
	`created_at_ms` integer NOT NULL,
	`updated_at_ms` integer NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE cascade ON DELETE restrict,
	FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE cascade ON DELETE restrict,
	CONSTRAINT "ledger_events_id_uuid_check" CHECK(length("ledger_events"."id") = 36
    AND "ledger_events"."id" = lower("ledger_events"."id")
    AND substr("ledger_events"."id", 9, 1) = '-'
    AND substr("ledger_events"."id", 14, 1) = '-'
    AND substr("ledger_events"."id", 19, 1) = '-'
    AND substr("ledger_events"."id", 24, 1) = '-'
    AND replace("ledger_events"."id", '-', '') NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "ledger_events_type_check" CHECK("ledger_events"."event_type" IN ('BUY', 'SELL', 'POSITION_SNAPSHOT')),
	CONSTRAINT "ledger_events_order_timestamp_check" CHECK("ledger_events"."event_order" > 0
        AND "ledger_events"."effective_at_ms" >= 0
        AND "ledger_events"."created_at_ms" >= 0
        AND "ledger_events"."updated_at_ms" >= "ledger_events"."created_at_ms"),
	CONSTRAINT "ledger_events_quantity_decimal_check" CHECK(length("ledger_events"."quantity_text") BETWEEN 1 AND 39
    AND "ledger_events"."quantity_text" NOT GLOB '*[^0-9.]*'
    AND (length("ledger_events"."quantity_text") - length(replace("ledger_events"."quantity_text", '.', ''))) <= 1
    AND (instr("ledger_events"."quantity_text", '.') = 0 OR instr("ledger_events"."quantity_text", '.') < length("ledger_events"."quantity_text"))
    AND (instr("ledger_events"."quantity_text", '.') = 0 OR length("ledger_events"."quantity_text") - instr("ledger_events"."quantity_text", '.') <= 18)
    AND length(replace("ledger_events"."quantity_text", '.', '')) <= 38
    AND (
      "ledger_events"."quantity_text" = '0'
      OR "ledger_events"."quantity_text" LIKE '0.%'
      OR substr("ledger_events"."quantity_text", 1, 1) GLOB '[1-9]'
    )),
	CONSTRAINT "ledger_events_unit_price_decimal_check" CHECK(length("ledger_events"."unit_price_text") BETWEEN 1 AND 39
    AND "ledger_events"."unit_price_text" NOT GLOB '*[^0-9.]*'
    AND (length("ledger_events"."unit_price_text") - length(replace("ledger_events"."unit_price_text", '.', ''))) <= 1
    AND (instr("ledger_events"."unit_price_text", '.') = 0 OR instr("ledger_events"."unit_price_text", '.') < length("ledger_events"."unit_price_text"))
    AND (instr("ledger_events"."unit_price_text", '.') = 0 OR length("ledger_events"."unit_price_text") - instr("ledger_events"."unit_price_text", '.') <= 18)
    AND length(replace("ledger_events"."unit_price_text", '.', '')) <= 38
    AND (
      "ledger_events"."unit_price_text" = '0'
      OR "ledger_events"."unit_price_text" LIKE '0.%'
      OR substr("ledger_events"."unit_price_text", 1, 1) GLOB '[1-9]'
    )),
	CONSTRAINT "ledger_events_fees_decimal_check" CHECK(length("ledger_events"."fees_text") BETWEEN 1 AND 39
    AND "ledger_events"."fees_text" NOT GLOB '*[^0-9.]*'
    AND (length("ledger_events"."fees_text") - length(replace("ledger_events"."fees_text", '.', ''))) <= 1
    AND (instr("ledger_events"."fees_text", '.') = 0 OR instr("ledger_events"."fees_text", '.') < length("ledger_events"."fees_text"))
    AND (instr("ledger_events"."fees_text", '.') = 0 OR length("ledger_events"."fees_text") - instr("ledger_events"."fees_text", '.') <= 18)
    AND length(replace("ledger_events"."fees_text", '.', '')) <= 38
    AND (
      "ledger_events"."fees_text" = '0'
      OR "ledger_events"."fees_text" LIKE '0.%'
      OR substr("ledger_events"."fees_text", 1, 1) GLOB '[1-9]'
    )),
	CONSTRAINT "ledger_events_currency_check" CHECK(length("ledger_events"."currency") = 3 AND "ledger_events"."currency" GLOB '[A-Z][A-Z][A-Z]'),
	CONSTRAINT "ledger_events_notes_check" CHECK(("ledger_events"."notes_markdown" IS NULL OR (length("ledger_events"."notes_markdown") <= 8192))),
	CONSTRAINT "ledger_events_source_check" CHECK("ledger_events"."source" IN ('MANUAL', 'CSV_IMPORT', 'BACKUP_RESTORE')),
	CONSTRAINT "ledger_events_type_values_check" CHECK((
          "ledger_events"."event_type" IN ('BUY', 'SELL')
          AND (length("ledger_events"."quantity_text") BETWEEN 1 AND 39
    AND "ledger_events"."quantity_text" NOT GLOB '*[^0-9.]*'
    AND (length("ledger_events"."quantity_text") - length(replace("ledger_events"."quantity_text", '.', ''))) <= 1
    AND (instr("ledger_events"."quantity_text", '.') = 0 OR instr("ledger_events"."quantity_text", '.') < length("ledger_events"."quantity_text"))
    AND (instr("ledger_events"."quantity_text", '.') = 0 OR length("ledger_events"."quantity_text") - instr("ledger_events"."quantity_text", '.') <= 18)
    AND length(replace("ledger_events"."quantity_text", '.', '')) <= 38
    AND (
      "ledger_events"."quantity_text" = '0'
      OR "ledger_events"."quantity_text" LIKE '0.%'
      OR substr("ledger_events"."quantity_text", 1, 1) GLOB '[1-9]'
    )) AND replace(replace("ledger_events"."quantity_text", '0', ''), '.', '') <> ''
        ) OR (
          "ledger_events"."event_type" = 'POSITION_SNAPSHOT'
          AND length("ledger_events"."quantity_text") BETWEEN 1 AND 39
    AND "ledger_events"."quantity_text" NOT GLOB '*[^0-9.]*'
    AND (length("ledger_events"."quantity_text") - length(replace("ledger_events"."quantity_text", '.', ''))) <= 1
    AND (instr("ledger_events"."quantity_text", '.') = 0 OR instr("ledger_events"."quantity_text", '.') < length("ledger_events"."quantity_text"))
    AND (instr("ledger_events"."quantity_text", '.') = 0 OR length("ledger_events"."quantity_text") - instr("ledger_events"."quantity_text", '.') <= 18)
    AND length(replace("ledger_events"."quantity_text", '.', '')) <= 38
    AND (
      "ledger_events"."quantity_text" = '0'
      OR "ledger_events"."quantity_text" LIKE '0.%'
      OR substr("ledger_events"."quantity_text", 1, 1) GLOB '[1-9]'
    )
          AND (length("ledger_events"."fees_text") BETWEEN 1 AND 39
    AND "ledger_events"."fees_text" NOT GLOB '*[^0-9.]*'
    AND (length("ledger_events"."fees_text") - length(replace("ledger_events"."fees_text", '.', ''))) <= 1
    AND (instr("ledger_events"."fees_text", '.') = 0 OR instr("ledger_events"."fees_text", '.') < length("ledger_events"."fees_text"))
    AND (instr("ledger_events"."fees_text", '.') = 0 OR length("ledger_events"."fees_text") - instr("ledger_events"."fees_text", '.') <= 18)
    AND length(replace("ledger_events"."fees_text", '.', '')) <= 38
    AND (
      "ledger_events"."fees_text" = '0'
      OR "ledger_events"."fees_text" LIKE '0.%'
      OR substr("ledger_events"."fees_text", 1, 1) GLOB '[1-9]'
    )) AND replace(replace("ledger_events"."fees_text", '0', ''), '.', '') = ''
          AND (
            replace(replace("ledger_events"."quantity_text", '0', ''), '.', '') <> ''
            OR (length("ledger_events"."unit_price_text") BETWEEN 1 AND 39
    AND "ledger_events"."unit_price_text" NOT GLOB '*[^0-9.]*'
    AND (length("ledger_events"."unit_price_text") - length(replace("ledger_events"."unit_price_text", '.', ''))) <= 1
    AND (instr("ledger_events"."unit_price_text", '.') = 0 OR instr("ledger_events"."unit_price_text", '.') < length("ledger_events"."unit_price_text"))
    AND (instr("ledger_events"."unit_price_text", '.') = 0 OR length("ledger_events"."unit_price_text") - instr("ledger_events"."unit_price_text", '.') <= 18)
    AND length(replace("ledger_events"."unit_price_text", '.', '')) <= 38
    AND (
      "ledger_events"."unit_price_text" = '0'
      OR "ledger_events"."unit_price_text" LIKE '0.%'
      OR substr("ledger_events"."unit_price_text", 1, 1) GLOB '[1-9]'
    )) AND replace(replace("ledger_events"."unit_price_text", '0', ''), '.', '') = ''
          )
        ))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ledger_events_asset_order_unique` ON `ledger_events` (`asset_id`,`event_order`);--> statement-breakpoint
CREATE INDEX `ledger_events_projection_idx` ON `ledger_events` (`asset_id`,`effective_at_ms`,`event_order`);--> statement-breakpoint
CREATE INDEX `ledger_events_import_batch_idx` ON `ledger_events` (`import_batch_id`);--> statement-breakpoint
CREATE TABLE `market_cache_entries` (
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
	CONSTRAINT "market_cache_entries_key_check" CHECK(length("market_cache_entries"."cache_key") = 64
    AND "market_cache_entries"."cache_key" = lower("market_cache_entries"."cache_key")
    AND "market_cache_entries"."cache_key" NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "market_cache_entries_provider_check" CHECK("market_cache_entries"."provider" IN ('YAHOO', 'FIXTURE')),
	CONSTRAINT "market_cache_entries_kind_check" CHECK("market_cache_entries"."data_kind" IN ('SEARCH', 'QUOTE', 'CHART', 'FUNDAMENTALS', 'DIVIDENDS', 'ANALYST_TARGETS', 'EARNINGS', 'NEWS', 'FX')),
	CONSTRAINT "market_cache_entries_symbol_check" CHECK(length("market_cache_entries"."provider_symbol") > 0 AND length("market_cache_entries"."provider_symbol") <= 32),
	CONSTRAINT "market_cache_entries_request_signature_check" CHECK(length("market_cache_entries"."request_signature") = 64
    AND "market_cache_entries"."request_signature" = lower("market_cache_entries"."request_signature")
    AND "market_cache_entries"."request_signature" NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "market_cache_entries_schema_version_check" CHECK("market_cache_entries"."schema_version" > 0),
	CONSTRAINT "market_cache_entries_payload_check" CHECK("market_cache_entries"."payload_json" IS NULL OR (length("market_cache_entries"."payload_json") <= 1048576 AND json_valid("market_cache_entries"."payload_json"))),
	CONSTRAINT "market_cache_entries_values_check" CHECK("market_cache_entries"."failure_count" >= 0
        AND "market_cache_entries"."updated_at_ms" >= 0
        AND ("market_cache_entries"."source_at_ms" IS NULL OR "market_cache_entries"."source_at_ms" >= 0)
        AND ("market_cache_entries"."fetched_at_ms" IS NULL OR "market_cache_entries"."fetched_at_ms" >= 0)
        AND ("market_cache_entries"."last_success_at_ms" IS NULL OR "market_cache_entries"."last_success_at_ms" >= 0)
        AND ("market_cache_entries"."fresh_until_ms" IS NULL OR "market_cache_entries"."fresh_until_ms" >= 0)
        AND ("market_cache_entries"."last_attempt_at_ms" IS NULL OR "market_cache_entries"."last_attempt_at_ms" >= 0)
        AND ("market_cache_entries"."stale_since_ms" IS NULL OR "market_cache_entries"."stale_since_ms" >= 0)
        AND ("market_cache_entries"."next_retry_at_ms" IS NULL OR "market_cache_entries"."next_retry_at_ms" >= 0)),
	CONSTRAINT "market_cache_entries_error_code_check" CHECK(("market_cache_entries"."last_error_code" IS NULL OR (length("market_cache_entries"."last_error_code") <= 100))),
	CONSTRAINT "market_cache_entries_error_message_check" CHECK(("market_cache_entries"."last_error_message" IS NULL OR (length("market_cache_entries"."last_error_message") <= 512)))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `market_cache_entries_tuple_unique` ON `market_cache_entries` (`provider`,`data_kind`,`provider_symbol`,`request_signature`,`schema_version`);--> statement-breakpoint
CREATE INDEX `market_cache_entries_kind_fresh_idx` ON `market_cache_entries` (`data_kind`,`fresh_until_ms`);--> statement-breakpoint
CREATE INDEX `market_cache_entries_asset_kind_idx` ON `market_cache_entries` (`asset_id`,`data_kind`);--> statement-breakpoint
CREATE INDEX `market_cache_entries_retry_idx` ON `market_cache_entries` (`next_retry_at_ms`);--> statement-breakpoint
CREATE TABLE `personal_targets` (
	`id` text PRIMARY KEY NOT NULL,
	`asset_id` text NOT NULL,
	`price_text` text NOT NULL,
	`currency` text NOT NULL,
	`target_at_ms` integer,
	`horizon` text,
	`status` text NOT NULL,
	`notes_markdown` text,
	`created_at_ms` integer NOT NULL,
	`updated_at_ms` integer NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE cascade ON DELETE restrict,
	CONSTRAINT "personal_targets_id_uuid_check" CHECK(length("personal_targets"."id") = 36
    AND "personal_targets"."id" = lower("personal_targets"."id")
    AND substr("personal_targets"."id", 9, 1) = '-'
    AND substr("personal_targets"."id", 14, 1) = '-'
    AND substr("personal_targets"."id", 19, 1) = '-'
    AND substr("personal_targets"."id", 24, 1) = '-'
    AND replace("personal_targets"."id", '-', '') NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "personal_targets_price_check" CHECK(length("personal_targets"."price_text") BETWEEN 1 AND 39
    AND "personal_targets"."price_text" NOT GLOB '*[^0-9.]*'
    AND (length("personal_targets"."price_text") - length(replace("personal_targets"."price_text", '.', ''))) <= 1
    AND (instr("personal_targets"."price_text", '.') = 0 OR instr("personal_targets"."price_text", '.') < length("personal_targets"."price_text"))
    AND (instr("personal_targets"."price_text", '.') = 0 OR length("personal_targets"."price_text") - instr("personal_targets"."price_text", '.') <= 18)
    AND length(replace("personal_targets"."price_text", '.', '')) <= 38
    AND (
      "personal_targets"."price_text" = '0'
      OR "personal_targets"."price_text" LIKE '0.%'
      OR substr("personal_targets"."price_text", 1, 1) GLOB '[1-9]'
    )),
	CONSTRAINT "personal_targets_currency_check" CHECK(length("personal_targets"."currency") = 3 AND "personal_targets"."currency" GLOB '[A-Z][A-Z][A-Z]'),
	CONSTRAINT "personal_targets_status_check" CHECK("personal_targets"."status" IN ('ACTIVE', 'MET', 'CANCELLED')),
	CONSTRAINT "personal_targets_horizon_check" CHECK(("personal_targets"."horizon" IS NULL OR (length("personal_targets"."horizon") <= 256))),
	CONSTRAINT "personal_targets_notes_check" CHECK(("personal_targets"."notes_markdown" IS NULL OR (length("personal_targets"."notes_markdown") <= 8192))),
	CONSTRAINT "personal_targets_timestamp_check" CHECK(("personal_targets"."target_at_ms" IS NULL OR "personal_targets"."target_at_ms" >= 0)
        AND "personal_targets"."created_at_ms" >= 0
        AND "personal_targets"."updated_at_ms" >= "personal_targets"."created_at_ms")
);
--> statement-breakpoint
CREATE INDEX `personal_targets_asset_status_target_idx` ON `personal_targets` (`asset_id`,`status`,`target_at_ms`);--> statement-breakpoint
CREATE INDEX `personal_targets_asset_created_idx` ON `personal_targets` (`asset_id`,`created_at_ms`);--> statement-breakpoint
CREATE TABLE `position_theses` (
	`id` text PRIMARY KEY NOT NULL,
	`asset_id` text NOT NULL,
	`entry_rationale_md` text,
	`fundamental_thesis_md` text,
	`technical_setup_md` text,
	`risks_md` text,
	`intended_holding_period` text,
	`exit_conditions_md` text,
	`invalidation_conditions_md` text,
	`review_at_ms` integer,
	`created_at_ms` integer NOT NULL,
	`updated_at_ms` integer NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE cascade ON DELETE restrict,
	CONSTRAINT "position_theses_id_uuid_check" CHECK(length("position_theses"."id") = 36
    AND "position_theses"."id" = lower("position_theses"."id")
    AND substr("position_theses"."id", 9, 1) = '-'
    AND substr("position_theses"."id", 14, 1) = '-'
    AND substr("position_theses"."id", 19, 1) = '-'
    AND substr("position_theses"."id", 24, 1) = '-'
    AND replace("position_theses"."id", '-', '') NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "position_theses_text_bounds_check" CHECK(("position_theses"."entry_rationale_md" IS NULL OR (length("position_theses"."entry_rationale_md") <= 8192))
        AND ("position_theses"."fundamental_thesis_md" IS NULL OR (length("position_theses"."fundamental_thesis_md") <= 8192))
        AND ("position_theses"."technical_setup_md" IS NULL OR (length("position_theses"."technical_setup_md") <= 8192))
        AND ("position_theses"."risks_md" IS NULL OR (length("position_theses"."risks_md") <= 8192))
        AND ("position_theses"."intended_holding_period" IS NULL OR (length("position_theses"."intended_holding_period") <= 256))
        AND ("position_theses"."exit_conditions_md" IS NULL OR (length("position_theses"."exit_conditions_md") <= 8192))
        AND ("position_theses"."invalidation_conditions_md" IS NULL OR (length("position_theses"."invalidation_conditions_md") <= 8192))),
	CONSTRAINT "position_theses_timestamp_check" CHECK(("position_theses"."review_at_ms" IS NULL OR "position_theses"."review_at_ms" >= 0)
        AND "position_theses"."created_at_ms" >= 0
        AND "position_theses"."updated_at_ms" >= "position_theses"."created_at_ms")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `position_theses_asset_unique` ON `position_theses` (`asset_id`);--> statement-breakpoint
CREATE TABLE `user_preferences` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`base_currency` text DEFAULT 'SGD' NOT NULL,
	`theme` text DEFAULT 'SYSTEM' NOT NULL,
	`timezone` text DEFAULT 'UTC' NOT NULL,
	`selected_refresh_seconds` integer DEFAULT 60 NOT NULL,
	`watchlist_refresh_seconds` integer DEFAULT 300 NOT NULL,
	`updated_at_ms` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "user_preferences_singleton_check" CHECK("user_preferences"."id" = 1),
	CONSTRAINT "user_preferences_currency_check" CHECK(length("user_preferences"."base_currency") = 3 AND "user_preferences"."base_currency" GLOB '[A-Z][A-Z][A-Z]'),
	CONSTRAINT "user_preferences_theme_check" CHECK("user_preferences"."theme" IN ('LIGHT', 'DARK', 'SYSTEM')),
	CONSTRAINT "user_preferences_timezone_check" CHECK(length("user_preferences"."timezone") > 0 AND length("user_preferences"."timezone") <= 64),
	CONSTRAINT "user_preferences_refresh_bounds_check" CHECK("user_preferences"."selected_refresh_seconds" BETWEEN 60 AND 3600
        AND "user_preferences"."watchlist_refresh_seconds" BETWEEN 300 AND 21600
        AND "user_preferences"."updated_at_ms" >= 0)
);
--> statement-breakpoint
INSERT OR IGNORE INTO `user_preferences` (
	`id`,
	`base_currency`,
	`theme`,
	`timezone`,
	`selected_refresh_seconds`,
	`watchlist_refresh_seconds`,
	`updated_at_ms`
) VALUES (1, 'SGD', 'SYSTEM', 'UTC', 60, 300, 0);
--> statement-breakpoint
CREATE TABLE `watchlist_memberships` (
	`id` text PRIMARY KEY NOT NULL,
	`asset_id` text NOT NULL,
	`sort_order` integer NOT NULL,
	`created_at_ms` integer NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE cascade ON DELETE restrict,
	CONSTRAINT "watchlist_memberships_id_uuid_check" CHECK(length("watchlist_memberships"."id") = 36
    AND "watchlist_memberships"."id" = lower("watchlist_memberships"."id")
    AND substr("watchlist_memberships"."id", 9, 1) = '-'
    AND substr("watchlist_memberships"."id", 14, 1) = '-'
    AND substr("watchlist_memberships"."id", 19, 1) = '-'
    AND substr("watchlist_memberships"."id", 24, 1) = '-'
    AND replace("watchlist_memberships"."id", '-', '') NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "watchlist_memberships_values_check" CHECK("watchlist_memberships"."sort_order" >= 0 AND "watchlist_memberships"."created_at_ms" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `watchlist_memberships_asset_unique` ON `watchlist_memberships` (`asset_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `watchlist_memberships_sort_order_unique` ON `watchlist_memberships` (`sort_order`);
