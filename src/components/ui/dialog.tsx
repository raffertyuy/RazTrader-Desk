"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "./button";
import styles from "./dialog.module.css";

export interface DialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly description?: string;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly kind?: "dialog" | "drawer" | "wide";
  readonly allowOutsideClose?: boolean;
  readonly modal?: boolean;
  readonly closeLabel?: string;
  readonly onOpenAutoFocus?: (event: Event) => void;
  readonly onCloseAutoFocus?: (event: Event) => void;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  kind = "dialog",
  allowOutsideClose = true,
  modal = true,
  closeLabel,
  onOpenAutoFocus,
  onCloseAutoFocus,
}: DialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange} modal={modal}>
      <DialogPrimitive.Portal>
        <div data-workspace-overlay-root="">
          {modal ? <DialogPrimitive.Overlay className={styles.overlay} /> : null}
          <DialogPrimitive.Content
            className={`${styles.content} ${styles[kind]}`}
            onInteractOutside={(event) => {
              if (!allowOutsideClose) event.preventDefault();
            }}
            onFocusOutside={(event) => {
              if (!modal || !allowOutsideClose) event.preventDefault();
            }}
            onPointerDownOutside={(event) => {
              if (!allowOutsideClose) event.preventDefault();
            }}
            onOpenAutoFocus={onOpenAutoFocus}
            onCloseAutoFocus={onCloseAutoFocus}
          >
            <header className={styles.header}>
              <div>
                <DialogPrimitive.Title className={styles.title}>{title}</DialogPrimitive.Title>
                {description === undefined ? null : (
                  <DialogPrimitive.Description className={styles.description}>
                    {description}
                  </DialogPrimitive.Description>
                )}
              </div>
              <DialogPrimitive.Close asChild>
                <Button variant="quiet" size="compact" aria-label={closeLabel ?? `Close ${title}`}>
                  <X size={16} aria-hidden="true" />
                </Button>
              </DialogPrimitive.Close>
            </header>
            <div className={styles.body}>{children}</div>
            {footer === undefined ? null : <footer className={styles.footer}>{footer}</footer>}
          </DialogPrimitive.Content>
        </div>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
