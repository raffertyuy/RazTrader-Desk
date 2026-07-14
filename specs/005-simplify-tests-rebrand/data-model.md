# Data Model: Lean Tests and RazTrader Desk Rebrand

## Persistent Data

No persistent entity, field, relationship, lifecycle, database filename, migration, backup schema, AI-context schema, browser-storage key, or cache namespace changes.

The feature deliberately distinguishes visible product identity from compatibility identity. Existing user data remains discoverable and portable under the same identifiers.

## Repository-Scoped Inventories

These are transient delivery inventories, not application data:

| Inventory     | Required attributes                                                                    | Lifecycle                                            |
| ------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Retained test | File, protected invariant or major journey, owning layer, deterministic/offline status | Reviewed during pruning and recorded in verification |
| Removed test  | File, former guarantee, replacement evidence or documented manual risk                 | Deleted after ownership review                       |
| Brand surface | File, visible display value, compatibility-sensitive flag                              | Updated only when not compatibility-sensitive        |

## Compatibility Identifier Set

The following categories remain byte-for-byte stable:

- SQLite database filename and database URL examples;
- backup and AI-context schema discriminators;
- theme/navigation browser-storage keys;
- database/composition process singleton symbols;
- backup and safety-copy filename prefixes;
- legacy service-worker, cache, and installed-app cleanup identifiers;
- completed historical feature artifacts.
