import {
  Settings,
  LayoutDashboard,
  Users,
  Handshake,
  ListTodo,
  UserCheck,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  permission?: string; //No permission = everyone sees it
};

export const navItems: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Leads", href: "/leads", icon: Users, permission: "leads.read" },
  {
    title: "Customers",
    href: "/customers",
    icon: UserCheck,
    permission: "customers.read",
  },
  {
    title: "Deals",
    href: "/deals",
    icon: Handshake,
    permission: "deals.read",
  },
  { title: "Tasks", href: "/tasks", icon: ListTodo, permission: "tasks.read" },
  {
    title: "Settings",
    href: "/settings/members",
    icon: Settings,
    permission: "members.invite",
  },
];
