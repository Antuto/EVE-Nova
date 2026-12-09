import { X } from "lucide-react";

export interface Toast {
  id: number;
  text: string;
}

/**
 * Minimal toast stack (bottom-right). Used for live map events (Phase 6):
 * system/connection/character changes and kills push a short-lived toast.
 */
export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-72 flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-2 rounded-md border border-nova-border bg-nova-surface px-3 py-2 text-sm shadow-lg"
        >
          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-nova-accent" />
          <span className="min-w-0 flex-1">{toast.text}</span>
          <button
            onClick={() => onDismiss(toast.id)}
            className="shrink-0 text-nova-muted hover:text-nova-text"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}