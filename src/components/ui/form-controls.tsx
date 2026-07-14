import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { forwardRef } from "react";

import styles from "./form-controls.module.css";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: Readonly<{
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}>) {
  return (
    <div className={styles.field}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {error === undefined ? null : <span className={styles.error}>{error}</span>}
      {hint === undefined ? null : <span className={styles.hint}>{hint}</span>}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input(props, ref) {
    return <input ref={ref} className={styles.control} {...props} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select(props, ref) {
    return <select ref={ref} className={styles.control} {...props} />;
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea(props, ref) {
  return <textarea ref={ref} className={`${styles.control} ${styles.textarea}`} {...props} />;
});
