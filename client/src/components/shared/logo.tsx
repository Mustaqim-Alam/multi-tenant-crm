import { cn } from "@/lib/utils";
import { siteConfig } from "@/config/site";

// The icon on its own (sidebar, auth pages, collapsed menus).
// Same drawing as app/icon.svg (the browser tab icon).
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("size-7 shrink-0", className)}
    >
      <rect width="32" height="32" rx="8" className="fill-emerald-600" />
      <path
        d="M7.5 23.5l5.5-5.5 4 3 6-7.5"
        className="stroke-white"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22.4 14.2c-.6-4 1.7-7 5.6-7.7.6 4-1.7 7-5.6 7.7Z"
        className="fill-emerald-200"
      />
    </svg>
  );
}

// Icon + app name, for the nav
export function Logo({
  className,
  showName = true,
}: {
  className?: string;
  showName?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      {showName ? (
        <span className="text-base font-semibold tracking-tight">
          {siteConfig.name}
        </span>
      ) : (
        // Screen readers still announce the name when only the icon shows
        <span className="sr-only">{siteConfig.name}</span>
      )}
    </span>
  );
}
