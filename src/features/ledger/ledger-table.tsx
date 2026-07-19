"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DataTable,
  DataTableValue,
  type DataTableColumn,
  type DataTableStatus,
} from "@/components/ui/data-table";
import { LiveRegion } from "@/components/ui/feedback";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import type { AssetDto } from "@/lib/client/contracts/market-data";
import type { CurrentPositionDto, LedgerEventDto } from "@/lib/client/contracts/portfolio";
import { MarketDataTimestamp } from "@/features/market-data/provenance";
import { formatMoney, formatPrice, formatQuantity } from "@/lib/presentation/numbers";

import { LedgerAuditPanel } from "./ledger-audit-panel";
import { LedgerConfirmationDialog } from "./ledger-confirmation-dialog";
import { LedgerEventDrawer } from "./ledger-event-drawer";
import styles from "./ledger.module.css";
import type { LedgerController } from "./use-ledger";

export interface LedgerTableProps {
  readonly controller: LedgerController;
  readonly asset: AssetDto;
  readonly position: CurrentPositionDto;
  readonly onNavigate?: (href: string) => void;
}

function eventName(event: LedgerEventDto): string {
  return event.eventType.replaceAll("_", " ").toLowerCase();
}

function displayEventType(event: LedgerEventDto): string {
  return event.eventType.replaceAll("_", " ");
}

function eventPrice(event: LedgerEventDto): string {
  const price = event.averageUnitCost ?? event.unitPrice;
  return price === null
    ? "Not applicable"
    : `${formatPrice(price, { currency: event.currency })} ${event.currency}`;
}

const columns: readonly DataTableColumn<LedgerEventDto>[] = [
  {
    id: "order",
    header: "Order",
    rowHeader: true,
    pinned: "start",
    defaultWidth: 88,
    minWidth: 72,
    maxWidth: 120,
    resizable: true,
    cell: (event) => <strong>{event.stableOrder}</strong>,
  },
  {
    id: "event",
    header: "Event",
    defaultWidth: 140,
    minWidth: 110,
    maxWidth: 220,
    resizable: true,
    cell: (event) => <span className={styles.eventType}>{displayEventType(event)}</span>,
  },
  {
    id: "effectiveAt",
    header: "Effective at",
    defaultWidth: 210,
    minWidth: 170,
    maxWidth: 320,
    resizable: true,
    cell: (event) => <MarketDataTimestamp label="Effective time" value={event.effectiveAt} />,
  },
  {
    id: "quantity",
    header: "Quantity",
    align: "numeric",
    defaultWidth: 120,
    minWidth: 96,
    maxWidth: 180,
    resizable: true,
    cell: (event) => <DataTableValue value={formatQuantity(event.quantity)} />,
  },
  {
    id: "price",
    header: "Unit / average cost",
    align: "numeric",
    defaultWidth: 190,
    minWidth: 150,
    maxWidth: 280,
    resizable: true,
    cell: (event) => <DataTableValue value={eventPrice(event)} />,
  },
  {
    id: "fees",
    header: "Fees",
    align: "numeric",
    defaultWidth: 140,
    minWidth: 110,
    maxWidth: 220,
    resizable: true,
    cell: (event) => (
      <DataTableValue
        value={
          event.eventType === "POSITION_SNAPSHOT"
            ? "Not applicable"
            : `${formatMoney(event.fees)} ${event.currency}`
        }
      />
    ),
  },
  {
    id: "projectedQuantity",
    header: "Projected quantity",
    align: "numeric",
    defaultWidth: 150,
    minWidth: 120,
    maxWidth: 240,
    resizable: true,
    cell: (event) => <DataTableValue value={formatQuantity(event.audit.quantityAfter)} />,
  },
  {
    id: "projectedBasis",
    header: "Projected basis",
    align: "numeric",
    defaultWidth: 170,
    minWidth: 130,
    maxWidth: 260,
    resizable: true,
    cell: (event) => (
      <DataTableValue value={`${formatMoney(event.audit.costBasisAfter)} ${event.currency}`} />
    ),
  },
  {
    id: "realized",
    header: "Cumulative realized",
    align: "numeric",
    defaultWidth: 180,
    minWidth: 140,
    maxWidth: 280,
    resizable: true,
    cell: (event) => (
      <DataTableValue value={`${formatMoney(event.audit.realizedAfter)} ${event.currency}`} />
    ),
  },
  {
    id: "notes",
    header: "Notes",
    defaultWidth: 260,
    minWidth: 160,
    maxWidth: 520,
    resizable: true,
    cell: (event) =>
      event.noteMarkdown === null ? (
        <span className={styles.unavailable}>
          — <span className="sr-only">No note</span>
        </span>
      ) : (
        <div className={styles.tableNote} title={event.noteMarkdown}>
          <SafeMarkdown markdown={event.noteMarkdown} />
        </div>
      ),
  },
];

export function LedgerTable({ controller, asset, position, onNavigate }: LedgerTableProps) {
  const [editor, setEditor] = useState<{
    readonly mode: "create" | "edit";
    readonly event?: LedgerEventDto;
  } | null>(null);
  const [deleting, setDeleting] = useState<LedgerEventDto | null>(null);
  const [message, setMessage] = useState("");
  const recordButtonRef = useRef<HTMLButtonElement>(null);
  const editorReturnFocusRef = useRef<HTMLElement | null>(null);
  const deleteReturnFocusRef = useRef<HTMLElement | null>(null);

  const tableStatus: DataTableStatus = controller.isLoading
    ? { kind: "loading", label: "Loading ordered ledger audit…" }
    : controller.loadError !== null
      ? { kind: "error", message: controller.loadError, onRetry: () => void controller.reload() }
      : controller.events.length === 0
        ? {
            kind: "empty",
            message: "No ledger events remain. Record an event to establish a position.",
          }
        : { kind: "ready" };

  const openCreate = (button: HTMLButtonElement) => {
    editorReturnFocusRef.current = button;
    setEditor({ mode: "create" });
  };

  const openEdit = (event: LedgerEventDto, button: HTMLButtonElement) => {
    editorReturnFocusRef.current = button;
    setEditor({ mode: "edit", event });
  };

  const openDelete = (event: LedgerEventDto, button: HTMLButtonElement) => {
    deleteReturnFocusRef.current = button;
    setDeleting(event);
  };

  return (
    <section className={styles.ledgerRegion} aria-label="Ledger and audit">
      <LiveRegion message={message} />
      <header className={styles.ledgerHeader}>
        <div>
          <p className={styles.eyebrow}>Authoritative event history</p>
          <h2>Ledger and audit</h2>
          <p>
            Stable event order with server-projected balances after every entry.
            {controller.isRefreshing ? " Refreshing authoritative values…" : ""}
          </p>
        </div>
        <Button
          ref={recordButtonRef}
          variant="primary"
          disabled={controller.busy}
          onClick={(clickEvent) => openCreate(clickEvent.currentTarget)}
        >
          <Plus size={16} aria-hidden="true" />
          Record ledger event
        </Button>
      </header>

      {controller.refreshError === null ? null : (
        <div className={styles.refreshError} role="alert">
          <span>
            The last projected ledger remains visible. Refresh failed: {controller.refreshError}
          </span>
          <Button size="compact" onClick={() => void controller.reload()}>
            Try again
          </Button>
        </div>
      )}

      <DataTable
        caption="Ordered ledger audit"
        tableId="position-ledger"
        columns={columns}
        rows={controller.events}
        getRowKey={(event) => event.id}
        getRowLabel={(event) => `${eventName(event)} event ${event.stableOrder}`}
        status={tableStatus}
        scrollHint="Scroll horizontally or focus the table and use arrow keys for later audit fields; Order stays pinned left and Actions stay pinned right."
        renderRowActions={(event) => (
          <>
            <Button
              variant="quiet"
              size="compact"
              aria-label={`Edit ${eventName(event)} event ${event.stableOrder}`}
              disabled={controller.busy}
              onClick={(clickEvent) => openEdit(event, clickEvent.currentTarget)}
            >
              <Pencil size={15} aria-hidden="true" />
            </Button>
            <Button
              variant="quiet"
              size="compact"
              aria-label={`Delete ${eventName(event)} event ${event.stableOrder}`}
              disabled={controller.busy}
              onClick={(clickEvent) => openDelete(event, clickEvent.currentTarget)}
            >
              <Trash2 size={15} aria-hidden="true" />
            </Button>
          </>
        )}
      />

      {controller.events.length === 0 ? null : (
        <div className={styles.auditTrail} aria-label="Projected ledger audit values">
          {controller.events.map((event) => (
            <LedgerAuditPanel key={event.id} event={event} />
          ))}
        </div>
      )}

      {editor === null ? null : (
        <LedgerEventDrawer
          open
          mode={editor.mode}
          event={editor.event}
          asset={asset}
          position={position}
          eventCount={controller.events.length}
          controller={controller}
          returnFocusRef={editorReturnFocusRef}
          onOpenChange={(next) => {
            if (!next) setEditor(null);
          }}
          onCompleted={setMessage}
          onNavigate={onNavigate}
        />
      )}

      <LedgerConfirmationDialog
        open={deleting !== null}
        kind="delete"
        eventOrder={deleting?.stableOrder}
        busy={controller.busy}
        returnFocusRef={deleteReturnFocusRef}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting === null) return;
          await controller.remove(deleting.id);
          deleteReturnFocusRef.current = recordButtonRef.current;
          setDeleting(null);
          setMessage("Ledger event deleted and the affected history was reprojected.");
          queueMicrotask(() => recordButtonRef.current?.focus());
        }}
      />
    </section>
  );
}
