"use client";

import { useEffect, useRef } from "react";

export interface VersionConflictProps {
  readonly open: boolean;
  readonly onReloadLatest: () => void;
  readonly onKeepEditing: () => void;
  readonly onCancel: () => void;
}

export function VersionConflict({
  open,
  onReloadLatest,
  onKeepEditing,
  onCancel,
}: VersionConflictProps) {
  const keepEditingRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) keepEditingRef.current?.focus();
  }, [open]);

  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="version-conflict-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel();
      }}
    >
      <h2 id="version-conflict-title">Source data changed</h2>
      <p>Your draft is still intact. Reload latest only if you intend to discard it.</p>
      <button ref={keepEditingRef} type="button" onClick={onKeepEditing}>
        Keep editing
      </button>
      <button type="button" onClick={onReloadLatest}>
        Reload latest
      </button>
      <button type="button" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}
