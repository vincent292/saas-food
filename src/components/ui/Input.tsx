import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { forwardRef } from "react";
import { cn } from "@/lib/utils/cn";

export const inputClasses =
  "ui-input min-h-10 w-full min-w-0 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-input)] px-3.5 text-sm text-[var(--text)] shadow-[var(--shadow-card)] outline-none transition-[background-color,border-color,box-shadow] duration-150 placeholder:text-[var(--color-placeholder)] hover:border-[var(--color-border-strong)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-3 focus:ring-[rgb(18_53_91_/_0.12)] disabled:cursor-not-allowed disabled:bg-[var(--color-neutral-100)] disabled:text-[var(--color-disabled)]";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input className={cn(inputClasses, className)} ref={ref} {...props} />;
});

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "ui-input min-h-24 w-full min-w-0 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-input)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text)] shadow-[var(--shadow-card)] outline-none transition-[background-color,border-color,box-shadow] duration-150 placeholder:text-[var(--color-placeholder)] hover:border-[var(--color-border-strong)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-3 focus:ring-[rgb(18_53_91_/_0.12)] disabled:cursor-not-allowed disabled:bg-[var(--color-neutral-100)] disabled:text-[var(--color-disabled)]",
        className,
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "ui-input ui-select min-h-10 w-full min-w-0 appearance-none rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-input)] pl-3.5 pr-9 text-sm text-[var(--text)] shadow-[var(--shadow-card)] outline-none transition-[background-color,border-color,box-shadow] duration-150 hover:border-[var(--color-border-strong)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-3 focus:ring-[rgb(18_53_91_/_0.12)] disabled:cursor-not-allowed disabled:bg-[var(--color-neutral-100)] disabled:text-[var(--color-disabled)]",
        className,
      )}
      {...props}
    />
  );
}
