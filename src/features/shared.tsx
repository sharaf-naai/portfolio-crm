"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { ViewerDTO } from "@/contracts/access";

export const Viewer = createContext<ViewerDTO | null>(null);
export function useViewer() {
  const viewer = useContext(Viewer);
  if (!viewer) throw Error("Workspace unavailable");
  return viewer;
}

export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  if (document.documentElement.dataset.preview === "true") {
    const { sampleRequest } = await import("./sample");
    return sampleRequest(path, method, data) as T;
  }
  const response = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) {
    if (
      response.status === 401 &&
      !["/login", "/join"].includes(location.pathname)
    )
      location.replace("/login");
    throw Error(
      result.error?.message || result.message || "Request failed. Try again.",
    );
  }
  return result.data;
}

export function useData<T>(path: string | null) {
  const [revision, refresh] = useState(0);
  const [state, set] = useState<{
    path: string;
    revision: number;
    data?: T;
    error?: string;
  }>();
  const reload = useCallback(() => refresh((v) => v + 1), []);
  useEffect(() => {
    if (!path) return;
    let current = true;
    api<T>(path).then(
      (data) => {
        if (current) set({ path, revision, data });
      },
      (error) => {
        if (current) set({ path, revision, error: error.message });
      },
    );
    return () => {
      current = false;
    };
  }, [path, revision]);
  const result =
    state?.path === path && state?.revision === revision ? state : undefined;
  return { data: result?.data, error: result?.error ?? "", reload };
}
export function money(valueMinor: number, currency: string) {
  const format = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  });
  return format.format(
    valueMinor / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2),
  );
}
export const label = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
