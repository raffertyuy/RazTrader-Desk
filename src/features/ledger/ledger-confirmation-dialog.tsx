"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

import styles from "./ledger.module.css";
import { toLedgerFailure } from "./use-ledger";

export interface LedgerConfirmationDialogProps {
  readonly open: boolean;
  readonly kind: "delete" | "reset";
  readonly eventOrder?: number;
  readonly busy?: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void | Promise<void>;
  readonly returnFocusRef?: RefObject<HTMLElement | null>;
}

export function LedgerConfirmationDialog({
  open,
  kind,
  eventOrder,
  busy = false,
  onCancel,
  onConfirm,
  returnFocusRef,
}: LedgerConfirmationDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const blocked = busy || submitting;

  useEffect(() => {
    if (!open) return;
    queueMicrotask(() => cancelRef.current?.focus());
  }, [open]);

  const cancel = () => {
    if (blocked) return;
    setError(null);
    onCancel();
  };

  const confirm = async () => {
    if (blocked || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm();
      setError(null);
    } catch (caught) {
      setError(
        toLedgerFailure(
          caught,
          kind === "delete"
            ? "The ledger event could not be deleted."
            : "The position snapshot could not be recorded.",
        ).message,
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const isDelete = kind === "delete";
  const title = isDelete ? "Delete ledger event?" : "Reset the position baseline?";
  const description = isDelete
    ? `Event ${eventOrder ?? ""} will be removed permanently. The server will reproject the complete remaining history and reject any invalid downstream sequence.`
    : "A position snapshot sets a new inventory baseline. It preserves every earlier event and recorded realized result and does not represent a trade or cash flow.";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) cancel();
      }}
      title={title}
      description={description}
      allowOutsideClose={false}
      closeLabel={isDelete ? "Close delete confirmation" : "Close reset confirmation"}
      onCloseAutoFocus={(focusEvent) => {
        focusEvent.preventDefault();
        returnFocusRef?.current?.focus();
      }}
      footer={
        <>
          <Button ref={cancelRef} disabled={blocked} onClick={cancel}>
            {isDelete ? "Keep event" : "Keep current baseline"}
          </Button>
          <Button variant="danger" disabled={blocked} onClick={() => void confirm()}>
            {submitting
              ? "Reprojecting ledger…"
              : isDelete
                ? "Delete event permanently"
                : "Confirm position reset"}
          </Button>
        </>
      }
    >
      <div className={styles.confirmationBody}>
        <p>
          {isDelete
            ? "No position value is edited directly; only the ordered event is removed after explicit confirmation."
            : "The resulting quantity, cost basis, average cost, and realized result come back from the server projection."}
        </p>
        {error === null ? null : <p role="alert">{error}</p>}
      </div>
    </Dialog>
  );
}
