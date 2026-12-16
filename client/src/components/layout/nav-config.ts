import {
  Settings,
  LayoutDashboard,
  Users,
  Handshake,
  ListTodo,
  UserCheck,
} from "lucide-react";

export const navItems = [
  { title: "Dashboard", href: "", icon: LayoutDashboard },
  { title: "Users", href: "", icon: Users, permissions: "leads.read" },
  {
    title: "Settings",
    href: "/settings/members",
    icon: Settings,
    permissions: "members.invite",
  },
  {
    title: "Customers",
    href: "/customers",
    icon: UserCheck,
    permissions: "customers.read",
  },
  {
    title: "Deals",
    href: "/deals",
    icon: Handshake,
    permissions: "deals.read",
  },
  { title: "Tasks", href: "/tasks", icon: ListTodo, permissions: "tasks.read" },
];
