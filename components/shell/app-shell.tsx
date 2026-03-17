"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Drawer, DrawerClose, DrawerContent, DrawerTrigger } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { useUiStore } from "@/stores/ui";

type NavItem = { href: string; label: string };

const nav: NavItem[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/bookings", label: "Bookings" },
  { href: "/maintenance", label: "Maintenance" },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div className="flex flex-col gap-1">
      {nav.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "rounded-(--radius) px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-(--color-accent) text-(--color-accent-foreground)"
                : "text-(--color-muted) hover:bg-(--color-secondary) hover:text-(--color-foreground)",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}

function Sidebar() {
  return (
    <aside className="hidden w-60 shrink-0 border-r border-border bg-card p-4 lg:block">
      <div className="mb-4">
        <p className="text-sm font-semibold tracking-tight">Hostel Management</p>
        <p className="mt-1 text-xs text-(--color-muted)">Ops dashboard</p>
      </div>
      <NavLinks />
    </aside>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { sidebarOpen, setSidebarOpen } = useUiStore();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-6xl">
        <Sidebar />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 border-b border-border bg-card/80 backdrop-blur">
            <div className="flex items-center justify-between px-4 py-3 lg:px-6">
              <div className="flex items-center gap-2">
                <Drawer open={sidebarOpen} onOpenChange={setSidebarOpen}>
                  <DrawerTrigger>
                    <Button variant="secondary" size="sm" className="lg:hidden">
                      Menu
                    </Button>
                  </DrawerTrigger>
                  <DrawerContent side="left" className="p-4">
                    <div className="mb-4">
                      <p className="text-sm font-semibold tracking-tight">
                        Hostel Management
                      </p>
                      <p className="mt-1 text-xs text-(--color-muted)">
                        Ops dashboard
                      </p>
                    </div>
                    <NavLinks onNavigate={() => setSidebarOpen(false)} />
                    <div className="mt-6">
                      <DrawerClose asChild>
                        <Button variant="ghost" className="w-full">
                          Close
                        </Button>
                      </DrawerClose>
                    </div>
                  </DrawerContent>
                </Drawer>

                <Link
                  href="/dashboard"
                  className="hidden text-sm font-semibold tracking-tight lg:inline"
                >
                  Dashboard
                </Link>
              </div>

              <div className="flex items-center gap-2">
                <ThemeToggle />
                <Link href="/login">
                  <Button variant="ghost" size="sm">
                    Account
                  </Button>
                </Link>
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 py-6 lg:px-6">{children}</main>
        </div>
      </div>
    </div>
  );
}

