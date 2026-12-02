import type { ReactNode } from "react";
import { Bookmark } from "lucide-react";
import { cn } from "@/lib/utils";
import "./loading.css";

export function LoadingStatus({ children, className }: { children: ReactNode; className?: string }) {
  return <span role="status" className={cn("loading-status", className)}>{children}</span>;
}

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("loading-skeleton", className)} />;
}

export function LoadingIndicator() {
  return <span aria-hidden="true" className="loading-indicator" />;
}

export function PendingLabel({ pending, label, children }: {
  pending: boolean;
  label: string;
  children: ReactNode;
}) {
  return <span className="loading-action" data-pending={pending || undefined}>
    <span className="loading-action-idle" aria-hidden={pending || undefined}>{children}</span>
    <span className="loading-action-pending" aria-hidden={!pending}>{label}</span>
  </span>;
}

export function AppLoading() {
  return <main className="loading-app">
    <LoadingStatus className="loading-app-mark">
      <Bookmark size={36} fill="currentColor" strokeWidth={0} aria-hidden="true" />
      <span className="sr-only">Carregando o Loti…</span>
    </LoadingStatus>
  </main>;
}

export function ProcessLoading({ label, progress }: {
  label: string;
  progress?: { completed: number; total: number };
}) {
  const determined = progress && progress.total > 0 && progress.completed >= 0 && progress.completed <= progress.total
    && Number.isFinite(progress.completed) && Number.isFinite(progress.total);

  return <progress className="loading-progress" aria-label={label}
    max={determined ? progress.total : undefined} value={determined ? progress.completed : undefined} />;
}
