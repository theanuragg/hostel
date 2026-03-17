"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/cn";

export type DrawerProps = DialogPrimitive.DialogProps & {
  children: React.ReactNode;
};

export function Drawer({ children, ...props }: DrawerProps) {
  return <DialogPrimitive.Root {...props}>{children}</DialogPrimitive.Root>;
}

export function DrawerTrigger({
  children,
  asChild = true,
}: {
  children: React.ReactNode;
  asChild?: boolean;
}) {
  return <DialogPrimitive.Trigger asChild={asChild}>{children}</DialogPrimitive.Trigger>;
}

export function DrawerClose({
  children,
  asChild = true,
}: {
  children: React.ReactNode;
  asChild?: boolean;
}) {
  return <DialogPrimitive.Close asChild={asChild}>{children}</DialogPrimitive.Close>;
}

export function DrawerContent({
  className,
  children,
  side = "right",
  ...props
}: DialogPrimitive.DialogContentProps & { side?: "left" | "right" }) {
  const sideClasses =
    side === "left"
      ? "left-0 translate-x-0"
      : "right-0 translate-x-0";

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
      <DialogPrimitive.Content
        className={cn(
          "fixed top-0 z-50 h-full w-[min(420px,calc(100vw-2rem))] border border-(--color-border) bg-(--color-card) p-5 text-(--color-card-foreground) shadow-lg",
          sideClasses,
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

