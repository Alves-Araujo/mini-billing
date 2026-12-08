import { Link, useRouterState } from "@tanstack/react-router";
import { FileText, LayoutDashboard, Layers, Users } from "lucide-react";
import type { ReactNode } from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

const NAV = [
  { title: "Dashboard", to: "/", icon: LayoutDashboard, match: (path: string) => path === "/" },
  {
    title: "Plans",
    to: "/plans",
    icon: Layers,
    match: (path: string) => path.startsWith("/plans"),
  },
  {
    title: "Customers",
    to: "/customers",
    icon: Users,
    match: (path: string) => path.startsWith("/customers") || path.startsWith("/subscriptions"),
  },
  {
    title: "Invoices",
    to: "/invoices",
    icon: FileText,
    match: (path: string) => path.startsWith("/invoices"),
  },
] as const;

function LogoMark() {
  return (
    <span className="bg-gradient-primary flex size-8 shrink-0 items-end justify-center gap-[3px] rounded-lg pb-[7px] shadow-[var(--shadow-glow)]">
      <span className="h-[7px] w-[4px] rounded-sm bg-primary-foreground" />
      <span className="h-[12px] w-[4px] rounded-sm bg-primary-foreground" />
      <span className="h-[17px] w-[4px] rounded-sm bg-primary-foreground" />
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const current = NAV.find((item) => item.match(pathname));

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <Link to="/" className="flex items-center gap-3 px-1 py-2">
              <LogoMark />
              <span className="min-w-0 group-data-[collapsible=icon]:hidden">
                <span className="block truncate text-sm font-semibold tracking-tight">
                  Mini-Billing
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  Carrier console
                </span>
              </span>
            </Link>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Operations</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {NAV.map((item) => (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        asChild
                        isActive={item.match(pathname)}
                        tooltip={item.title}
                      >
                        <Link to={item.to}>
                          <item.icon />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <p className="px-2 pb-1 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
              Demo data · resets on reload
            </p>
          </SidebarFooter>
        </Sidebar>

        <SidebarInset className="min-w-0">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-md">
            <SidebarTrigger />
            <span className="h-4 w-px bg-border" />
            <span className="text-sm text-muted-foreground">
              {current?.title ?? "Mini-Billing"}
            </span>
          </header>
          <main
            key={pathname}
            className="animate-page-in mx-auto w-full max-w-7xl flex-1 p-6 md:p-10"
          >
            {children}
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
