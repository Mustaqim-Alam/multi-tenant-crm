// Where to send the user after they log in. Used by "log in to accept this
// invitation": the invite page saves its URL here, login sends them back.
// sessionStorage is per-tab, so this never leaks into another tab.

const KEY = "afterLogin";

export function setAfterLogin(path: string) {
  sessionStorage.setItem(KEY, path);
}

export function clearAfterLogin() {
  sessionStorage.removeItem(KEY);
}

// Not removed here: login's redirect effect and submit handler can both read
// it. The page it points to calls clearAfterLogin() once it opens.
export function getAfterLogin(): string {
  const path = sessionStorage.getItem(KEY);
  // Only same-site paths: "//evil.com" or "https://..." would be an open redirect
  return path && path.startsWith("/") && !path.startsWith("//")
    ? path
    : "/dashboard";
}
