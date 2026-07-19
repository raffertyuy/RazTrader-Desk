"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";

import { DirtyNavigationProvider } from "@/components/workspace/dirty-navigation-provider";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Drawer } from "@/components/ui/drawer";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import type { AssetDto } from "@/lib/client/contracts/market-data";
import type {
  CurrentPositionDto,
  LedgerEventDto,
  LedgerEventType,
  LedgerMutationRequestDto,
} from "@/lib/client/contracts/portfolio";
import { formatMoney, formatQuantity } from "@/lib/presentation/numbers";

import styles from "./ledger.module.css";
import { toLedgerFailure, type LedgerController, type LedgerFailure } from "./use-ledger";

const decimalPattern = "(?:0|[1-9][0-9]*)(?:\\.[0-9]+)?";

interface LedgerForm {
  readonly eventType: LedgerEventType;
  readonly quantity: string;
  readonly unitPrice: string;
  readonly currency: string;
  readonly fees: string;
  readonly effectiveAt: string;
  readonly noteMarkdown: string;
  readonly resetConfirmed: boolean;
}

export interface LedgerEventDrawerProps {
  readonly open: boolean;
  readonly mode: "create" | "edit";
  readonly asset: AssetDto;
  readonly position: CurrentPositionDto;
  readonly event?: LedgerEventDto;
  readonly eventCount: number;
  readonly controller: LedgerController;
  readonly returnFocusRef?: RefObject<HTMLElement | null>;
  readonly onOpenChange: (open: boolean) => void;
  readonly onCompleted: (message: string) => void;
  readonly onNavigate?: (href: string) => void;
}

function localDateTime(instant: string): string {
  const date = new Date(instant);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function initialForm(
  mode: LedgerEventDrawerProps["mode"],
  asset: AssetDto,
  event: LedgerEventDto | undefined,
  eventCount: number,
): LedgerForm {
  if (mode === "edit" && event !== undefined) {
    return {
      eventType: event.eventType,
      quantity: event.quantity,
      unitPrice: event.averageUnitCost ?? event.unitPrice ?? "",
      currency: event.currency,
      fees: event.fees,
      effectiveAt: localDateTime(event.effectiveAt),
      noteMarkdown: event.noteMarkdown ?? "",
      resetConfirmed: event.eventType === "POSITION_SNAPSHOT" && eventCount > 1,
    };
  }

  return {
    eventType: "BUY",
    quantity: "",
    unitPrice: "",
    currency: asset.nativeCurrency,
    fees: "0",
    effectiveAt: "",
    noteMarkdown: "",
    resetConfirmed: false,
  };
}

function sameForm(left: LedgerForm, right: LedgerForm): boolean {
  return (
    left.eventType === right.eventType &&
    left.quantity === right.quantity &&
    left.unitPrice === right.unitPrice &&
    left.currency === right.currency &&
    left.fees === right.fees &&
    left.effectiveAt === right.effectiveAt &&
    left.noteMarkdown === right.noteMarkdown &&
    left.resetConfirmed === right.resetConfirmed
  );
}

function mutationInput(form: LedgerForm): LedgerMutationRequestDto {
  const common = {
    eventType: form.eventType,
    quantity: form.quantity,
    currency: form.currency.trim().toUpperCase(),
    effectiveAt: new Date(form.effectiveAt).toISOString(),
    noteMarkdown: form.noteMarkdown.trim() === "" ? null : form.noteMarkdown,
  };

  return form.eventType === "POSITION_SNAPSHOT"
    ? {
        ...common,
        eventType: "POSITION_SNAPSHOT",
        averageUnitCost: form.unitPrice,
        resetConfirmed: form.resetConfirmed,
      }
    : {
        ...common,
        eventType: form.eventType,
        unitPrice: form.unitPrice,
        fees: form.fees,
      };
}

export function LedgerEventDrawer({
  open,
  mode,
  asset,
  position,
  event,
  eventCount,
  controller,
  returnFocusRef,
  onOpenChange,
  onCompleted,
  onNavigate,
}: LedgerEventDrawerProps) {
  const baseline = useMemo(
    () => initialForm(mode, asset, event, eventCount),
    [asset, event, eventCount, mode],
  );
  const [form, setForm] = useState(baseline);
  const [failure, setFailure] = useState<LedgerFailure | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirtyPrompt, setDirtyPrompt] = useState(false);
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef(crypto.randomUUID());
  const quantityRef = useRef<HTMLInputElement>(null);
  const stayRef = useRef<HTMLButtonElement>(null);
  const dirty = !sameForm(form, baseline);
  const blocked = saving || controller.busy;
  const formId = `ledger-${mode}-form`;

  useEffect(() => {
    if (!open) return;
    queueMicrotask(() => quantityRef.current?.focus());
  }, [open]);

  useEffect(() => {
    if (!dirtyPrompt) return;
    queueMicrotask(() => stayRef.current?.focus());
  }, [dirtyPrompt]);

  const update = <Key extends keyof LedgerForm>(key: Key, value: LedgerForm[Key]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setFailure(null);
  };

  const finishClose = () => {
    onOpenChange(false);
  };

  const requestClose = () => {
    if (blocked) return;
    if (dirty) {
      setDirtyPrompt(true);
      return;
    }
    finishClose();
  };

  const stay = () => {
    setDirtyPrompt(false);
    queueMicrotask(() => quantityRef.current?.focus());
  };

  const discard = () => {
    setDirtyPrompt(false);
    finishClose();
  };

  const submit = async () => {
    if (blocked || submittingRef.current) return;
    submittingRef.current = true;
    setSaving(true);
    setFailure(null);
    try {
      const input = mutationInput(form);
      if (mode === "edit") {
        if (event === undefined) throw new Error("The ledger event is no longer available.");
        await controller.update(event.id, input);
        onCompleted("Ledger event updated and the affected history was reprojected.");
      } else {
        await controller.create(input, idempotencyKeyRef.current);
        onCompleted("Ledger event recorded and the affected history was reprojected.");
      }
      finishClose();
    } catch (caught) {
      setFailure(
        toLedgerFailure(
          caught,
          mode === "edit"
            ? "The ledger event could not be updated."
            : "The ledger event could not be recorded.",
        ),
      );
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  const reloadLatest = async () => {
    if (blocked) return;
    setSaving(true);
    try {
      await controller.reload();
      onCompleted("Latest ledger loaded; the unsaved draft was discarded.");
      finishClose();
    } catch (caught) {
      setFailure(toLedgerFailure(caught, "The latest ledger could not be loaded."));
    } finally {
      setSaving(false);
    }
  };

  const title = mode === "create" ? "Record ledger event" : "Edit ledger event";

  return (
    <DirtyNavigationProvider
      dirty={open && dirty}
      draftKind="ledger"
      focusTargetRef={quantityRef}
      onDiscard={() => onOpenChange(false)}
      onNavigate={(href) => {
        if (onNavigate !== undefined) {
          onNavigate(href);
          return;
        }
        window.location.assign(href);
      }}
    >
      <Drawer
        open={open}
        onOpenChange={(next) => {
          if (!next) requestClose();
        }}
        title={title}
        description="Exact decimal text is sent to the local server. Saving revalidates and reprojects the complete stable event sequence."
        closeLabel="Close ledger editor"
        modal={false}
        allowOutsideClose={!dirty}
        onCloseAutoFocus={(focusEvent) => {
          focusEvent.preventDefault();
          returnFocusRef?.current?.focus();
        }}
        footer={
          <>
            <Button disabled={blocked} onClick={requestClose}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form={formId} disabled={blocked}>
              {saving
                ? "Reprojecting ledger…"
                : mode === "create"
                  ? "Save ledger event"
                  : "Save ledger changes"}
            </Button>
          </>
        }
      >
        <div className={styles.drawerContext}>
          <strong>Current position context</strong>
          <span>
            {asset.displaySymbol} · {formatQuantity(position.quantity)} units ·{" "}
            {formatMoney(position.costBasis)} {position.currency} basis
          </span>
          <small>
            Current position is context only. Quantity, basis, and results are never edited here.
          </small>
        </div>

        <form
          id={formId}
          className={styles.editorForm}
          onSubmit={(submitEvent) => {
            submitEvent.preventDefault();
            void submit();
          }}
        >
          <Field label="Event type" htmlFor={`${formId}-type`}>
            <Select
              id={`${formId}-type`}
              value={form.eventType}
              disabled={blocked}
              onChange={(changeEvent) =>
                update("eventType", changeEvent.target.value as LedgerEventType)
              }
            >
              <option value="BUY">Buy</option>
              <option value="SELL">Sell</option>
              <option value="POSITION_SNAPSHOT">Position snapshot / reset</option>
            </Select>
          </Field>

          <div className={styles.editorColumns}>
            <Field label="Quantity" htmlFor={`${formId}-quantity`}>
              <Input
                ref={quantityRef}
                id={`${formId}-quantity`}
                required
                autoFocus
                inputMode="decimal"
                pattern={decimalPattern}
                value={form.quantity}
                disabled={blocked}
                onChange={(changeEvent) => update("quantity", changeEvent.target.value)}
              />
            </Field>
            <Field
              label={form.eventType === "POSITION_SNAPSHOT" ? "Average unit cost" : "Unit price"}
              htmlFor={`${formId}-unit-price`}
            >
              <Input
                id={`${formId}-unit-price`}
                required
                inputMode="decimal"
                pattern={decimalPattern}
                value={form.unitPrice}
                disabled={blocked}
                onChange={(changeEvent) => update("unitPrice", changeEvent.target.value)}
              />
            </Field>
          </div>

          {form.eventType === "POSITION_SNAPSHOT" ? null : (
            <Field label="Fees" htmlFor={`${formId}-fees`}>
              <Input
                id={`${formId}-fees`}
                required
                inputMode="decimal"
                pattern={decimalPattern}
                value={form.fees}
                disabled={blocked}
                onChange={(changeEvent) => update("fees", changeEvent.target.value)}
              />
            </Field>
          )}

          <div className={styles.editorColumns}>
            <Field label="Currency" htmlFor={`${formId}-currency`}>
              <Input
                id={`${formId}-currency`}
                required
                maxLength={3}
                pattern="[A-Za-z]{3}"
                value={form.currency}
                disabled={blocked}
                onChange={(changeEvent) => update("currency", changeEvent.target.value)}
              />
            </Field>
            <Field label="Effective date and time" htmlFor={`${formId}-effective-at`}>
              <Input
                id={`${formId}-effective-at`}
                required
                type="datetime-local"
                value={form.effectiveAt}
                disabled={blocked}
                onChange={(changeEvent) => update("effectiveAt", changeEvent.target.value)}
              />
            </Field>
          </div>

          <Field label="Notes (Markdown, optional)" htmlFor={`${formId}-notes`}>
            <Textarea
              id={`${formId}-notes`}
              rows={5}
              maxLength={8_192}
              value={form.noteMarkdown}
              disabled={blocked}
              onChange={(changeEvent) => update("noteMarkdown", changeEvent.target.value)}
            />
          </Field>

          {form.eventType === "POSITION_SNAPSHOT" && eventCount > 0 ? (
            <label className={styles.resetAcknowledgement}>
              <input
                type="checkbox"
                checked={form.resetConfirmed}
                disabled={blocked}
                onChange={(changeEvent) => update("resetConfirmed", changeEvent.target.checked)}
              />
              <span>
                I understand this snapshot resets the current inventory baseline and cost basis
                while preserving every prior event and recorded realized result.
              </span>
            </label>
          ) : null}

          {failure === null ? null : (
            <div className={styles.editorError} role="alert">
              <strong>{failure.conflict ? "Ledger changed" : "Ledger event rejected"}</strong>
              <p>{failure.message}</p>
              {failure.conflict ? (
                <div className={styles.inlineActions}>
                  <Button disabled={blocked} onClick={() => void reloadLatest()}>
                    Reload latest
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={blocked}
                    onClick={() => {
                      setFailure(null);
                      queueMicrotask(() => quantityRef.current?.focus());
                    }}
                  >
                    Keep editing
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </form>
      </Drawer>

      <Dialog
        open={dirtyPrompt}
        onOpenChange={(next) => {
          if (!next) stay();
        }}
        title="Discard unsaved ledger changes?"
        description="The complete local draft will be discarded. No ledger mutation has been sent."
        allowOutsideClose={false}
        closeLabel="Close discard confirmation"
        onCloseAutoFocus={(focusEvent) => {
          focusEvent.preventDefault();
          quantityRef.current?.focus();
        }}
        footer={
          <>
            <Button ref={stayRef} onClick={stay}>
              Stay
            </Button>
            <Button variant="danger" onClick={discard}>
              Discard and leave
            </Button>
          </>
        }
      >
        <p className={styles.confirmationBody}>
          Stay keeps every exact decimal, date, and note field in this editor.
        </p>
      </Dialog>
    </DirtyNavigationProvider>
  );
}
