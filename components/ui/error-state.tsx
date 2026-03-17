import * as React from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";

export function ErrorState({
  title = "Something went wrong",
  message,
  retryLabel = "Retry",
  onRetry,
  className,
}: {
  title?: string;
  message?: string;
  retryLabel?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-(--radius) border border-(--color-border) bg-(--color-card) p-6",
        className,
      )}
    >
      <p className="text-sm font-semibold tracking-tight text-(--color-danger)">
        {title}
      </p>
      {message ? (
        <p className="mt-2 text-sm text-(--color-muted)">{message}</p>
      ) : null}
      {onRetry ? (
        <div className="mt-4">
          <Button variant="secondary" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

