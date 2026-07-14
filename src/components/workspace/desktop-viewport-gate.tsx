"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const MINIMUM_WIDTH = 1280;
const MINIMUM_HEIGHT = 720;

type ViewportState =
  | { readonly kind: "measuring" }
  | { readonly kind: "unsupportedInitial"; readonly width: number; readonly height: number }
  | { readonly kind: "supported"; readonly width: number; readonly height: number }
  | { readonly kind: "unsupportedTransition"; readonly width: number; readonly height: number };

function isSupported(width: number, height: number): boolean {
  return width >= MINIMUM_WIDTH && height >= MINIMUM_HEIGHT;
}

function currentViewport(): { readonly width: number; readonly height: number } {
  return { width: window.innerWidth, height: window.innerHeight };
}

function DesktopRequirementNotice({
  headingRef,
  transition,
}: Readonly<{
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  transition: boolean;
}>) {
  const content = (
    <>
      <h1 id="desktop-viewport-required-heading" ref={headingRef} tabIndex={-1}>
        Desktop workspace required
      </h1>
      <p>This workspace requires at least 1280 by 720 CSS pixels.</p>
    </>
  );

  return transition ? (
    <div role="dialog" aria-modal="true" aria-labelledby="desktop-viewport-required-heading">
      {content}
    </div>
  ) : (
    <main>{content}</main>
  );
}

export function DesktopViewportGate({ children }: Readonly<{ children: ReactNode }>) {
  const [viewport, setViewport] = useState<ViewportState>({ kind: "measuring" });
  const workspaceRef = useRef<HTMLDivElement>(null);
  const noticeHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusReturnRef = useRef<HTMLElement | null>(null);
  const restoreFocusRef = useRef(false);

  useEffect(() => {
    const measure = () => {
      const { width, height } = currentViewport();
      setViewport((previous) => {
        if (isSupported(width, height)) {
          if (previous.kind === "unsupportedTransition") restoreFocusRef.current = true;
          return { kind: "supported", width, height };
        }

        if (previous.kind === "supported") {
          const active = document.activeElement;
          focusReturnRef.current = active instanceof HTMLElement ? active : null;
          return { kind: "unsupportedTransition", width, height };
        }
        if (previous.kind === "unsupportedTransition") {
          return { kind: "unsupportedTransition", width, height };
        }
        return { kind: "unsupportedInitial", width, height };
      });
    };

    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    const transition = viewport.kind === "unsupportedTransition";
    document.querySelectorAll<HTMLElement>("[data-workspace-overlay-root]").forEach((root) => {
      root.inert = transition;
      if (transition) root.setAttribute("aria-hidden", "true");
      else root.removeAttribute("aria-hidden");
    });
  }, [viewport.kind]);

  useEffect(() => {
    if (viewport.kind === "unsupportedInitial" || viewport.kind === "unsupportedTransition") {
      noticeHeadingRef.current?.focus();
      return;
    }
    if (viewport.kind === "supported" && restoreFocusRef.current) {
      restoreFocusRef.current = false;
      const target = focusReturnRef.current;
      if (target?.isConnected) target.focus();
      else workspaceRef.current?.focus();
    }
  }, [viewport.kind]);

  if (viewport.kind === "measuring") {
    return (
      <main aria-live="polite">
        <p role="status">Preparing desktop workspace</p>
      </main>
    );
  }

  if (viewport.kind === "unsupportedInitial") {
    return <DesktopRequirementNotice headingRef={noticeHeadingRef} transition={false} />;
  }

  const transition = viewport.kind === "unsupportedTransition";
  return (
    <>
      <div
        ref={workspaceRef}
        data-desktop-workspace=""
        tabIndex={-1}
        inert={transition || undefined}
        aria-hidden={transition || undefined}
      >
        {children}
      </div>
      {transition ? <DesktopRequirementNotice headingRef={noticeHeadingRef} transition /> : null}
    </>
  );
}
