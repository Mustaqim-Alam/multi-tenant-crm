import {
  Settings,
  LayoutDashboard,
  Users,
  Handshake,
  ListTodo,
  UserCheck,
  LucideIcon,
} from "lucide-react";


export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  permission?: string; //No permission = everyone sees it
}

export const navItems : NavItem[] = [
  { title: "Dashboard", href: "", icon: LayoutDashboard },
  { title: "Users", href: "", icon: Users, permission: "leads.read" },
  {
    title: "Settings",
    href: "/settings/members",
    icon: Settings,
    permission: "members.invite",
  },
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
];
