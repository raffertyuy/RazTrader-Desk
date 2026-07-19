"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useSWRConfig } from "swr";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Drawer } from "@/components/ui/drawer";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { DirtyNavigationProvider } from "@/components/workspace/dirty-navigation-provider";
import type { PreferencesDto, PreferencesPatchDto } from "@/lib/client/contracts/preferences";

import styles from "./settings-drawer.module.css";
import { useTheme, type ThemePreference } from "./theme-provider";
import { useIbkrDiagnostics } from "./use-ibkr-diagnostics";
import { preferenceFailure, usePreferences } from "./use-preferences";

interface PreferencesForm {
  readonly baseCurrency: string;
  readonly theme: ThemePreference;
  readonly timezone: string;
  readonly selectedRefreshSeconds: string;
  readonly watchlistRefreshSeconds: string;
}

const defaults: PreferencesForm = {
  baseCurrency: "SGD",
  theme: "system",
  timezone: "Asia/Singapore",
  selectedRefreshSeconds: "60",
  watchlistRefreshSeconds: "300",
};

function toForm(preferences: PreferencesDto): PreferencesForm {
  return {
    baseCurrency: preferences.baseCurrency,
    theme: preferences.theme.toLowerCase() as ThemePreference,
    timezone: preferences.timezone,
    selectedRefreshSeconds: String(preferences.selectedRefreshSeconds),
    watchlistRefreshSeconds: String(preferences.watchlistRefreshSeconds),
  };
}

function sameForm(left: PreferencesForm, right: PreferencesForm): boolean {
  return (
    left.baseCurrency === right.baseCurrency &&
    left.theme === right.theme &&
    left.timezone === right.timezone &&
    left.selectedRefreshSeconds === right.selectedRefreshSeconds &&
    left.watchlistRefreshSeconds === right.watchlistRefreshSeconds
  );
}

function patchFrom(form: PreferencesForm): PreferencesPatchDto {
  return {
    baseCurrency: form.baseCurrency,
    theme: form.theme.toUpperCase() as PreferencesDto["theme"],
    timezone: form.timezone.trim(),
    selectedRefreshSeconds: Number(form.selectedRefreshSeconds),
    watchlistRefreshSeconds: Number(form.watchlistRefreshSeconds),
  };
}

export function SettingsDrawer({
  open,
  onOpenChange,
}: Readonly<{ open: boolean; onOpenChange: (open: boolean) => void }>) {
  const router = useRouter();
  const { mutate: mutateCache } = useSWRConfig();
  const { setPreference } = useTheme();
  const preferences = usePreferences({ enabled: open });
  const ibkr = useIbkrDiagnostics({ enabled: open });
  const persisted = useMemo(
    () => (preferences.data === undefined ? defaults : toForm(preferences.data)),
    [preferences.data],
  );
  const [draft, setDraft] = useState<PreferencesForm | null>(null);
  const form = draft ?? persisted;
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [message, setMessage] = useState("");
  const [dirtyPrompt, setDirtyPrompt] = useState(false);
  const timezoneRef = useRef<HTMLInputElement>(null);
  const stayRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const dirty = draft !== null && !sameForm(draft, persisted);

  useEffect(() => {
    if (preferences.data !== undefined) {
      setPreference(toForm(preferences.data).theme);
    }
  }, [preferences.data, setPreference]);

  const update = <Key extends keyof PreferencesForm>(key: Key, value: PreferencesForm[Key]) => {
    setDraft((current) => ({ ...(current ?? persisted), [key]: value }));
    setError(null);
    setConflict(false);
    setMessage("");
  };

  const closeClean = () => {
    setDirtyPrompt(false);
    setError(null);
    setConflict(false);
    setMessage("");
    onOpenChange(false);
  };

  const requestClose = () => {
    if (savingRef.current) return;
    if (dirty) {
      setDirtyPrompt(true);
      return;
    }
    closeClean();
  };

  const stay = () => {
    setDirtyPrompt(false);
    queueMicrotask(() => timezoneRef.current?.focus());
  };

  const discard = () => {
    setDraft(null);
    setPreference(persisted.theme);
    closeClean();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingRef.current || preferences.response === undefined) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    setConflict(false);
    setMessage("");
    try {
      const previousBaseCurrency = preferences.data?.baseCurrency;
      const saved = await preferences.save(patchFrom(form));
      const next = toForm(saved);
      setDraft(null);
      setPreference(next.theme);
      if (previousBaseCurrency !== undefined && previousBaseCurrency !== saved.baseCurrency) {
        try {
          await mutateCache("/api/v1/portfolio");
        } catch {
          setMessage(
            "Settings saved. The open Portfolio could not be refreshed; retry it to apply the new base currency.",
          );
          return;
        }
      }
      setMessage("Settings saved and active workspaces updated.");
    } catch (caught) {
      const failure = preferenceFailure(caught);
      setError(failure.message);
      setConflict(failure.conflict);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const reloadLatest = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const latest = await preferences.reloadLatest();
      if (latest !== undefined) {
        const next = toForm(latest);
        setDraft(null);
        setPreference(next.theme);
        setError(null);
        setConflict(false);
        setMessage("Latest settings loaded. The previous draft was discarded.");
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const unavailable = preferences.response === undefined;

  return (
    <DirtyNavigationProvider
      dirty={open && dirty}
      draftKind="settings"
      focusTargetRef={timezoneRef}
      onDiscard={discard}
      onNavigate={(href) => router.push(href)}
    >
      <Drawer
        open={open}
        onOpenChange={(next) => {
          if (next) onOpenChange(true);
          else requestClose();
        }}
        title="Settings"
        description="Display, market refresh, and local portfolio preferences."
        modal={false}
        allowOutsideClose={!dirty}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          timezoneRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current?.focus();
        }}
        footer={
          <Button type="submit" form="desktop-settings-form" disabled={!dirty || saving}>
            {saving ? "Saving settings…" : "Save settings"}
          </Button>
        }
      >
        {preferences.isLoading ? <p role="status">Loading settings…</p> : null}
        {preferences.error === undefined ? null : (
          <p role="alert">The local preferences could not be read.</p>
        )}
        <form id="desktop-settings-form" className={styles.form} onSubmit={submit}>
          <fieldset disabled={unavailable || saving}>
            <legend>Theme</legend>
            <SegmentedControl
              label="Theme"
              value={form.theme}
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
                { value: "system", label: "System" },
              ]}
              onChange={(value) => {
                update("theme", value);
                setPreference(value);
              }}
            />
          </fieldset>
          <fieldset className={styles.fields} disabled={unavailable || saving}>
            <Field label="Base currency" htmlFor="desktop-settings-base-currency">
              <Select
                id="desktop-settings-base-currency"
                value={form.baseCurrency}
                onChange={(event) => update("baseCurrency", event.target.value)}
              >
                <option value="SGD">SGD — Singapore dollar</option>
                <option value="USD">USD — US dollar</option>
              </Select>
            </Field>
            <Field label="Timezone" htmlFor="desktop-settings-timezone">
              <Input
                ref={timezoneRef}
                id="desktop-settings-timezone"
                value={form.timezone}
                maxLength={100}
                onChange={(event) => update("timezone", event.target.value)}
              />
            </Field>
            <Field
              label="Selected asset refresh (seconds)"
              htmlFor="desktop-settings-selected-refresh"
            >
              <Input
                id="desktop-settings-selected-refresh"
                type="number"
                min={60}
                max={3600}
                step={60}
                required
                value={form.selectedRefreshSeconds}
                onChange={(event) => update("selectedRefreshSeconds", event.target.value)}
              />
            </Field>
            <Field label="Watchlist refresh (seconds)" htmlFor="desktop-settings-watchlist-refresh">
              <Input
                id="desktop-settings-watchlist-refresh"
                type="number"
                min={300}
                max={21600}
                step={60}
                required
                value={form.watchlistRefreshSeconds}
                onChange={(event) => update("watchlistRefreshSeconds", event.target.value)}
              />
            </Field>
          </fieldset>
          <fieldset className={styles.fields}>
            <legend>Interactive Brokers</legend>
            {ibkr.isLoading ? <p role="status">Checking the local IBKR gateway…</p> : null}
            {ibkr.error === undefined ? null : (
              <p role="alert">The local IBKR gateway status could not be read.</p>
            )}
            {ibkr.data === undefined ? null : (
              <>
                <p>
                  <strong>{ibkr.data.state.replaceAll("_", " ")}</strong> — {ibkr.data.safeMessage}
                </p>
                <p>
                  Gateway: <code>{ibkr.data.gatewayOrigin}</code>
                </p>
                {ibkr.data.fallbackActive ? (
                  <p>Yahoo Finance fallback is active for eligible market-data requests.</p>
                ) : null}
                {ibkr.data.loginUrl === null ? null : (
                  <p>
                    <a href={ibkr.data.loginUrl} target="_blank" rel="noopener noreferrer">
                      Open local IBKR login
                    </a>
                  </p>
                )}
              </>
            )}
            <Button type="button" variant="quiet" onClick={() => void ibkr.refresh()}>
              Refresh IBKR status
            </Button>
          </fieldset>
          <p className={styles.help}>
            Native-currency accounting remains authoritative. Preferences stay on this device.
          </p>
          {error === null ? null : (
            <div role="alert">
              <strong>{conflict ? "Source data changed" : "Settings were not saved"}</strong>
              <p>{error}</p>
              {conflict ? (
                <div>
                  <Button type="button" onClick={() => void reloadLatest()} disabled={saving}>
                    Reload latest
                  </Button>
                  <Button
                    type="button"
                    variant="quiet"
                    disabled={saving}
                    onClick={() => {
                      setError(null);
                      setConflict(false);
                      queueMicrotask(() => timezoneRef.current?.focus());
                    }}
                  >
                    Keep editing
                  </Button>
                </div>
              ) : null}
            </div>
          )}
          <p role="status" aria-live="polite">
            {message}
          </p>
        </form>
      </Drawer>

      <Dialog
        open={dirtyPrompt}
        onOpenChange={(next) => {
          if (!next) stay();
        }}
        title="Discard unsaved settings changes?"
        description="Your local settings draft has not been saved."
        allowOutsideClose={false}
        closeLabel="Close unsaved settings prompt"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          stayRef.current?.focus();
        }}
        footer={
          <>
            <Button ref={stayRef} onClick={stay}>
              Stay
            </Button>
            <Button variant="danger" onClick={discard}>
              Discard changes
            </Button>
          </>
        }
      >
        <p>Stay to preserve theme, currency, timezone, and refresh fields exactly as entered.</p>
      </Dialog>
    </DirtyNavigationProvider>
  );
}
