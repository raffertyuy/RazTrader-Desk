import { relations, sql, type SQL } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";

export const assetTypes = ["US_STOCK", "US_ETF", "SG_STOCK", "SG_ETF", "FOREX", "UNKNOWN"] as const;
export const metadataSources = ["USER", "INFERRED", "PROVIDER"] as const;
export const enrichmentStatuses = ["PENDING", "RESOLVED", "FAILED"] as const;
export const ledgerEventTypes = ["BUY", "SELL", "POSITION_SNAPSHOT"] as const;
export const ledgerSources = ["MANUAL", "CSV_IMPORT", "BACKUP_RESTORE"] as const;
export const importModes = ["ADD_NEW_ONLY", "RESET_MATCHING"] as const;
export const importStatuses = ["SUCCEEDED", "FAILED"] as const;
export const themePreferences = ["LIGHT", "DARK", "SYSTEM"] as const;
export const targetStatuses = ["ACTIVE", "MET", "CANCELLED"] as const;
export const marketDataKinds = [
  "SEARCH",
  "QUOTE",
  "CHART",
  "FUNDAMENTALS",
  "DIVIDENDS",
  "ANALYST_TARGETS",
  "EARNINGS",
  "NEWS",
  "FX",
] as const;
export const idempotencyStates = ["PENDING", "COMPLETED"] as const;
export const marketProviders = ["YAHOO", "IBKR", "FIXTURE"] as const;
export const canonicalAssetProviders = ["YAHOO", "FIXTURE"] as const;
export const providerBindingStatuses = ["RESOLVED", "AMBIGUOUS", "FAILED", "DISABLED"] as const;
export const providerIdentityConfidences = ["CONFIRMED", "PARTIAL"] as const;

function oneOf(column: AnySQLiteColumn, values: readonly string[]): SQL {
  const literals = values.map((value) => `'${value.replaceAll("'", "''")}'`).join(", ");
  return sql`${column} IN (${sql.raw(literals)})`;
}

function bounded(column: AnySQLiteColumn, maximum: number, allowEmpty = true): SQL {
  if (allowEmpty) {
    return sql`length(${column}) <= ${sql.raw(String(maximum))}`;
  }
  return sql`length(${column}) > 0 AND length(${column}) <= ${sql.raw(String(maximum))}`;
}

function nullableBounded(column: AnySQLiteColumn, maximum: number, allowEmpty = true): SQL {
  return sql`(${column} IS NULL OR (${bounded(column, maximum, allowEmpty)}))`;
}

function canonicalUuid(column: AnySQLiteColumn): SQL {
  return sql`length(${column}) = 36
    AND ${column} = lower(${column})
    AND substr(${column}, 9, 1) = '-'
    AND substr(${column}, 14, 1) = '-'
    AND substr(${column}, 19, 1) = '-'
    AND substr(${column}, 24, 1) = '-'
    AND replace(${column}, '-', '') NOT GLOB '*[^0-9a-f]*'`;
}

function currencyCode(column: AnySQLiteColumn): SQL {
  return sql`length(${column}) = 3 AND ${column} GLOB '[A-Z][A-Z][A-Z]'`;
}

function sha256Hex(column: AnySQLiteColumn): SQL {
  return sql`length(${column}) = 64
    AND ${column} = lower(${column})
    AND ${column} NOT GLOB '*[^0-9a-f]*'`;
}

/** SQLite-level lexical validation for the authoritative unsigned decimal representation. */
function decimalText(column: AnySQLiteColumn): SQL {
  return sql`length(${column}) BETWEEN 1 AND 39
    AND ${column} NOT GLOB '*[^0-9.]*'
    AND (length(${column}) - length(replace(${column}, '.', ''))) <= 1
    AND (instr(${column}, '.') = 0 OR instr(${column}, '.') < length(${column}))
    AND (instr(${column}, '.') = 0 OR length(${column}) - instr(${column}, '.') <= 18)
    AND length(replace(${column}, '.', '')) <= 38
    AND (
      ${column} = '0'
      OR ${column} LIKE '0.%'
      OR substr(${column}, 1, 1) GLOB '[1-9]'
    )`;
}

function positiveDecimalText(column: AnySQLiteColumn): SQL {
  return sql`(${decimalText(column)}) AND replace(replace(${column}, '0', ''), '.', '') <> ''`;
}

function zeroDecimalText(column: AnySQLiteColumn): SQL {
  return sql`(${decimalText(column)}) AND replace(replace(${column}, '0', ''), '.', '') = ''`;
}

export const assets = sqliteTable(
  "assets",
  {
    id: text("id").primaryKey(),
    displaySymbol: text("display_symbol").notNull(),
    providerSymbol: text("provider_symbol").notNull(),
    name: text("name"),
    assetType: text("asset_type", { enum: assetTypes }).notNull(),
    exchangeCode: text("exchange_code"),
    exchangeName: text("exchange_name"),
    exchangeTimezone: text("exchange_timezone"),
    nativeCurrency: text("native_currency").notNull(),
    provider: text("provider", { enum: canonicalAssetProviders }).notNull(),
    providerId: text("provider_id"),
    metadataSource: text("metadata_source", { enum: metadataSources }).notNull(),
    enrichmentStatus: text("enrichment_status", { enum: enrichmentStatuses }).notNull(),
    enrichmentErrorCode: text("enrichment_error_code"),
    createdAtMs: integer("created_at_ms").notNull(),
    updatedAtMs: integer("updated_at_ms").notNull(),
  },
  (table) => [
    uniqueIndex("assets_provider_symbol_unique").on(table.provider, table.providerSymbol),
    index("assets_display_symbol_idx").on(table.displaySymbol),
    index("assets_enrichment_status_updated_idx").on(table.enrichmentStatus, table.updatedAtMs),
    check("assets_id_uuid_check", canonicalUuid(table.id)),
    check("assets_display_symbol_check", bounded(table.displaySymbol, 32, false)),
    check(
      "assets_provider_symbol_check",
      sql`${bounded(table.providerSymbol, 32, false)}
        AND ${table.providerSymbol} = upper(${table.providerSymbol})
        AND ${table.providerSymbol} NOT GLOB '*[^A-Z0-9.^=_-]*'`,
    ),
    check("assets_name_length_check", nullableBounded(table.name, 256)),
    check("assets_type_check", oneOf(table.assetType, assetTypes)),
    check("assets_exchange_code_check", nullableBounded(table.exchangeCode, 32)),
    check("assets_exchange_name_check", nullableBounded(table.exchangeName, 128)),
    check("assets_exchange_timezone_check", nullableBounded(table.exchangeTimezone, 64, false)),
    check("assets_currency_check", currencyCode(table.nativeCurrency)),
    check("assets_provider_check", oneOf(table.provider, canonicalAssetProviders)),
    check("assets_provider_id_check", nullableBounded(table.providerId, 128)),
    check("assets_metadata_source_check", oneOf(table.metadataSource, metadataSources)),
    check("assets_enrichment_status_check", oneOf(table.enrichmentStatus, enrichmentStatuses)),
    check("assets_enrichment_error_code_check", nullableBounded(table.enrichmentErrorCode, 100)),
    check(
      "assets_timestamp_order_check",
      sql`${table.createdAtMs} >= 0 AND ${table.updatedAtMs} >= ${table.createdAtMs}`,
    ),
  ],
);

export const assetProviderBindings = sqliteTable(
  "asset_provider_bindings",
  {
    id: text("id").primaryKey(),
    assetId: text("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    provider: text("provider", { enum: marketProviders }).notNull(),
    providerSymbol: text("provider_symbol").notNull(),
    providerExternalId: text("provider_external_id"),
    exchangeCode: text("exchange_code"),
    currency: text("currency").notNull(),
    status: text("status", { enum: providerBindingStatuses }).notNull(),
    identityConfidence: text("identity_confidence", {
      enum: providerIdentityConfidences,
    }).notNull(),
    lastValidatedAtMs: integer("last_validated_at_ms"),
    lastFailureCode: text("last_failure_code"),
    createdAtMs: integer("created_at_ms").notNull(),
    updatedAtMs: integer("updated_at_ms").notNull(),
  },
  (table) => [
    uniqueIndex("asset_provider_bindings_asset_provider_unique").on(table.assetId, table.provider),
    uniqueIndex("asset_provider_bindings_external_unique").on(
      table.provider,
      table.providerExternalId,
    ),
    index("asset_provider_bindings_symbol_idx").on(
      table.provider,
      table.providerSymbol,
      table.exchangeCode,
      table.currency,
    ),
    check("asset_provider_bindings_id_uuid_check", canonicalUuid(table.id)),
    check("asset_provider_bindings_provider_check", oneOf(table.provider, marketProviders)),
    check(
      "asset_provider_bindings_symbol_check",
      sql`${bounded(table.providerSymbol, 32, false)}
        AND ${table.providerSymbol} = upper(${table.providerSymbol})
        AND ${table.providerSymbol} NOT GLOB '*[^A-Z0-9.^=_ -]*'`,
    ),
    check(
      "asset_provider_bindings_external_id_check",
      nullableBounded(table.providerExternalId, 128, false),
    ),
    check("asset_provider_bindings_exchange_check", nullableBounded(table.exchangeCode, 32, false)),
    check("asset_provider_bindings_currency_check", currencyCode(table.currency)),
    check("asset_provider_bindings_status_check", oneOf(table.status, providerBindingStatuses)),
    check(
      "asset_provider_bindings_confidence_check",
      oneOf(table.identityConfidence, providerIdentityConfidences),
    ),
    check(
      "asset_provider_bindings_failure_check",
      nullableBounded(table.lastFailureCode, 100, false),
    ),
    check(
      "asset_provider_bindings_timestamps_check",
      sql`${table.createdAtMs} >= 0
        AND ${table.updatedAtMs} >= ${table.createdAtMs}
        AND (${table.lastValidatedAtMs} IS NULL OR ${table.lastValidatedAtMs} >= 0)`,
    ),
  ],
);
export const importBatches = sqliteTable(
  "import_batches",
  {
    id: text("id").primaryKey(),
    originalFilename: text("original_filename"),
    contentSha256: text("content_sha256").notNull(),
    mode: text("mode", { enum: importModes }).notNull(),
    status: text("status", { enum: importStatuses }).notNull(),
    timezone: text("timezone").notNull(),
    startedAtMs: integer("started_at_ms").notNull(),
    completedAtMs: integer("completed_at_ms").notNull(),
    sharedBlankDateEffectiveAtMs: integer("shared_blank_date_effective_at_ms"),
    totalRows: integer("total_rows").notNull(),
    acceptedRows: integer("accepted_rows").notNull(),
    skippedRows: integer("skipped_rows").notNull(),
    resetRows: integer("reset_rows").notNull(),
    errorRows: integer("error_rows").notNull(),
    snapshotCount: integer("snapshot_count").notNull(),
    buyCount: integer("buy_count").notNull(),
    sellCount: integer("sell_count").notNull(),
    watchlistMembershipCount: integer("watchlist_membership_count").notNull(),
    warningCount: integer("warning_count").notNull(),
    nativeCostBasisJson: text("native_cost_basis_json"),
    safeErrorSummaryJson: text("safe_error_summary_json"),
    createdAtMs: integer("created_at_ms").notNull(),
  },
  (table) => [
    index("import_batches_digest_mode_completed_idx").on(
      table.contentSha256,
      table.mode,
      table.completedAtMs,
    ),
    index("import_batches_status_completed_idx").on(table.status, table.completedAtMs),
    check("import_batches_id_uuid_check", canonicalUuid(table.id)),
    check(
      "import_batches_filename_check",
      sql`${table.originalFilename} IS NULL OR (
        ${bounded(table.originalFilename, 255, false)}
        AND ${table.originalFilename} NOT LIKE '%/%'
        AND instr(${table.originalFilename}, char(92)) = 0
      )`,
    ),
    check("import_batches_digest_check", sha256Hex(table.contentSha256)),
    check("import_batches_mode_check", oneOf(table.mode, importModes)),
    check("import_batches_status_check", oneOf(table.status, importStatuses)),
    check("import_batches_timezone_check", bounded(table.timezone, 64, false)),
    check(
      "import_batches_timestamp_order_check",
      sql`${table.startedAtMs} >= 0
        AND ${table.completedAtMs} >= ${table.startedAtMs}
        AND (${table.sharedBlankDateEffectiveAtMs} IS NULL OR ${table.sharedBlankDateEffectiveAtMs} >= 0)
        AND ${table.createdAtMs} >= 0`,
    ),
    check(
      "import_batches_counts_check",
      sql`${table.totalRows} BETWEEN 0 AND 1000
        AND ${table.acceptedRows} BETWEEN 0 AND 1000
        AND ${table.skippedRows} BETWEEN 0 AND 1000
        AND ${table.resetRows} BETWEEN 0 AND 1000
        AND ${table.errorRows} BETWEEN 0 AND 1000
        AND ${table.snapshotCount} BETWEEN 0 AND 1000
        AND ${table.buyCount} = 0
        AND ${table.sellCount} = 0
        AND ${table.watchlistMembershipCount} BETWEEN 0 AND 1000
        AND ${table.warningCount} BETWEEN 0 AND 1000
        AND ${table.acceptedRows} + ${table.skippedRows} + ${table.errorRows} <= ${table.totalRows}
        AND ${table.snapshotCount} <= ${table.acceptedRows}`,
    ),
    check(
      "import_batches_native_summary_check",
      sql`${table.nativeCostBasisJson} IS NULL OR (length(${table.nativeCostBasisJson}) <= 65536 AND json_valid(${table.nativeCostBasisJson}))`,
    ),
    check(
      "import_batches_error_summary_check",
      sql`${table.safeErrorSummaryJson} IS NULL OR (length(${table.safeErrorSummaryJson}) <= 65536 AND json_valid(${table.safeErrorSummaryJson}))`,
    ),
  ],
);

export const watchlistMemberships = sqliteTable(
  "watchlist_memberships",
  {
    id: text("id").primaryKey(),
    assetId: text("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "restrict", onUpdate: "cascade" }),
    sortOrder: integer("sort_order").notNull(),
    createdAtMs: integer("created_at_ms").notNull(),
  },
  (table) => [
    uniqueIndex("watchlist_memberships_asset_unique").on(table.assetId),
    uniqueIndex("watchlist_memberships_sort_order_unique").on(table.sortOrder),
    check("watchlist_memberships_id_uuid_check", canonicalUuid(table.id)),
    check(
      "watchlist_memberships_values_check",
      sql`${table.sortOrder} >= 0 AND ${table.createdAtMs} >= 0`,
    ),
  ],
);

export const ledgerEvents = sqliteTable(
  "ledger_events",
  {
    id: text("id").primaryKey(),
    assetId: text("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "restrict", onUpdate: "cascade" }),
    eventType: text("event_type", { enum: ledgerEventTypes }).notNull(),
    eventOrder: integer("event_order").notNull(),
    effectiveAtMs: integer("effective_at_ms").notNull(),
    quantityText: text("quantity_text").notNull(),
    unitPriceText: text("unit_price_text").notNull(),
    currency: text("currency").notNull(),
    feesText: text("fees_text").notNull(),
    notesMarkdown: text("notes_markdown"),
    source: text("source", { enum: ledgerSources }).notNull(),
    importBatchId: text("import_batch_id").references(() => importBatches.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
    createdAtMs: integer("created_at_ms").notNull(),
    updatedAtMs: integer("updated_at_ms").notNull(),
  },
  (table) => [
    uniqueIndex("ledger_events_asset_order_unique").on(table.assetId, table.eventOrder),
    index("ledger_events_projection_idx").on(table.assetId, table.effectiveAtMs, table.eventOrder),
    index("ledger_events_import_batch_idx").on(table.importBatchId),
    check("ledger_events_id_uuid_check", canonicalUuid(table.id)),
    check("ledger_events_type_check", oneOf(table.eventType, ledgerEventTypes)),
    check(
      "ledger_events_order_timestamp_check",
      sql`${table.eventOrder} > 0
        AND ${table.effectiveAtMs} >= 0
        AND ${table.createdAtMs} >= 0
        AND ${table.updatedAtMs} >= ${table.createdAtMs}`,
    ),
    check("ledger_events_quantity_decimal_check", decimalText(table.quantityText)),
    check("ledger_events_unit_price_decimal_check", decimalText(table.unitPriceText)),
    check("ledger_events_fees_decimal_check", decimalText(table.feesText)),
    check("ledger_events_currency_check", currencyCode(table.currency)),
    check("ledger_events_notes_check", nullableBounded(table.notesMarkdown, 8192)),
    check("ledger_events_source_check", oneOf(table.source, ledgerSources)),
    check(
      "ledger_events_type_values_check",
      sql`(
          ${table.eventType} IN ('BUY', 'SELL')
          AND ${positiveDecimalText(table.quantityText)}
        ) OR (
          ${table.eventType} = 'POSITION_SNAPSHOT'
          AND ${decimalText(table.quantityText)}
          AND ${zeroDecimalText(table.feesText)}
          AND (
            replace(replace(${table.quantityText}, '0', ''), '.', '') <> ''
            OR ${zeroDecimalText(table.unitPriceText)}
          )
        )`,
    ),
  ],
);

export const positionTheses = sqliteTable(
  "position_theses",
  {
    id: text("id").primaryKey(),
    assetId: text("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "restrict", onUpdate: "cascade" }),
    entryRationaleMd: text("entry_rationale_md"),
    fundamentalThesisMd: text("fundamental_thesis_md"),
    technicalSetupMd: text("technical_setup_md"),
    risksMd: text("risks_md"),
    intendedHoldingPeriod: text("intended_holding_period"),
    exitConditionsMd: text("exit_conditions_md"),
    invalidationConditionsMd: text("invalidation_conditions_md"),
    reviewAtMs: integer("review_at_ms"),
    createdAtMs: integer("created_at_ms").notNull(),
    updatedAtMs: integer("updated_at_ms").notNull(),
  },
  (table) => [
    uniqueIndex("position_theses_asset_unique").on(table.assetId),
    check("position_theses_id_uuid_check", canonicalUuid(table.id)),
    check(
      "position_theses_text_bounds_check",
      sql`${nullableBounded(table.entryRationaleMd, 8192)}
        AND ${nullableBounded(table.fundamentalThesisMd, 8192)}
        AND ${nullableBounded(table.technicalSetupMd, 8192)}
        AND ${nullableBounded(table.risksMd, 8192)}
        AND ${nullableBounded(table.intendedHoldingPeriod, 256)}
        AND ${nullableBounded(table.exitConditionsMd, 8192)}
        AND ${nullableBounded(table.invalidationConditionsMd, 8192)}`,
    ),
    check(
      "position_theses_timestamp_check",
      sql`(${table.reviewAtMs} IS NULL OR ${table.reviewAtMs} >= 0)
        AND ${table.createdAtMs} >= 0
        AND ${table.updatedAtMs} >= ${table.createdAtMs}`,
    ),
  ],
);

export const personalTargets = sqliteTable(
  "personal_targets",
  {
    id: text("id").primaryKey(),
    assetId: text("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "restrict", onUpdate: "cascade" }),
    priceText: text("price_text").notNull(),
    currency: text("currency").notNull(),
    targetAtMs: integer("target_at_ms"),
    horizon: text("horizon"),
    status: text("status", { enum: targetStatuses }).notNull(),
    notesMarkdown: text("notes_markdown"),
    createdAtMs: integer("created_at_ms").notNull(),
    updatedAtMs: integer("updated_at_ms").notNull(),
  },
  (table) => [
    index("personal_targets_asset_status_target_idx").on(
      table.assetId,
      table.status,
      table.targetAtMs,
    ),
    index("personal_targets_asset_created_idx").on(table.assetId, table.createdAtMs),
    check("personal_targets_id_uuid_check", canonicalUuid(table.id)),
    check("personal_targets_price_check", decimalText(table.priceText)),
    check("personal_targets_currency_check", currencyCode(table.currency)),
    check("personal_targets_status_check", oneOf(table.status, targetStatuses)),
    check("personal_targets_horizon_check", nullableBounded(table.horizon, 256)),
    check("personal_targets_notes_check", nullableBounded(table.notesMarkdown, 8192)),
    check(
      "personal_targets_timestamp_check",
      sql`(${table.targetAtMs} IS NULL OR ${table.targetAtMs} >= 0)
        AND ${table.createdAtMs} >= 0
        AND ${table.updatedAtMs} >= ${table.createdAtMs}`,
    ),
  ],
);

export const userPreferences = sqliteTable(
  "user_preferences",
  {
    id: integer("id").primaryKey().default(1),
    baseCurrency: text("base_currency").notNull().default("SGD"),
    theme: text("theme", { enum: themePreferences }).notNull().default("SYSTEM"),
    timezone: text("timezone").notNull().default("UTC"),
    selectedRefreshSeconds: integer("selected_refresh_seconds").notNull().default(60),
    watchlistRefreshSeconds: integer("watchlist_refresh_seconds").notNull().default(300),
    updatedAtMs: integer("updated_at_ms").notNull().default(0),
  },
  (table) => [
    check("user_preferences_singleton_check", sql`${table.id} = 1`),
    check("user_preferences_currency_check", currencyCode(table.baseCurrency)),
    check("user_preferences_theme_check", oneOf(table.theme, themePreferences)),
    check("user_preferences_timezone_check", bounded(table.timezone, 64, false)),
    check(
      "user_preferences_refresh_bounds_check",
      sql`${table.selectedRefreshSeconds} BETWEEN 60 AND 3600
        AND ${table.watchlistRefreshSeconds} BETWEEN 300 AND 21600
        AND ${table.updatedAtMs} >= 0`,
    ),
  ],
);

export const marketCacheEntries = sqliteTable(
  "market_cache_entries",
  {
    cacheKey: text("cache_key").primaryKey(),
    provider: text("provider", { enum: marketProviders }).notNull(),
    dataKind: text("data_kind", { enum: marketDataKinds }).notNull(),
    providerSymbol: text("provider_symbol").notNull(),
    requestSignature: text("request_signature").notNull(),
    schemaVersion: integer("schema_version").notNull(),
    assetId: text("asset_id").references(() => assets.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    payloadJson: text("payload_json"),
    sourceAtMs: integer("source_at_ms"),
    fetchedAtMs: integer("fetched_at_ms"),
    lastSuccessAtMs: integer("last_success_at_ms"),
    freshUntilMs: integer("fresh_until_ms"),
    lastAttemptAtMs: integer("last_attempt_at_ms"),
    staleSinceMs: integer("stale_since_ms"),
    failureCount: integer("failure_count").notNull().default(0),
    nextRetryAtMs: integer("next_retry_at_ms"),
    lastErrorCode: text("last_error_code"),
    lastErrorMessage: text("last_error_message"),
    updatedAtMs: integer("updated_at_ms").notNull(),
  },
  (table) => [
    uniqueIndex("market_cache_entries_tuple_unique").on(
      table.provider,
      table.dataKind,
      table.providerSymbol,
      table.requestSignature,
      table.schemaVersion,
    ),
    index("market_cache_entries_kind_fresh_idx").on(table.dataKind, table.freshUntilMs),
    index("market_cache_entries_asset_kind_idx").on(table.assetId, table.dataKind),
    index("market_cache_entries_retry_idx").on(table.nextRetryAtMs),
    check("market_cache_entries_key_check", sha256Hex(table.cacheKey)),
    check("market_cache_entries_provider_check", oneOf(table.provider, marketProviders)),
    check("market_cache_entries_kind_check", oneOf(table.dataKind, marketDataKinds)),
    check("market_cache_entries_symbol_check", bounded(table.providerSymbol, 32, false)),
    check("market_cache_entries_request_signature_check", sha256Hex(table.requestSignature)),
    check("market_cache_entries_schema_version_check", sql`${table.schemaVersion} > 0`),
    check(
      "market_cache_entries_payload_check",
      sql`${table.payloadJson} IS NULL OR (length(${table.payloadJson}) <= 1048576 AND json_valid(${table.payloadJson}))`,
    ),
    check(
      "market_cache_entries_values_check",
      sql`${table.failureCount} >= 0
        AND ${table.updatedAtMs} >= 0
        AND (${table.sourceAtMs} IS NULL OR ${table.sourceAtMs} >= 0)
        AND (${table.fetchedAtMs} IS NULL OR ${table.fetchedAtMs} >= 0)
        AND (${table.lastSuccessAtMs} IS NULL OR ${table.lastSuccessAtMs} >= 0)
        AND (${table.freshUntilMs} IS NULL OR ${table.freshUntilMs} >= 0)
        AND (${table.lastAttemptAtMs} IS NULL OR ${table.lastAttemptAtMs} >= 0)
        AND (${table.staleSinceMs} IS NULL OR ${table.staleSinceMs} >= 0)
        AND (${table.nextRetryAtMs} IS NULL OR ${table.nextRetryAtMs} >= 0)`,
    ),
    check("market_cache_entries_error_code_check", nullableBounded(table.lastErrorCode, 100)),
    check("market_cache_entries_error_message_check", nullableBounded(table.lastErrorMessage, 512)),
  ],
);

export const idempotencyRecords = sqliteTable(
  "idempotency_records",
  {
    scope: text("scope").notNull(),
    keyHash: text("key_hash").notNull(),
    requestHash: text("request_hash").notNull(),
    state: text("state", { enum: idempotencyStates }).notNull(),
    statusCode: integer("status_code"),
    responseJson: text("response_json"),
    createdAtMs: integer("created_at_ms").notNull(),
    expiresAtMs: integer("expires_at_ms").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.scope, table.keyHash],
      name: "idempotency_records_scope_key_pk",
    }),
    index("idempotency_records_expires_idx").on(table.expiresAtMs),
    check("idempotency_records_scope_check", bounded(table.scope, 100, false)),
    check("idempotency_records_key_hash_check", sha256Hex(table.keyHash)),
    check("idempotency_records_request_hash_check", sha256Hex(table.requestHash)),
    check("idempotency_records_state_check", oneOf(table.state, idempotencyStates)),
    check(
      "idempotency_records_expiry_check",
      sql`${table.createdAtMs} >= 0
        AND ${table.expiresAtMs} > ${table.createdAtMs}
        AND ${table.expiresAtMs} - ${table.createdAtMs} <= 86400000`,
    ),
    check(
      "idempotency_records_response_check",
      sql`(
          ${table.state} = 'PENDING'
          AND ${table.statusCode} IS NULL
          AND ${table.responseJson} IS NULL
        ) OR (
          ${table.state} = 'COMPLETED'
          AND ${table.statusCode} BETWEEN 200 AND 299
          AND ${table.responseJson} IS NOT NULL
          AND length(CAST(${table.responseJson} AS BLOB)) <= 262144
          AND json_valid(${table.responseJson})
        )`,
    ),
  ],
);

export const assetsRelations = relations(assets, ({ many, one }) => ({
  watchlistMembership: one(watchlistMemberships),
  ledgerEvents: many(ledgerEvents),
  thesis: one(positionTheses),
  personalTargets: many(personalTargets),
  marketCacheEntries: many(marketCacheEntries),
}));

export const importBatchesRelations = relations(importBatches, ({ many }) => ({
  ledgerEvents: many(ledgerEvents),
}));

export const watchlistMembershipsRelations = relations(watchlistMemberships, ({ one }) => ({
  asset: one(assets, { fields: [watchlistMemberships.assetId], references: [assets.id] }),
}));

export const ledgerEventsRelations = relations(ledgerEvents, ({ one }) => ({
  asset: one(assets, { fields: [ledgerEvents.assetId], references: [assets.id] }),
  importBatch: one(importBatches, {
    fields: [ledgerEvents.importBatchId],
    references: [importBatches.id],
  }),
}));

export const positionThesesRelations = relations(positionTheses, ({ one }) => ({
  asset: one(assets, { fields: [positionTheses.assetId], references: [assets.id] }),
}));

export const personalTargetsRelations = relations(personalTargets, ({ one }) => ({
  asset: one(assets, { fields: [personalTargets.assetId], references: [assets.id] }),
}));

export const marketCacheEntriesRelations = relations(marketCacheEntries, ({ one }) => ({
  asset: one(assets, { fields: [marketCacheEntries.assetId], references: [assets.id] }),
}));

export const databaseSchema = {
  assets,
  assetsRelations,
  idempotencyRecords,
  importBatches,
  importBatchesRelations,
  ledgerEvents,
  ledgerEventsRelations,
  marketCacheEntries,
  marketCacheEntriesRelations,
  personalTargets,
  personalTargetsRelations,
  positionTheses,
  positionThesesRelations,
  userPreferences,
  watchlistMemberships,
  watchlistMembershipsRelations,
};

export type AssetRow = typeof assets.$inferSelect;
export type NewAssetRow = typeof assets.$inferInsert;
export type ImportBatchRow = typeof importBatches.$inferSelect;
export type LedgerEventRow = typeof ledgerEvents.$inferSelect;
export type MarketCacheEntryRow = typeof marketCacheEntries.$inferSelect;
export type PersonalTargetRow = typeof personalTargets.$inferSelect;
export type PositionThesisRow = typeof positionTheses.$inferSelect;
export type UserPreferencesRow = typeof userPreferences.$inferSelect;
export type WatchlistMembershipRow = typeof watchlistMemberships.$inferSelect;
