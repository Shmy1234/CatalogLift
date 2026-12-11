import type { ReactNode } from "react";

export function Loading({ label }: { readonly label: string }) {
  return (
    <div className="state" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function ErrorState({
  message,
  hint,
  retry,
}: {
  readonly message: string;
  readonly hint?: string;
  readonly retry?: (() => void) | null;
}) {
  return (
    <div className="state state-error" role="alert">
      <p className="state-title">Something went wrong</p>
      <p>{message}</p>
      {hint ? <p className="muted">{hint}</p> : null}
      {retry === null ? null : (
        <button
          type="button"
          onClick={
            retry ??
            (() => {
              window.location.reload();
            })
          }
        >
          Retry
        </button>
      )}
    </div>
  );
}

interface EmptyProps {
  readonly title: string;
  readonly children?: ReactNode;
}

export function EmptyState({ title, children }: EmptyProps) {
  return (
    <div className="state">
      <p className="state-title">{title}</p>
      {children}
    </div>
  );
}

export function Badge({ tone, children }: { readonly tone: string; readonly children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Label({ kind }: { readonly kind: string }) {
  return <span className="label-kind">{kind}</span>;
}
