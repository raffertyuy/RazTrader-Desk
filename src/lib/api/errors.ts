import type { ZodError } from "zod";

export interface InputIssue {
  readonly code: string;
  readonly message: string;
  readonly path?: string | null;
  readonly row?: number | null;
  readonly field?: string | null;
  readonly severity?: "ERROR" | "WARNING";
}

export interface AppErrorOptions {
  readonly code: string;
  readonly status: number;
  readonly message: string;
  readonly retryable?: boolean;
  readonly retryAfterSeconds?: number | null;
  readonly issues?: readonly InputIssue[];
  readonly cause?: unknown;
}

export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly retryable: boolean;
  readonly retryAfterSeconds: number | null;
  readonly issues: readonly InputIssue[];

  constructor(options: AppErrorOptions) {
    super(options.message, { cause: options.cause });
    this.name = "AppError";
    this.code = options.code;
    this.status = options.status;
    this.retryable = options.retryable ?? false;
    this.retryAfterSeconds = options.retryAfterSeconds ?? null;
    this.issues = options.issues ?? [];
  }

  toJSON(): Readonly<Record<string, unknown>> {
    return {
      name: this.name,
      code: this.code,
      status: this.status,
      message: this.message,
      retryable: this.retryable,
      issues: this.issues,
    };
  }
}

export function issuesFromZod(error: ZodError): readonly InputIssue[] {
  return error.issues.slice(0, 1000).map((issue) => ({
    code: issue.code.toUpperCase(),
    message: "The supplied value is invalid.",
    path: issue.path.length > 0 ? issue.path.map(String).join(".").slice(0, 200) : null,
    severity: "ERROR" as const,
  }));
}

export function errorFromUnknown(error: unknown): AppError {
  if (error instanceof AppError) return error;
  return new AppError({
    code: "INTERNAL_ERROR",
    status: 500,
    message: "An unexpected local application error occurred.",
    retryable: false,
    cause: error,
  });
}
