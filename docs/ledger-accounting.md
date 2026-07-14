# Ledger Accounting

## Authority and scope

`ledger_events` is the single source of portfolio inventory and realized profit/loss. Raz
Trader does not store an editable current-position row and does not perform tax-lot, FIFO/LIFO,
wash-sale, short-sale, dividend-cash, tax, options, or brokerage accounting.

The pure projector in `src/domain/accounting/ledger-projector.ts` is used for reads, mutation
trials, import/restore validation, and tests. UI, routes, repositories, and provider code must
not reimplement its formulas.

## Event order

Events for one asset and one native currency are sorted by:

```text
(effectiveAt ASC, eventOrder ASC)
```

`eventOrder` is a stable positive insertion key unique per asset. Editing an effective time does
not change that secondary key. Identical timestamps are therefore deterministic. Every create,
edit, delete, or backdated mutation builds a complete trial projection before committing; an
invalid later oversell rejects the entire mutation.

## Decimal rules

Quantity, unit price, snapshot average cost, and fees enter as canonical unsigned decimal
strings with at most 38 significant and 18 fractional digits. Calculations use 50 significant
digits and round-half-even. Canonical output removes exponent notation, trailing fractional
zeroes, and negative zero.

Rounding is display-only. Currency formatting such as `110.00` does not change the stored or
projected value `110`, and a recurring average is not truncated before a later sale.

## State

For each event the projector carries:

- quantity `Q`;
- total cost basis `B`;
- realized profit/loss `R`; and
- average cost `A = B / Q` when `Q > 0`, otherwise `0`.

It also emits an audit entry with before/after quantity, basis, average, realized change, sold
basis, and net proceeds.

Every API ledger event includes those calculated values under `audit` as canonical decimal
strings: quantity, cost-basis, and average-cost state before/after the event; signed quantity
and basis changes; realized change and cumulative realized result; and sell proceeds/sold basis
when applicable. The Portfolio ledger history presents the event's entered values separately
from a labeled **Calculated running audit**. Running quantity, basis, average cost, and
cumulative realized result appear after every event; proceeds, sold basis, and realized delta
appear only for a sell. The audit display keeps the full calculated decimal string and appends
the native currency rather than rounding it back into ledger truth.

## Event formulas

### Position snapshot

For snapshot quantity `q` and supplied average cost `p`:

```text
Q' = q
B' = q * p
R' = R
```

A snapshot establishes or resets inventory. It is not a purchase or sale, has no proceeds or
cash flow, requires fees `0`, and does not erase prior history or cumulative realized result. A
zero-quantity snapshot must use average cost `0`.

### Buy

For buy quantity `q`, unit price `p`, and fees `f`:

```text
acquired basis = q * p + f
Q' = Q + q
B' = B + acquired basis
R' = R
A' = B' / Q'
```

Buy fees increase basis. Quantity must be greater than zero.

### Sell

First reject `q > Q`; short inventory is unsupported. Then:

```text
A = B / Q
sold basis = B                         when q = Q
             B * q / Q                 otherwise
net proceeds = q * p - f
realized change = net proceeds - sold basis

Q' = Q - q
B' = 0                                 when Q' = 0
     B - sold basis                    otherwise
R' = R + realized change
```

Sell fees reduce net proceeds. The full-position special case assigns all remaining basis to
the sale and then normalizes basis to zero, avoiding division residue. A partial sale leaves the
weighted average unchanged at full internal precision.

## Unrealized result

Given current market price `P`:

```text
market value = Q * P
unrealized P/L = market value - B
unrealized percentage = unrealized P/L / B * 100   when B != 0
```

Current price comes from optional provider data and is not written into the ledger. If no valid
quote exists, market value and unrealized result are unavailable, not zero. Realized result is
ledger-derived and remains available without Yahoo.

## Exact regression

The required sequence demonstrates weighted average, sale basis, snapshot reset, and realized
retention.

### 1. Initialize 100 at 10.00

```text
POSITION_SNAPSHOT 100 @ 10.00
quantity = 100
basis = 1,000.00
average = 10.00
realized = 0.00
```

### 2. Buy 50 at 14.00

```text
buy basis = 50 * 14.00 = 700.00
quantity = 150
basis = 1,700.00
average = 11.333333333333... (not rounded in storage)
realized = 0.00
```

### 3. Sell 30 at 15.00

```text
sold basis = 1,700 * 30 / 150 = 340.00
net proceeds = 30 * 15.00 = 450.00
realized change = 450.00 - 340.00 = 110.00
quantity = 120
basis = 1,360.00
average = 1,360 / 120 = 11.333333333333...
realized = 110.00
```

### 4. Reset to 80 at 12.50

```text
POSITION_SNAPSHOT 80 @ 12.50
quantity = 80
basis = 1,000.00
average = 12.50
realized = 110.00 (unchanged)
```

### 5. Buy 20 at 10.00

```text
quantity = 100
basis = 1,200.00
average = 12.00
realized = 110.00
```

At a current price of 13.00:

```text
market value = 100 * 13.00 = 1,300.00
unrealized P/L = 1,300.00 - 1,200.00 = 100.00
```

The automated regression is `tests/unit/accounting/accounting-regression.test.ts`.

## Multi-currency rules

Every asset ledger uses its native transaction currency, and repository/domain checks reject a
different event currency. Native subtotals group basis, market value, realized, unrealized, and
daily movement by currency.

Only after selecting a sourced direct or disclosed inverse FX rate may the app produce a base
aggregate. If any currency lacks a valid conversion, every native subtotal remains visible and
the base aggregate is explicitly incomplete/null. Unlike currencies are never directly added.

## Mutation safety and auditability

- Event inputs are validated before arithmetic and before SQL.
- All affected events are reprojected in memory before write.
- The repository mutation and post-write invariant check occur in one immediate transaction.
- Oversells, invalid decimals/currency, duplicate IDs/order, mixed assets, or invalid backdated
  consequences roll back without changing the position.
- Snapshot/reset dialogs state that history and realized result remain.
- Import uses snapshots only, with source `CSV_IMPORT` and a linked provenance batch.
- Backup restore reprojects every asset before commit.

Notes are user-authored Markdown and do not affect calculations. Provider quotes, analyst
targets, and AI-generated material are never ledger events.
