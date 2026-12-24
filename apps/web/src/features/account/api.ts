import { useQuery } from "@tanstack/react-query";
import { sessionSchema } from "@bg/contracts";

export class ApiError extends Error {
  constructor(readonly status: number) { super("Request failed"); }
}

export async function accountApi(path: string, body?: unknown, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(`/api/v1/auth/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin", cache: "no-store", signal,
  });
  if (!response.ok) throw new ApiError(response.status);
  return response.json();
}

export const sessionKey = ["account-session"] as const;
export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: async ({ signal }) => {
      const { session } = await accountApi("session", undefined, signal) as { session: unknown };
      return sessionSchema.nullable().parse(session);
    }, retry: 1,
  });
}

export function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\r\n]/.test(value)) return "/";
  const path = value.split(/[?#]/)[0];
  return /^\/(?:tables\/(?:new|[0-9a-f-]{36}(?:\/edit)?)|me(?:\/tables|\/alerts|\/shelf|\/settings)?|games(?:\/[0-9a-f-]{36})?)?$/i.test(path) ? value : "/";
}

export const signinPath = (next: string) => `/signin?${new URLSearchParams({ next: safeNext(next) })}`;
export const onboardingPath = (next: string) => `/onboarding?${new URLSearchParams({ next: safeNext(next) })}`;
