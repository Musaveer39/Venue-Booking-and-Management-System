export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;

export function getOwnerToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("owner_token");
}

export async function apiFetch(path: string, options: RequestInit = {}) {
  const token = getOwnerToken();

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || err.message || "Something went wrong");
  }

  return res.json();
}
