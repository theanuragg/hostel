import * as React from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  className,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-(--radius) border border-dashed border-(--color-border) bg-(--color-card) p-6 text-center",
        className,
      )}
    >
      <p className="text-sm font-semibold tracking-tight">{title}</p>
      {description ? (
        <p className="mt-1 text-sm text-(--color-muted)">
          {description}
        </p>
      ) : null}
      {actionLabel && onAction ? (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

