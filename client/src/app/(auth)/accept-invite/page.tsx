import type { Metadata } from "next";
import { Suspense } from "react";
import { AcceptInvite } from "@/features/invite/accept-invite";

export const metadata: Metadata = { title: "Accept invitation" };

// useSearchParams() makes AcceptInvite depend on the URL, which only exists
// at request time. Without <Suspense>, `next build` fails for this page.
export default function AcceptInvitePage() {
  return (
    <Suspense>
      <AcceptInvite />
    </Suspense>
  );
}
