import type { Metadata } from "next";
import { MembersView } from "@/features/members/members-view";

export const metadata: Metadata = { title: "Team" };

export default function MembersPage() {
  return <MembersView />;
}
