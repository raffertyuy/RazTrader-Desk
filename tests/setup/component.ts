import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

import "./vitest";

const DEFAULT_VIEWPORT = { width: 1440, height: 900 } as const;

interface MediaPreferences {
  readonly dark: boolean;
  readonly reducedMotion: boolean;
}

let mediaPreferences: MediaPreferences = { dark: false, reducedMotion: false };

function defineViewport(width: number, height: number): void {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error("Component test viewport dimensions must be positive finite numbers.");
  }
  Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: height });
}

function evaluateSingleMediaQuery(query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (normalized === "all" || normalized === "screen") return true;
  if (normalized === "not all") return false;

  let recognized = false;
  let matches = true;
  const numericFeatures: ReadonlyArray<{
    readonly expression: RegExp;
    readonly current: () => number;
    readonly compare: (current: number, requested: number) => boolean;
  }> = [
    {
      expression: /\(\s*min-width\s*:\s*(\d+(?:\.\d+)?)px\s*\)/g,
      current: () => window.innerWidth,
      compare: (current, requested) => current >= requested,
    },
    {
      expression: /\(\s*max-width\s*:\s*(\d+(?:\.\d+)?)px\s*\)/g,
      current: () => window.innerWidth,
      compare: (current, requested) => current <= requested,
    },
    {
      expression: /\(\s*min-height\s*:\s*(\d+(?:\.\d+)?)px\s*\)/g,
      current: () => window.innerHeight,
      compare: (current, requested) => current >= requested,
    },
    {
      expression: /\(\s*max-height\s*:\s*(\d+(?:\.\d+)?)px\s*\)/g,
      current: () => window.innerHeight,
      compare: (current, requested) => current <= requested,
    },
  ];

  for (const feature of numericFeatures) {
    for (const match of normalized.matchAll(feature.expression)) {
      recognized = true;
      matches &&= feature.compare(feature.current(), Number(match[1]));
    }
  }

  const preferences: ReadonlyArray<readonly [string, boolean]> = [
    ["(prefers-color-scheme: dark)", mediaPreferences.dark],
    ["(prefers-color-scheme: light)", !mediaPreferences.dark],
    ["(prefers-reduced-motion: reduce)", mediaPreferences.reducedMotion],
    ["(prefers-reduced-motion: no-preference)", !mediaPreferences.reducedMotion],
  ];
  for (const [expression, value] of preferences) {
    if (normalized.includes(expression)) {
      recognized = true;
      matches &&= value;
    }
  }

  return recognized && matches;
}

function evaluateMediaQuery(query: string): boolean {
  return query.split(",").some((part) => evaluateSingleMediaQuery(part));
}

class ComponentMediaQueryList extends EventTarget implements MediaQueryList {
  public onchange: ((this: MediaQueryList, event: MediaQueryListEvent) => unknown) | null = null;
  private currentMatches: boolean;

  public constructor(public readonly media: string) {
    super();
    this.currentMatches = evaluateMediaQuery(media);
  }

  public get matches(): boolean {
    return this.currentMatches;
  }

  public addListener(
    callback: ((this: MediaQueryList, event: MediaQueryListEvent) => unknown) | null,
  ): void {
    if (callback !== null) this.addEventListener("change", callback as EventListener);
  }

  public removeListener(
    callback: ((this: MediaQueryList, event: MediaQueryListEvent) => unknown) | null,
  ): void {
    if (callback !== null) this.removeEventListener("change", callback as EventListener);
  }

  public refresh(): void {
    const next = evaluateMediaQuery(this.media);
    if (next === this.currentMatches) return;
    this.currentMatches = next;
    const event = new Event("change") as MediaQueryListEvent;
    Object.defineProperties(event, {
      matches: { enumerable: true, value: next },
      media: { enumerable: true, value: this.media },
    });
    this.dispatchEvent(event);
    this.onchange?.call(this, event);
  }
}

const mediaQueryLists = new Map<string, ComponentMediaQueryList>();

function refreshMediaQueries(): void {
  for (const queryList of mediaQueryLists.values()) queryList.refresh();
}

Object.defineProperty(window, "matchMedia", {
  configurable: true,
  writable: true,
  value: (query: string): MediaQueryList => {
    const existing = mediaQueryLists.get(query);
    if (existing !== undefined) return existing;
    const created = new ComponentMediaQueryList(query);
    mediaQueryLists.set(query, created);
    return created;
  },
});

class ComponentVisualViewport extends EventTarget implements VisualViewport {
  public onresize: ((this: VisualViewport, event: Event) => unknown) | null = null;
  public onscroll: ((this: VisualViewport, event: Event) => unknown) | null = null;
  public onscrollend: ((this: VisualViewport, event: Event) => unknown) | null = null;

  public get width(): number {
    return window.innerWidth;
  }

  public get height(): number {
    return window.innerHeight;
  }

  public readonly offsetLeft = 0;
  public readonly offsetTop = 0;
  public readonly pageLeft = 0;
  public readonly pageTop = 0;
  public readonly scale = 1;
}

let visualViewport = new ComponentVisualViewport();

function installVisualViewport(): void {
  visualViewport = new ComponentVisualViewport();
  Object.defineProperty(window, "visualViewport", {
    configurable: true,
    value: visualViewport,
  });
}

export function setComponentTestViewport(width: number, height: number): void {
  defineViewport(width, height);
  refreshMediaQueries();
  const visualEvent = new Event("resize");
  visualViewport.dispatchEvent(visualEvent);
  visualViewport.onresize?.call(visualViewport, visualEvent);
  window.dispatchEvent(new Event("resize"));
}

export function setComponentTestMediaPreferences(preferences: Partial<MediaPreferences>): void {
  mediaPreferences = { ...mediaPreferences, ...preferences };
  refreshMediaQueries();
}

interface ElementSize {
  readonly width: number;
  readonly height: number;
}

let elementSizes = new WeakMap<Element, ElementSize>();
const resizeObservers = new Set<ComponentResizeObserver>();

function observedSize(target: Element): ElementSize {
  return (
    elementSizes.get(target) ?? {
      width: target instanceof HTMLElement ? target.clientWidth : 0,
      height: target instanceof HTMLElement ? target.clientHeight : 0,
    }
  );
}

function resizeObserverEntry(target: Element): ResizeObserverEntry {
  const { width, height } = observedSize(target);
  const boxSize: ResizeObserverSize = { inlineSize: width, blockSize: height };
  const contentRect = {
    x: 0,
    y: 0,
    width,
    height,
    top: 0,
    right: width,
    bottom: height,
    left: 0,
    toJSON: () => ({ x: 0, y: 0, width, height, top: 0, right: width, bottom: height, left: 0 }),
  } as DOMRectReadOnly;
  return {
    target,
    contentRect,
    borderBoxSize: [boxSize],
    contentBoxSize: [boxSize],
    devicePixelContentBoxSize: [boxSize],
  };
}

class ComponentResizeObserver implements ResizeObserver {
  private readonly targets = new Set<Element>();

  public constructor(private readonly callback: ResizeObserverCallback) {
    resizeObservers.add(this);
  }

  public observe(target: Element): void {
    this.targets.add(target);
    queueMicrotask(() => {
      if (this.targets.has(target)) this.callback([resizeObserverEntry(target)], this);
    });
  }

  public unobserve(target: Element): void {
    this.targets.delete(target);
  }

  public disconnect(): void {
    this.targets.clear();
    resizeObservers.delete(this);
  }

  public notify(target: Element): void {
    if (this.targets.has(target)) this.callback([resizeObserverEntry(target)], this);
  }
}

Object.defineProperty(globalThis, "ResizeObserver", {
  configurable: true,
  writable: true,
  value: ComponentResizeObserver,
});

export function setComponentTestElementSize(target: Element, size: ElementSize): void {
  if (
    !Number.isFinite(size.width) ||
    !Number.isFinite(size.height) ||
    size.width < 0 ||
    size.height < 0
  ) {
    throw new Error("Observed component dimensions must be non-negative finite numbers.");
  }
  elementSizes.set(target, size);
  for (const observer of resizeObservers) observer.notify(target);
}

const inertDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "inert");
if (inertDescriptor === undefined || inertDescriptor.configurable) {
  Object.defineProperty(HTMLElement.prototype, "inert", {
    configurable: true,
    enumerable: true,
    get(this: HTMLElement): boolean {
      return this.hasAttribute("inert");
    },
    set(this: HTMLElement, value: boolean) {
      this.toggleAttribute("inert", Boolean(value));
    },
  });
}

const nativeFocus = HTMLElement.prototype.focus;
Object.defineProperty(HTMLElement.prototype, "focus", {
  configurable: true,
  value(this: HTMLElement, options?: FocusOptions) {
    if (this.closest("[inert]") !== null) return;
    nativeFocus.call(this, options);
  },
});

document.addEventListener(
  "click",
  (event) => {
    const target = event.target;
    if (!(target instanceof Element) || target.closest("[inert]") === null) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  },
  true,
);

defineViewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height);
installVisualViewport();

const storedValues = new Map<string, string>();
Object.defineProperty(window, "localStorage", {
  configurable: true,
  value: {
    get length() {
      return storedValues.size;
    },
    clear: () => storedValues.clear(),
    getItem: (key: string) => storedValues.get(key) ?? null,
    key: (index: number) => [...storedValues.keys()][index] ?? null,
    removeItem: (key: string) => storedValues.delete(key),
    setItem: (key: string, value: string) => storedValues.set(key, String(value)),
  } satisfies Storage,
});

afterEach(() => {
  cleanup();
  for (const observer of [...resizeObservers]) observer.disconnect();
  elementSizes = new WeakMap<Element, ElementSize>();
  mediaPreferences = { dark: false, reducedMotion: false };
  mediaQueryLists.clear();
  defineViewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height);
  installVisualViewport();
});
