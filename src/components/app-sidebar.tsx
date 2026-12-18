"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BuildingIcon, ClipboardListIcon, FileTextIcon, HistoryIcon, LayoutDashboardIcon, ListChecksIcon, LogOutIcon, UsersIcon,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarHeader, SidebarMenu,
  SidebarMenuButton, SidebarMenuItem,
} from "@/components/ui/sidebar";
import type { Role } from "@/generated/prisma/enums";
import { logoutAction } from "@/actions/auth";

const NAV: { href: string; label: string; icon: React.ComponentType; roles: Role[] }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboardIcon, roles: ["ADMIN", "KETUA_TIM", "AUDITOR", "AUDITEE", "PIMPINAN"] },
  { href: "/penugasan", label: "Penugasan", icon: ClipboardListIcon, roles: ["ADMIN", "KETUA_TIM", "AUDITOR", "PIMPINAN"] },
  { href: "/tindak-lanjut", label: "Tindak Lanjut", icon: ListChecksIcon, roles: ["AUDITEE"] },
  { href: "/laporan", label: "Laporan", icon: FileTextIcon, roles: ["ADMIN", "KETUA_TIM", "PIMPINAN"] },
  { href: "/admin/pengguna", label: "Pengguna", icon: UsersIcon, roles: ["ADMIN"] },
  { href: "/admin/unit", label: "Unit Auditee", icon: BuildingIcon, roles: ["ADMIN"] },
  { href: "/admin/audit-log", label: "Audit Log", icon: HistoryIcon, roles: ["ADMIN"] },
];

export function AppSidebar({ role, name, roleLabel }: { role: Role; name: string; roleLabel: string }) {
  const pathname = usePathname();
  return (
    <Sidebar>
      <SidebarHeader>
        <div className="px-2 py-1">
          <div className="font-semibold">SiPantau TL</div>
          <div className="text-xs text-muted-foreground">Pemantauan Tindak Lanjut</div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.filter((n) => n.roles.includes(role)).map((n) => (
                <SidebarMenuItem key={n.href}>
                  <SidebarMenuButton asChild isActive={pathname.startsWith(n.href)}>
                    <Link href={n.href}>
                      <n.icon />
                      <span>{n.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <div className="px-2 text-sm">
          <div className="truncate font-medium">{name}</div>
          <div className="text-xs text-muted-foreground">{roleLabel}</div>
        </div>
        <form action={logoutAction}>
          <SidebarMenuButton type="submit">
            <LogOutIcon />
            <span>Keluar</span>
          </SidebarMenuButton>
        </form>
      </SidebarFooter>
    </Sidebar>
  );
}
