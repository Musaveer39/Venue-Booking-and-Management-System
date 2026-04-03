"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

type Hall = {
  id: string;
  owner_name: string;
  name: string;
  address?: string;
  is_approved: boolean;
};

type Owner = {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  city_id: string;
};

type City = {
  id: string;
  name: string;
};

function getErrorText(data: any) {
  if (Array.isArray(data?.detail))
    return data.detail.map((e: any) => e.msg).join(", ");
  if (typeof data?.detail === "string") return data.detail;
  if (typeof data?.message === "string") return data.message;
  return "Something went wrong";
}

export default function AdminHallsPage() {
  const router = useRouter();

  const [halls, setHalls] = useState<Hall[]>([]);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  // ✅ Search halls
  const [hallSearch, setHallSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ENABLED" | "DISABLED">(
    "ALL"
  );

  // ✅ pagination
  const PAGE_SIZE = 20;
  const [page, setPage] = useState(1);

  // ✅ Add Hall Modal
  const [showAddHall, setShowAddHall] = useState(false);
  const [ownerSearch, setOwnerSearch] = useState("");
  const [selectedOwnerId, setSelectedOwnerId] = useState("");
  const [hallName, setHallName] = useState("");

  // ✅ Premium theme
  const goldBorder =
    "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
  const goldGlow =
    "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
  const goldButton = "bg-gradient-to-r from-[#D4AF37] to-[#B8860B]";

  // ✅ protect admin routes
  const protectAdmin = () => {
    const token = localStorage.getItem("admin_token");
    if (!token) {
      router.push("/admin");
      return null;
    }
    return token;
  };

  const load = async () => {
    const token = protectAdmin();
    if (!token) return;

    try {
      setLoading(true);
      setPageError("");

      const [hallsRes, ownersRes, citiesRes] = await Promise.all([
        fetch(`${API}/admin/halls`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API}/admin/owners`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API}/admin/cities`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (hallsRes.status === 401 || ownersRes.status === 401 || citiesRes.status === 401) {
        localStorage.removeItem("admin_token");
        router.push("/admin");
        return;
      }

      const hallsData = await hallsRes.json().catch(() => []);
      const ownersData = await ownersRes.json().catch(() => []);
      const citiesData = await citiesRes.json().catch(() => []);

      if (!hallsRes.ok) {
        setPageError(getErrorText(hallsData));
        setHalls([]);
      } else {
        setHalls(Array.isArray(hallsData) ? hallsData : []);
      }

      setOwners(Array.isArray(ownersData) ? ownersData : []);
      setCities(Array.isArray(citiesData) ? citiesData : []);
    } catch {
      setPageError("Failed to load halls / owners / cities");
      setHalls([]);
      setOwners([]);
      setCities([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    protectAdmin();
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ✅ City name from id
  const getCityName = (cityId?: string) => {
    if (!cityId) return "—";
    return cities.find((c) => c.id === cityId)?.name || "—";
  };

  // ✅ Selected Owner
  const selectedOwner = useMemo(
    () => owners.find((o) => o.id === selectedOwnerId),
    [owners, selectedOwnerId]
  );

  // ✅ Selected City (same as owner city)
  const selectedCity = useMemo(() => {
    if (!selectedOwner?.city_id) return null;
    return cities.find((c) => c.id === selectedOwner.city_id) || null;
  }, [cities, selectedOwner]);

  // ✅ Enable / Disable Hall
  const setHallStatus = async (hallId: string, approved: boolean) => {
    const token = protectAdmin();
    if (!token) return;

    try {
      const res = await fetch(
        `${API}/admin/halls/${hallId}/approve?approved=${approved}`,
        {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (res.status === 401) {
        localStorage.removeItem("admin_token");
        router.push("/admin");
        return;
      }

      if (!res.ok) {
        const e = await res.json().catch(() => null);
        alert(e?.detail || "Failed to update hall status");
        return;
      }

      await load();
    } catch {
      alert("Failed to update hall status");
    }
  };

  // ✅ Filter Owners (modal dropdown)
  const filteredOwners = useMemo(() => {
    const q = ownerSearch.toLowerCase().trim();
    if (!q) return owners;

    return owners.filter(
      (o) =>
        (o.full_name || "").toLowerCase().includes(q) ||
        (o.email || "").toLowerCase().includes(q) ||
        (o.phone || "").toLowerCase().includes(q)
    );
  }, [owners, ownerSearch]);

  // ✅ Filter Halls
  const filteredHalls = useMemo(() => {
    let list = [...halls];

    if (statusFilter === "ENABLED") list = list.filter((h) => h.is_approved);
    if (statusFilter === "DISABLED") list = list.filter((h) => !h.is_approved);

    const q = hallSearch.toLowerCase().trim();
    if (!q) return list;

    return list.filter((h) => {
      return (
        (h.name || "").toLowerCase().includes(q) ||
        (h.owner_name || "").toLowerCase().includes(q) ||
        (h.address || "").toLowerCase().includes(q) ||
        (h.is_approved ? "enabled" : "disabled").includes(q)
      );
    });
  }, [halls, hallSearch, statusFilter]);

  // ✅ reset page when search/filter changes
  useEffect(() => {
    setPage(1);
  }, [hallSearch, statusFilter]);

  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(filteredHalls.length / PAGE_SIZE));
  }, [filteredHalls.length]);

  const pageHalls = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredHalls.slice(start, start + PAGE_SIZE);
  }, [filteredHalls, page]);

  // ✅ Add Hall
  const addHall = async () => {
    const token = protectAdmin();
    if (!token) return;

    if (!hallName.trim()) return alert("Enter Hall Name");
    if (!selectedOwnerId) return alert("Select Owner");
    if (!selectedOwner?.city_id) return alert("Owner city_id missing");

    try {
      const payload = {
        owner_id: selectedOwnerId,
        name: hallName.trim(),
        city_id: selectedOwner.city_id,

        // ✅ minimal defaults (owner will update later)
        address: "",
        capacity: 0,
        pricing_model: "RENT",
        price_half_day: 0,
        price_full_day: 0,
        price_per_person_veg: 0,
        price_per_person_nonveg: 0,
      };

      const res = await fetch(`${API}/admin/halls`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        localStorage.removeItem("admin_token");
        router.push("/admin");
        return;
      }

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        alert(data?.detail || "Failed to add hall");
        return;
      }

      setShowAddHall(false);
      setHallName("");
      setSelectedOwnerId("");
      setOwnerSearch("");

      await load();
    } catch {
      alert("Something went wrong while adding hall");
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
                      Halls
                    </h1>
                    <p className="text-zinc-600 mt-2">
                      Enable/disable halls and assign owners 🏛️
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
                      onClick={() => setShowAddHall(true)}
                      className={`px-5 py-3 rounded-2xl font-medium text-black transition-all
                      hover:shadow-xl hover:-translate-y-0.5 ${goldButton}`}
                    >
                      + Add Hall
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* ✅ SEARCH + FILTER */}
            <div
              className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}
            >
              <div
                className={`absolute inset-0 rounded-[34px] opacity-[0.05] blur-md ${goldGlow}`}
              />

              <div className="relative rounded-[32px] bg-white/80 backdrop-blur-xl border border-white/40 p-5">
                <div className="flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between">
                  <div className="flex-1">
                    <input
                      value={hallSearch}
                      onChange={(e) => setHallSearch(e.target.value)}
                      placeholder="Search halls by name / owner / address / status..."
                      className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-white outline-none
                      focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm text-zinc-600">Status:</span>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as any)}
                      className="px-4 py-3 rounded-2xl border border-zinc-200 bg-white outline-none
                      focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                    >
                      <option value="ALL">All</option>
                      <option value="ENABLED">Enabled</option>
                      <option value="DISABLED">Disabled</option>
                    </select>
                  </div>

                  <div className="text-sm text-zinc-600">
                    Total{" "}
                    <span className="font-semibold text-zinc-900">
                      {filteredHalls.length}
                    </span>{" "}
                    halls
                  </div>
                </div>
              </div>
            </div>

            {/* ✅ ERROR */}
            {pageError && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
                <p className="text-sm font-medium text-rose-700">{pageError}</p>
              </div>
            )}

            {/* ✅ TABLE */}
            <div
              className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}
            >
              <div
                className={`absolute inset-0 rounded-[34px] opacity-[0.05] blur-md ${goldGlow}`}
              />

              <div className="relative rounded-[32px] bg-white/85 backdrop-blur-xl border border-white/40 overflow-hidden">
                <div className="p-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-zinc-900">
                      Halls Directory
                    </h2>
                    <p className="text-sm text-zinc-600 mt-1">
                      Showing{" "}
                      <span className="font-semibold text-zinc-900">
                        {pageHalls.length}
                      </span>{" "}
                      of{" "}
                      <span className="font-semibold text-zinc-900">
                        {filteredHalls.length}
                      </span>{" "}
                      halls
                    </p>
                  </div>

                  {/* ✅ Pagination */}
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="px-4 py-2 rounded-2xl border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      ← Previous
                    </button>

                    <div className="text-sm text-zinc-600">
                      Page{" "}
                      <span className="font-semibold text-zinc-900">{page}</span>{" "}
                      /{" "}
                      <span className="font-semibold text-zinc-900">
                        {totalPages}
                      </span>
                    </div>

                    <button
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      disabled={page >= totalPages}
                      className={`px-4 py-2 rounded-2xl font-medium text-black transition-all
                      hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 ${goldButton}`}
                    >
                      Next →
                    </button>
                  </div>
                </div>

                {loading ? (
                  <div className="p-6 space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className="h-14 bg-zinc-100 animate-pulse rounded-2xl"
                      />
                    ))}
                  </div>
                ) : pageHalls.length === 0 ? (
                  <div className="text-center text-zinc-500 py-14">
                    No halls found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-zinc-50 border-t border-b border-zinc-200">
                        <tr className="text-left text-zinc-600">
                          <th className="px-6 py-4 font-medium">Hall</th>
                          <th className="px-6 py-4 font-medium">Owner</th>
                          <th className="px-6 py-4 font-medium">Address</th>
                          <th className="px-6 py-4 font-medium">Status</th>
                          <th className="px-6 py-4 font-medium text-right">
                            Action
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {pageHalls.map((h) => (
                          <tr
                            key={h.id}
                            className="border-b border-zinc-100 hover:bg-zinc-50/70 transition"
                          >
                            <td className="px-6 py-4">
                              <div className="font-semibold text-zinc-900">
                                {h.name}
                              </div>
                              <div className="text-xs text-zinc-500 font-mono break-all mt-1">
                                {h.id}
                              </div>
                            </td>

                            <td className="px-6 py-4">
                              <div className="text-zinc-800 font-medium">
                                {h.owner_name || "—"}
                              </div>
                            </td>

                            <td className="px-6 py-4">
                              <div className="text-zinc-600">
                                {h.address || "—"}
                              </div>
                            </td>

                            <td className="px-6 py-4">
                              <span
                                className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                                  h.is_approved
                                    ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                                    : "bg-rose-100 text-rose-700 border-rose-200"
                                }`}
                              >
                                {h.is_approved ? "Enabled" : "Disabled"}
                              </span>
                            </td>

                            <td className="px-6 py-4 text-right">
                              {h.is_approved ? (
                                <button
                                  onClick={() => setHallStatus(h.id, false)}
                                  className="px-4 py-2 rounded-2xl font-medium border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 transition"
                                >
                                  Disable
                                </button>
                              ) : (
                                <button
                                  onClick={() => setHallStatus(h.id, true)}
                                  className={`px-4 py-2 rounded-2xl font-medium text-black transition-all
                                  hover:shadow-lg hover:-translate-y-0.5 ${goldButton}`}
                                >
                                  Enable
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* ✅ ADD HALL MODAL */}
            {showAddHall && (
              <Modal
                title="Add Hall"
                onClose={() => setShowAddHall(false)}
                goldBorder={goldBorder}
                goldGlow={goldGlow}
              >
                <Field label="Hall Name">
                  <TextInput
                    placeholder="Enter hall name"
                    value={hallName}
                    onChange={setHallName}
                  />
                </Field>

                <Field label="Search Owner">
                  <TextInput
                    placeholder="Search owner by name/email/phone..."
                    value={ownerSearch}
                    onChange={setOwnerSearch}
                  />
                </Field>

                <Field label="Select Owner">
                  <select
                    className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-white outline-none
                    focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                    value={selectedOwnerId}
                    onChange={(e) => setSelectedOwnerId(e.target.value)}
                  >
                    <option value="">Select Owner</option>
                    {filteredOwners.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.full_name} ({o.email})
                      </option>
                    ))}
                  </select>
                </Field>

                <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
                  <p className="text-sm text-zinc-600">
                    <span className="font-semibold text-zinc-900">City:</span>{" "}
                    {selectedCity ? (
                      <span className="font-medium text-zinc-900">
                        {selectedCity.name}
                      </span>
                    ) : selectedOwner ? (
                      <span className="text-rose-700 font-medium">
                        City not found for owner_city_id ({selectedOwner.city_id})
                      </span>
                    ) : (
                      <span className="text-zinc-500">Select an owner</span>
                    )}
                  </p>
                </div>

                <button
                  className={`w-full mt-5 px-6 py-3 rounded-2xl font-medium text-black transition-all
                  hover:shadow-xl hover:-translate-y-0.5 ${goldButton}`}
                  onClick={addHall}
                >
                  Create Hall ✅
                </button>
              </Modal>
            )}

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

/* -------------------- UI Components -------------------- */

function TextInput({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <input
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-white outline-none
      focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
    />
  );
}

function Field({ label, children }: { label: string; children: any }) {
  return (
    <div className="mt-4">
      <p className="text-sm font-medium text-zinc-700 mb-2">{label}</p>
      {children}
    </div>
  );
}

function Modal({
  title,
  children,
  onClose,
  goldBorder,
  goldGlow,
}: {
  title: string;
  children: any;
  onClose: () => void;
  goldBorder: string;
  goldGlow: string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />

      <div className="relative w-full max-w-lg">
        <div
          className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}
        >
          <div
            className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`}
          />

          <div className="relative rounded-[32px] bg-white/90 backdrop-blur-xl border border-white/40 overflow-hidden p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-zinc-900">{title}</h3>

              <button
                onClick={onClose}
                className="px-3 py-1.5 rounded-xl border border-zinc-200 hover:bg-zinc-50 transition"
              >
                ✕
              </button>
            </div>

            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
