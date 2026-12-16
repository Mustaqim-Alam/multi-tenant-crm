// One place for every request to the Express
// - Keeps the access token in memory (not localstorage: JS-readable storage is what XSS attacks )
// - Adds "Authorization" Bearer <Token>" to every request
// - On a 401, refreshes the access token and retries the request

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

// Single flight: if 5 requests get a 401 at the smae, they all wait for
// ONE refresh call. the server rotated the refresh token on every use, so two
// parallel refreshes would make the second one fail and log the user out

let refreshPromise: Promise<string | null> | null = null;

export function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = fetch("/api/auth/refresh-token", {
      method: "POST",
      credentials: "include",
    })
      .then(async (res) =>
        res.ok ? ((await res.json()).accessToken as string) : null,
      )
      .catch(() => null)
      .then((token) => {
        accessToken = token;
        return token;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

type requestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
};

export async function api<T>(
  path: string,
  options: requestOptions = {},
  retry = true,
): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: options.method ?? "GET",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  //Access token expired (they live 15 min): get a new one, then try once more
  if (res.status === 401 && retry) {
    const newToken = await refreshAccessToken();
    if (newToken) return api<T>(path, options, false);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      data?.message ?? "Something went wrong",
      data,
    );
  }
  return data as T;
}
