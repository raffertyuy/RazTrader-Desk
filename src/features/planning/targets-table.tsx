"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { StatusBadge } from "@/components/ui/status-badge";
import type { TargetDto, TargetInputDto, TargetStatus } from "@/lib/client/contracts/planning";
import { formatPrice } from "@/lib/presentation/numbers";

import { DeleteTargetDialog, TargetEditorDrawer } from "./planning-editors";
import styles from "./planning.module.css";
import type { PositionPlanController } from "./use-position-plan";

function targetLabel(target: TargetDto): string {
  return `${formatPrice(target.value, { currency: target.currency })} ${target.currency}`;
}

function statusLabel(status: TargetStatus): string {
  if (status === "ACTIVE") return "Active";
  if (status === "MET") return "Met";
  return "Cancelled";
}

export function TargetsTable({
  plan,
  currency,
}: Readonly<{ plan: PositionPlanController; currency: string }>) {
  const addRef = useRef<HTMLButtonElement>(null);
  const editorReturnRef = useRef<HTMLButtonElement>(null);
  const deleteReturnRef = useRef<HTMLButtonElement>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<TargetDto | null>(null);
  const [deleting, setDeleting] = useState<TargetDto | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const targets = plan.targets ?? [];

  const startCreate = () => {
    editorReturnRef.current = addRef.current;
    setEditing(null);
    setError(null);
    setEditorOpen(true);
  };
  const startEdit = (target: TargetDto, button: HTMLButtonElement) => {
    editorReturnRef.current = button;
    setEditing(target);
    setError(null);
    setEditorOpen(true);
  };
  const save = (input: TargetInputDto, idempotencyKey: string) =>
    editing === null
      ? plan.createTarget(input, idempotencyKey)
      : plan.updateTarget(editing.id, input);

  const changeStatus = async (target: TargetDto, status: TargetStatus) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await plan.changeTargetStatus(target, status);
      setMessage(
        status === "ACTIVE"
          ? "Personal target reactivated."
          : status === "MET"
            ? "Personal target marked as met."
            : "Personal target cancelled.",
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The target could not be updated.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (deleting === null || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await plan.deleteTarget(deleting.id);
      setDeleting(null);
      setMessage("Personal target deleted.");
      window.setTimeout(() => addRef.current?.focus(), 0);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The target could not be deleted.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <section className={styles.panel} role="region" aria-label="Personal price targets">
      <header className={styles.header}>
        <div>
          <p className={styles.sourceLabel}>User-entered</p>
          <h2>Personal price targets</h2>
        </div>
        <Button
          ref={addRef}
          type="button"
          disabled={plan.targets === undefined}
          onClick={startCreate}
        >
          Add personal target
        </Button>
      </header>

      {plan.targetsLoading && plan.targets === undefined ? (
        <p className={styles.empty} role="status">
          Loading personal targets…
        </p>
      ) : plan.targetsError !== undefined && plan.targets === undefined ? (
        <div className={styles.error} role="alert">
          The personal targets could not be read.
          <Button type="button" onClick={() => void plan.reloadTargets()}>
            Try again
          </Button>
        </div>
      ) : targets.length === 0 ? (
        <p className={styles.empty}>No personal targets recorded.</p>
      ) : (
        <div className={styles.tableRegion} tabIndex={0} aria-label="Personal target table scroll">
          <table className={styles.targetsTable} aria-label="Personal price targets table">
            <thead>
              <tr>
                <th scope="col">Target</th>
                <th scope="col">Status</th>
                <th scope="col">Horizon / date</th>
                <th scope="col">Notes</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {targets.map((target) => {
                const label = targetLabel(target);
                return (
                  <tr key={target.id}>
                    <th className={styles.targetValue} scope="row">
                      {label}
                    </th>
                    <td>
                      <StatusBadge
                        tone={
                          target.status === "ACTIVE"
                            ? "positive"
                            : target.status === "MET"
                              ? "info"
                              : "neutral"
                        }
                      >
                        {statusLabel(target.status)}
                      </StatusBadge>
                    </td>
                    <td>
                      {target.horizon ?? "No horizon"}
                      <br />
                      {target.targetAt ?? "No target date"}
                    </td>
                    <td>
                      {target.notesMarkdown === null ? (
                        <span className={styles.empty}>No notes</span>
                      ) : (
                        <SafeMarkdown markdown={target.notesMarkdown} />
                      )}
                    </td>
                    <td>
                      <div className={styles.targetActions}>
                        <Button
                          type="button"
                          variant="quiet"
                          disabled={busy}
                          aria-label={`Edit personal target ${label}`}
                          onClick={(event) => startEdit(target, event.currentTarget)}
                        >
                          Edit
                        </Button>
                        {target.status === "ACTIVE" ? (
                          <>
                            <Button
                              type="button"
                              variant="quiet"
                              disabled={busy}
                              aria-label={`Mark personal target ${label} as met`}
                              onClick={() => void changeStatus(target, "MET")}
                            >
                              Mark met
                            </Button>
                            <Button
                              type="button"
                              variant="quiet"
                              disabled={busy}
                              aria-label={`Cancel personal target ${label}`}
                              onClick={() => void changeStatus(target, "CANCELLED")}
                            >
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <Button
                            type="button"
                            variant="quiet"
                            disabled={busy}
                            aria-label={`Reactivate personal target ${label}`}
                            onClick={() => void changeStatus(target, "ACTIVE")}
                          >
                            Reactivate
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="quiet"
                          disabled={busy}
                          aria-label={`Delete personal target ${label}`}
                          onClick={(event) => {
                            deleteReturnRef.current = event.currentTarget;
                            setDeleting(target);
                            setError(null);
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {message === "" ? null : (
        <p className={styles.status} role="status" aria-live="polite">
          {message}
        </p>
      )}
      {error === null ? null : (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {editorOpen ? (
        <TargetEditorDrawer
          open
          target={editing}
          currency={currency}
          returnFocusRef={editorReturnRef}
          onOpenChange={setEditorOpen}
          onSave={save}
          onReloadLatest={plan.reloadTargets}
        />
      ) : null}

      <DeleteTargetDialog
        target={deleting}
        open={deleting !== null}
        busy={busy}
        onKeep={() => {
          setDeleting(null);
          window.setTimeout(() => deleteReturnRef.current?.focus(), 0);
        }}
        onDelete={() => void confirmDelete()}
      />
    </section>
  );
}
