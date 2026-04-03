"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type City = {
  id: string;
  name: string;
  state: string;
};

function getErrorText(data: any) {
  if (Array.isArray(data?.detail))
    return data.detail.map((e: any) => e.msg).join(", ");
  if (typeof data?.detail === "string") return data.detail;
  if (typeof data?.message === "string") return data.message;
  return "Something went wrong";
}

export default function CitiesPage() {
  const router = useRouter();

  const [cities, setCities] = useState<City[]>([]);
  const [name, setName] = useState("");
  const [stateName, setStateName] = useState("");

  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  // ✅ Premium theme
  const goldBorder =
    "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
  const goldGlow =
    "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
  const goldButton = "bg-gradient-to-r from-[#D4AF37] to-[#B8860B]";

  // ✅ Auth fetch helper
  const authFetch = async (url: string, options: RequestInit = {}) => {
    const token = localStorage.getItem("admin_token");

    if (!token) {
      router.push("/admin");
      throw new Error("No admin token");
    }

    const res = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    if (res.status === 401) {
      localStorage.removeItem("admin_token");
      router.push("/admin");
      throw new Error("Unauthorized");
    }

    return res;
  };

  const loadCities = async () => {
    setError("");
    setMsg("");
    setLoading(true);

    try {
      const res = await authFetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/cities`
      );

      const data = await res.json().catch(() => []);

      if (!res.ok) {
        setError(getErrorText(data) || "Failed to fetch cities");
        setCities([]);
        return;
      }

      setCities(Array.isArray(data) ? data : []);
    } catch (err: any) {
      // ✅ if redirected due to token issue, stop
      if (
        String(err?.message || "").toLowerCase().includes("unauthorized") ||
        String(err?.message || "").toLowerCase().includes("no admin token")
      ) {
        return;
      }

      setError("Network error while loading cities");
      setCities([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // ✅ protect route
    const token = localStorage.getItem("admin_token");
    if (!token) {
      router.push("/admin");
      return;
    }

    loadCities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addCity = async () => {
    setError("");
    setMsg("");

    if (!name.trim() || !stateName.trim()) {
      setError("City name and state are required");
      return;
    }

    try {
      setAdding(true);

      const res = await authFetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/cities`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            state: stateName.trim(),
          }),
        }
      );

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(getErrorText(data) || "Failed to add city");
        return;
      }

      setMsg("✅ City added successfully!");
      setName("");
      setStateName("");

      // ✅ refresh list without reload
      await loadCities();
    } catch (err: any) {
      if (String(err?.message || "").toLowerCase().includes("unauthorized"))
        return;

      setError("Network error while adding city");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white dark:bg-white">
      <div className="min-h-screen bg-gradient-to-b from-zinc-50 via-white to-zinc-100">
        <div className="w-full px-4 sm:px-8 py-10">
          <div className="max-w-6xl mx-auto space-y-8">
            {/* ✅ HEADER */}
            <div
              className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}
            >
              <div
                className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`}
              />

              <div className="relative rounded-[32px] bg-white/75 backdrop-blur-xl border border-white/40 px-6 py-6 sm:px-8 sm:py-7">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">
                      Cities
                    </h1>
                    <p className="text-zinc-600 mt-2">
                      Add and manage supported cities for Momentra ✨
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={() => router.push("/admin/dashboard")}
                      className="px-5 py-3 rounded-2xl font-medium border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 transition"
                    >
                      ← Dashboard
                    </button>

                    <button
                      onClick={loadCities}
                      className={`px-5 py-3 rounded-2xl font-medium text-black transition-all
                      hover:shadow-xl hover:-translate-y-0.5 ${goldButton}`}
                    >
                      Refresh ↻
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* ✅ ADD CITY BOX */}
            <div
              className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}
            >
              <div
                className={`absolute inset-0 rounded-[34px] opacity-[0.06] blur-md ${goldGlow}`}
              />

              <div className="relative rounded-[32px] bg-white/80 backdrop-blur-xl border border-white/40 p-6 sm:p-8">
                <h2 className="text-lg font-semibold text-zinc-900">
                  Add New City
                </h2>
                <p className="text-sm text-zinc-600 mt-1">
                  Enter city and state to add it into listings.
                </p>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <input
                    placeholder="City (Eg: Bengaluru)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="px-4 py-3 rounded-2xl border border-zinc-200 bg-white outline-none
                    focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                  />

                  <input
                    placeholder="State (Eg: Karnataka)"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="px-4 py-3 rounded-2xl border border-zinc-200 bg-white outline-none
                    focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                  />

                  <button
                    onClick={addCity}
                    disabled={adding}
                    className={`px-6 py-3 rounded-2xl font-medium text-black transition-all
                    hover:shadow-xl hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 ${goldButton}`}
                  >
                    {adding ? "Adding..." : "Add City →"}
                  </button>
                </div>

                {/* Alerts */}
                {error && (
                  <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
                    <p className="text-sm font-medium text-rose-700">{error}</p>
                  </div>
                )}

                {msg && (
                  <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                    <p className="text-sm font-medium text-emerald-700">
                      {msg}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* ✅ LIST */}
            <div
              className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}
            >
              <div
                className={`absolute inset-0 rounded-[34px] opacity-[0.06] blur-md ${goldGlow}`}
              />

              <div className="relative rounded-[32px] bg-white/80 backdrop-blur-xl border border-white/40 p-6 sm:p-8">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-zinc-900">
                      All Cities
                    </h2>
                    <p className="text-sm text-zinc-600 mt-1">
                      Total:{" "}
                      <span className="font-semibold text-zinc-900">
                        {cities.length}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Loading */}
                {loading && (
                  <div className="mt-6 space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className="h-14 rounded-2xl bg-zinc-100 animate-pulse"
                      />
                    ))}
                  </div>
                )}

                {/* Empty */}
                {!loading && cities.length === 0 && !error && (
                  <div className="text-center text-zinc-500 py-12">
                    No cities found.
                  </div>
                )}

                {/* Cities */}
                {!loading && cities.length > 0 && (
                  <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {cities.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm hover:shadow-md transition"
                      >
                        <h3 className="text-lg font-semibold text-zinc-900">
                          {c.name}
                        </h3>
                        <p className="text-sm text-zinc-600 mt-1">{c.state}</p>

                        <p className="text-xs text-zinc-500 mt-4 font-mono break-all">
                          City ID: {c.id}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <p className="text-xs text-zinc-500 text-center pt-2">
              Admin Panel • Powered by{" "}
              <span className="font-semibold text-zinc-900">Momentra</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
