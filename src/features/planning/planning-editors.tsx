"use client";

import { useMemo, useRef, useState, type FormEvent, type RefObject } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Drawer } from "@/components/ui/drawer";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { DirtyNavigationProvider } from "@/components/workspace/dirty-navigation-provider";
import type {
  TargetDto,
  TargetInputDto,
  TargetStatus,
  ThesisDto,
  ThesisInputDto,
} from "@/lib/client/contracts/planning";
import { formatPrice } from "@/lib/presentation/numbers";

import { isVersionConflict } from "./use-position-plan";
import styles from "./planning.module.css";

function nullable(value: string): string | null {
  return value.trim() === "" ? null : value;
}

function focusSoon(target: RefObject<HTMLElement | null>) {
  window.setTimeout(() => target.current?.focus(), 0);
}

function VersionConflictNotice({
  message,
  onKeepEditing,
  onReloadLatest,
}: Readonly<{ message: string; onKeepEditing: () => void; onReloadLatest: () => void }>) {
  return (
    <div className={styles.error} role="alert">
      <strong>Source data changed</strong>
      <span>{message}</span>
      <div className={styles.inlineActions}>
        <Button type="button" variant="quiet" onClick={onKeepEditing}>
          Keep editing
        </Button>
        <Button type="button" onClick={onReloadLatest}>
          Reload latest
        </Button>
      </div>
    </div>
  );
}

function DirtyClosePrompt({
  kind,
  open,
  onStay,
  onDiscard,
}: Readonly<{
  kind: "thesis" | "target";
  open: boolean;
  onStay: () => void;
  onDiscard: () => void;
}>) {
  const stayRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onStay();
      }}
      title={`Discard unsaved ${kind} changes?`}
      description="Your local draft has not been saved."
      allowOutsideClose={false}
      closeLabel="Close unsaved-change prompt"
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        stayRef.current?.focus();
      }}
      footer={
        <>
          <Button ref={stayRef} type="button" onClick={onStay}>
            Stay
          </Button>
          <Button type="button" variant="danger" onClick={onDiscard}>
            Discard changes
          </Button>
        </>
      }
    >
      <p>Stay to keep every field exactly as entered, or discard the draft without saving.</p>
    </Dialog>
  );
}

interface ThesisForm {
  readonly entryRationaleMarkdown: string;
  readonly fundamentalThesisMarkdown: string;
  readonly technicalSetupMarkdown: string;
  readonly risksMarkdown: string;
  readonly intendedHoldingPeriod: string;
  readonly exitConditionsMarkdown: string;
  readonly invalidationConditionsMarkdown: string;
  readonly reviewDate: string;
}

function thesisForm(thesis: ThesisDto | null): ThesisForm {
  return {
    entryRationaleMarkdown: thesis?.entryRationaleMarkdown ?? "",
    fundamentalThesisMarkdown: thesis?.fundamentalThesisMarkdown ?? "",
    technicalSetupMarkdown: thesis?.technicalSetupMarkdown ?? "",
    risksMarkdown: thesis?.risksMarkdown ?? "",
    intendedHoldingPeriod: thesis?.intendedHoldingPeriod ?? "",
    exitConditionsMarkdown: thesis?.exitConditionsMarkdown ?? "",
    invalidationConditionsMarkdown: thesis?.invalidationConditionsMarkdown ?? "",
    reviewDate: thesis?.reviewDate ?? "",
  };
}

function thesisBody(form: ThesisForm): ThesisInputDto {
  return {
    entryRationaleMarkdown: nullable(form.entryRationaleMarkdown),
    fundamentalThesisMarkdown: nullable(form.fundamentalThesisMarkdown),
    technicalSetupMarkdown: nullable(form.technicalSetupMarkdown),
    risksMarkdown: nullable(form.risksMarkdown),
    intendedHoldingPeriod: nullable(form.intendedHoldingPeriod),
    exitConditionsMarkdown: nullable(form.exitConditionsMarkdown),
    invalidationConditionsMarkdown: nullable(form.invalidationConditionsMarkdown),
    reviewDate: nullable(form.reviewDate),
  };
}

export function ThesisEditorDrawer({
  open,
  thesis,
  returnFocusRef,
  onOpenChange,
  onSave,
  onReloadLatest,
}: Readonly<{
  open: boolean;
  thesis: ThesisDto | null;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
  onOpenChange: (open: boolean) => void;
  onSave: (input: ThesisInputDto) => Promise<unknown>;
  onReloadLatest: () => Promise<unknown>;
}>) {
  const router = useRouter();
  const initial = useMemo(() => thesisForm(thesis), [thesis]);
  const [form, setForm] = useState<ThesisForm>(initial);
  const [dirtyPrompt, setDirtyPrompt] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const primaryRef = useRef<HTMLTextAreaElement>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const title = thesis === null ? "Create investor thesis" : "Edit investor thesis";

  const close = () => {
    onOpenChange(false);
    focusSoon(returnFocusRef);
  };

  const requestClose = () => {
    if (busyRef.current) return;
    if (dirty) {
      setDirtyPrompt(true);
      return;
    }
    close();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setConflict(false);
    try {
      await onSave(thesisBody(form));
      close();
    } catch (caught) {
      if (isVersionConflict(caught)) setConflict(true);
      else setError(caught instanceof Error ? caught.message : "The thesis could not be saved.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <DirtyNavigationProvider
      dirty={open && dirty}
      draftKind="thesis"
      focusTargetRef={primaryRef}
      onDiscard={() => {
        setForm(initial);
        setDirtyPrompt(false);
        close();
      }}
      onNavigate={(href) => router.push(href)}
    >
      <Drawer
        open={open}
        onOpenChange={(next) => {
          if (!next) requestClose();
        }}
        title={title}
        description="User-entered Markdown is sanitized before display and never changes the ledger."
        closeLabel="Close thesis editor"
        modal={false}
        allowOutsideClose={!dirty}
        footer={
          <>
            <Button type="button" variant="quiet" disabled={busy} onClick={requestClose}>
              Cancel
            </Button>
            <Button type="submit" form="thesis-editor-form" disabled={busy}>
              {busy ? "Saving thesis…" : "Save thesis"}
            </Button>
          </>
        }
      >
        <form id="thesis-editor-form" className={styles.editorForm} onSubmit={submit}>
          <Field label="Entry rationale" htmlFor="thesis-entry-rationale">
            <Textarea
              ref={primaryRef}
              autoFocus
              id="thesis-entry-rationale"
              rows={5}
              maxLength={8192}
              value={form.entryRationaleMarkdown}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  entryRationaleMarkdown: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="Fundamental thesis" htmlFor="thesis-fundamental">
            <Textarea
              id="thesis-fundamental"
              rows={4}
              maxLength={8192}
              value={form.fundamentalThesisMarkdown}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  fundamentalThesisMarkdown: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="Technical setup" htmlFor="thesis-technical">
            <Textarea
              id="thesis-technical"
              rows={3}
              maxLength={8192}
              value={form.technicalSetupMarkdown}
              onChange={(event) =>
                setForm((current) => ({ ...current, technicalSetupMarkdown: event.target.value }))
              }
            />
          </Field>
          <Field label="Risks" htmlFor="thesis-risks">
            <Textarea
              id="thesis-risks"
              rows={4}
              maxLength={8192}
              value={form.risksMarkdown}
              onChange={(event) =>
                setForm((current) => ({ ...current, risksMarkdown: event.target.value }))
              }
            />
          </Field>
          <Field label="Intended holding period" htmlFor="thesis-holding-period">
            <Input
              id="thesis-holding-period"
              maxLength={200}
              value={form.intendedHoldingPeriod}
              onChange={(event) =>
                setForm((current) => ({ ...current, intendedHoldingPeriod: event.target.value }))
              }
            />
          </Field>
          <Field label="Exit conditions" htmlFor="thesis-exit">
            <Textarea
              id="thesis-exit"
              rows={3}
              maxLength={8192}
              value={form.exitConditionsMarkdown}
              onChange={(event) =>
                setForm((current) => ({ ...current, exitConditionsMarkdown: event.target.value }))
              }
            />
          </Field>
          <Field label="Invalidation conditions" htmlFor="thesis-invalidation">
            <Textarea
              id="thesis-invalidation"
              rows={3}
              maxLength={8192}
              value={form.invalidationConditionsMarkdown}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  invalidationConditionsMarkdown: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="Review date" htmlFor="thesis-review-date">
            <Input
              id="thesis-review-date"
              type="date"
              value={form.reviewDate}
              onChange={(event) =>
                setForm((current) => ({ ...current, reviewDate: event.target.value }))
              }
            />
          </Field>
          {error === null ? null : (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          {conflict ? (
            <VersionConflictNotice
              message="The saved thesis changed in another local request. Your draft is intact."
              onKeepEditing={() => setConflict(false)}
              onReloadLatest={() => {
                void onReloadLatest().then(close);
              }}
            />
          ) : null}
        </form>
      </Drawer>
      <DirtyClosePrompt
        kind="thesis"
        open={dirtyPrompt}
        onStay={() => {
          setDirtyPrompt(false);
          focusSoon(primaryRef);
        }}
        onDiscard={() => {
          setForm(initial);
          setDirtyPrompt(false);
          close();
        }}
      />
    </DirtyNavigationProvider>
  );
}

interface TargetForm {
  readonly value: string;
  readonly currency: string;
  readonly targetAt: string;
  readonly horizon: string;
  readonly status: TargetStatus;
  readonly notesMarkdown: string;
}

function targetForm(target: TargetDto | null, currency: string): TargetForm {
  return {
    value: target?.value ?? "",
    currency: target?.currency ?? currency,
    targetAt: target?.targetAt?.slice(0, 10) ?? "",
    horizon: target?.horizon ?? "",
    status: target?.status ?? "ACTIVE",
    notesMarkdown: target?.notesMarkdown ?? "",
  };
}

function targetBody(form: TargetForm): TargetInputDto {
  return {
    value: form.value,
    currency: form.currency.toUpperCase(),
    targetAt:
      form.targetAt === "" ? null : new Date(`${form.targetAt}T00:00:00.000Z`).toISOString(),
    horizon: nullable(form.horizon),
    status: form.status,
    notesMarkdown: nullable(form.notesMarkdown),
  };
}

export function TargetEditorDrawer({
  open,
  target,
  currency,
  returnFocusRef,
  onOpenChange,
  onSave,
  onReloadLatest,
}: Readonly<{
  open: boolean;
  target: TargetDto | null;
  currency: string;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
  onOpenChange: (open: boolean) => void;
  onSave: (input: TargetInputDto, idempotencyKey: string) => Promise<unknown>;
  onReloadLatest: () => Promise<unknown>;
}>) {
  const router = useRouter();
  const initial = useMemo(() => targetForm(target, currency), [currency, target]);
  const [form, setForm] = useState<TargetForm>(initial);
  const [dirtyPrompt, setDirtyPrompt] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const idempotencyKey = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const primaryRef = useRef<HTMLInputElement>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const creating = target === null;
  const title = creating ? "Add personal target" : "Edit personal target";

  const close = () => {
    onOpenChange(false);
    focusSoon(returnFocusRef);
  };
  const requestClose = () => {
    if (busyRef.current) return;
    if (dirty) setDirtyPrompt(true);
    else close();
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setConflict(false);
    idempotencyKey.current ??= crypto.randomUUID();
    try {
      await onSave(targetBody(form), idempotencyKey.current);
      idempotencyKey.current = null;
      close();
    } catch (caught) {
      if (isVersionConflict(caught)) setConflict(true);
      else setError(caught instanceof Error ? caught.message : "The target could not be saved.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <DirtyNavigationProvider
      dirty={open && dirty}
      draftKind="target"
      focusTargetRef={primaryRef}
      onDiscard={() => {
        setForm(initial);
        setDirtyPrompt(false);
        close();
      }}
      onNavigate={(href) => router.push(href)}
    >
      <Drawer
        open={open}
        onOpenChange={(next) => {
          if (!next) requestClose();
        }}
        title={title}
        description="This is a user-entered planning target, not provider analyst consensus."
        closeLabel="Close target editor"
        modal={false}
        allowOutsideClose={!dirty}
        footer={
          <>
            <Button type="button" variant="quiet" disabled={busy} onClick={requestClose}>
              Cancel
            </Button>
            <Button type="submit" form="target-editor-form" disabled={busy}>
              {busy ? "Saving target…" : creating ? "Save personal target" : "Save target changes"}
            </Button>
          </>
        }
      >
        <form id="target-editor-form" className={styles.editorForm} onSubmit={submit}>
          <Field label={`Target value (${form.currency})`} htmlFor="target-value">
            <Input
              ref={primaryRef}
              autoFocus
              id="target-value"
              required
              inputMode="decimal"
              value={form.value}
              onChange={(event) =>
                setForm((current) => ({ ...current, value: event.target.value }))
              }
            />
          </Field>
          <Field label="Currency" htmlFor="target-currency">
            <Input
              id="target-currency"
              required
              maxLength={3}
              value={form.currency}
              onChange={(event) =>
                setForm((current) => ({ ...current, currency: event.target.value.toUpperCase() }))
              }
            />
          </Field>
          <Field label="Target date (optional)" htmlFor="target-date">
            <Input
              id="target-date"
              type="date"
              value={form.targetAt}
              onChange={(event) =>
                setForm((current) => ({ ...current, targetAt: event.target.value }))
              }
            />
          </Field>
          <Field label="Horizon" htmlFor="target-horizon">
            <Input
              id="target-horizon"
              maxLength={200}
              value={form.horizon}
              onChange={(event) =>
                setForm((current) => ({ ...current, horizon: event.target.value }))
              }
            />
          </Field>
          <Field label="Status" htmlFor="target-status">
            <Select
              id="target-status"
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  status: event.target.value as TargetStatus,
                }))
              }
            >
              <option value="ACTIVE">Active</option>
              <option value="MET">Met</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          </Field>
          <Field label="Notes (Markdown)" htmlFor="target-notes">
            <Textarea
              id="target-notes"
              rows={4}
              maxLength={8192}
              value={form.notesMarkdown}
              onChange={(event) =>
                setForm((current) => ({ ...current, notesMarkdown: event.target.value }))
              }
            />
          </Field>
          {error === null ? null : (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          {conflict ? (
            <VersionConflictNotice
              message="The personal target list changed in another local request. Your draft is intact."
              onKeepEditing={() => setConflict(false)}
              onReloadLatest={() => {
                void onReloadLatest().then(close);
              }}
            />
          ) : null}
        </form>
      </Drawer>
      <DirtyClosePrompt
        kind="target"
        open={dirtyPrompt}
        onStay={() => {
          setDirtyPrompt(false);
          focusSoon(primaryRef);
        }}
        onDiscard={() => {
          setForm(initial);
          setDirtyPrompt(false);
          close();
        }}
      />
    </DirtyNavigationProvider>
  );
}

export function DeleteTargetDialog({
  target,
  open,
  busy,
  onKeep,
  onDelete,
}: Readonly<{
  target: TargetDto | null;
  open: boolean;
  busy: boolean;
  onKeep: () => void;
  onDelete: () => void;
}>) {
  const keepRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onKeep();
      }}
      title="Delete personal target?"
      description="This removes only the user-entered target; the position and provider analyst facts remain unchanged."
      allowOutsideClose={false}
      closeLabel="Close target deletion"
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        keepRef.current?.focus();
      }}
      footer={
        <>
          <Button ref={keepRef} type="button" disabled={busy} onClick={onKeep}>
            Keep target
          </Button>
          <Button type="button" variant="danger" disabled={busy} onClick={onDelete}>
            {busy ? "Deleting target…" : "Delete target permanently"}
          </Button>
        </>
      }
    >
      <p>
        {target === null
          ? "No target is selected."
          : `${formatPrice(target.value, { currency: target.currency })} ${target.currency} will be removed from personal planning.`}
      </p>
    </Dialog>
  );
}
