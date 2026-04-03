"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

type Owner = {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  login_id: string;
  is_active: boolean;
  city_id?: string;
};

type City = {
  id: string;
  name: string;
  state?: string;
};

function getErrorText(data: any) {
  if (Array.isArray(data?.detail))
    return data.detail.map((e: any) => e.msg).join(", ");
  if (typeof data?.detail === "string") return data.detail;
  if (typeof data?.message === "string") return data.message;
  return "Something went wrong";
}

export default function OwnersPage() {
  const router = useRouter();

  const [owners, setOwners] = useState<Owner[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  // ✅ Search owners
  const [ownerSearch, setOwnerSearch] = useState("");

  // ✅ Pagination
  const PAGE_SIZE = 20;
  const [page, setPage] = useState(1);

  // ✅ Add Owner Modal
  const [showAddOwner, setShowAddOwner] = useState(false);
  const [addOwnerForm, setAddOwnerForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    login_id: "",
    password: "",
    city_id: "",
  });
  const [addCitySearch, setAddCitySearch] = useState("");

  // ✅ Edit Owner Modal
  const [showEditOwner, setShowEditOwner] = useState(false);
  const [editOwnerForm, setEditOwnerForm] = useState({
    id: "",
    full_name: "",
    email: "",
    phone: "",
    password: "",
    is_active: true,
    city_id: "",
  });
  const [editCitySearch, setEditCitySearch] = useState("");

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

  const fetchAll = async () => {
    const token = protectAdmin();
    if (!token) return;

    try {
      setLoading(true);
      setPageError("");

      const [ownersRes, citiesRes] = await Promise.all([
        fetch(`${API}/admin/owners`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API}/admin/cities`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      // ✅ handle 401 for any API
      if (ownersRes.status === 401 || citiesRes.status === 401) {
        localStorage.removeItem("admin_token");
        router.push("/admin");
        return;
      }

      const ownersData = await ownersRes.json().catch(() => []);
      const citiesData = await citiesRes.json().catch(() => []);

      if (!ownersRes.ok) {
        setPageError(getErrorText(ownersData));
        setOwners([]);
      } else {
        setOwners(Array.isArray(ownersData) ? ownersData : []);
      }

      if (!citiesRes.ok) {
        setCities([]);
      } else {
        setCities(Array.isArray(citiesData) ? citiesData : []);
      }
    } catch {
      setPageError("Failed to load owners/cities");
      setOwners([]);
      setCities([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    protectAdmin(); // ✅ redirect immediately if no token
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ✅ City name helper
  const getCityName = (city_id?: string) => {
    if (!city_id) return "—";
    const c = cities.find((x) => x.id === city_id);
    return c?.name || "—";
  };

  // ✅ Owners filtering
  const filteredOwners = useMemo(() => {
    const q = ownerSearch.toLowerCase().trim();
    if (!q) return owners;

    return owners.filter((o) => {
      const cityName = getCityName(o.city_id).toLowerCase();
      return (
        (o.full_name || "").toLowerCase().includes(q) ||
        (o.email || "").toLowerCase().includes(q) ||
        (o.phone || "").toLowerCase().includes(q) ||
        (o.login_id || "").toLowerCase().includes(q) ||
        cityName.includes(q)
      );
    });
  }, [owners, ownerSearch, cities]);

  // ✅ reset page when search changes
  useEffect(() => {
    setPage(1);
  }, [ownerSearch]);

  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(filteredOwners.length / PAGE_SIZE));
  }, [filteredOwners.length]);

  const pageOwners = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredOwners.slice(start, start + PAGE_SIZE);
  }, [filteredOwners, page]);

  // ✅ City filtered (Add)
  const filteredAddCities = useMemo(() => {
    const q = addCitySearch.toLowerCase().trim();
    if (!q) return cities;
    return cities.filter((c) => c.name.toLowerCase().includes(q));
  }, [cities, addCitySearch]);

  // ✅ City filtered (Edit)
  const filteredEditCities = useMemo(() => {
    const q = editCitySearch.toLowerCase().trim();
    if (!q) return cities;
    return cities.filter((c) => c.name.toLowerCase().includes(q));
  }, [cities, editCitySearch]);

  // ✅ Add Owner
  const addOwner = async () => {
    const token = protectAdmin();
    if (!token) return;

    if (!addOwnerForm.full_name.trim()) return alert("Enter Full Name");
    if (!addOwnerForm.email.trim()) return alert("Enter Email");
    if (!addOwnerForm.phone.trim()) return alert("Enter Phone");
    if (!addOwnerForm.login_id.trim()) return alert("Enter Login ID");
    if (!addOwnerForm.password.trim()) return alert("Enter Password");
    if (!addOwnerForm.city_id) return alert("Select City");

    try {
      const res = await fetch(`${API}/admin/owners`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(addOwnerForm),
      });

      if (res.status === 401) {
        localStorage.removeItem("admin_token");
        router.push("/admin");
        return;
      }

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        alert(data?.detail || "Failed to add owner");
        return;
      }

      setShowAddOwner(false);
      setAddOwnerForm({
        full_name: "",
        email: "",
        phone: "",
        login_id: "",
        password: "",
        city_id: "",
      });
      setAddCitySearch("");
      await fetchAll();
    } catch {
      alert("Something went wrong while adding owner");
    }
  };

  // ✅ Open Edit Modal
  const openEditOwner = (owner: Owner) => {
    setEditOwnerForm({
      id: owner.id,
      full_name: owner.full_name,
      email: owner.email,
      phone: owner.phone,
      password: "",
      is_active: owner.is_active,
      city_id: owner.city_id || "",
    });

    setEditCitySearch("");
    setShowEditOwner(true);
  };

  // ✅ Update Owner
  const updateOwner = async () => {
    const token = protectAdmin();
    if (!token) return;

    if (!editOwnerForm.full_name.trim()) return alert("Enter Full Name");
    if (!editOwnerForm.email.trim()) return alert("Enter Email");
    if (!editOwnerForm.phone.trim()) return alert("Enter Phone");
    if (!editOwnerForm.city_id) return alert("Select City");

    try {
      const res = await fetch(`${API}/admin/owners/${editOwnerForm.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          full_name: editOwnerForm.full_name,
          email: editOwnerForm.email,
          phone: editOwnerForm.phone,
          city_id: editOwnerForm.city_id,
          is_active: editOwnerForm.is_active,
          password: editOwnerForm.password || null,
        }),
      });

      if (res.status === 401) {
        localStorage.removeItem("admin_token");
        router.push("/admin");
        return;
      }

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        alert(data?.detail || "Failed to update owner");
        return;
      }

      setShowEditOwner(false);
      await fetchAll();
    } catch {
      alert("Something went wrong while updating owner");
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
                      Hall Owners
                    </h1>
                    <p className="text-zinc-600 mt-2">
                      Search, add and manage hall owners in Momentra 👑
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
                      onClick={() => setShowAddOwner(true)}
                      className={`px-5 py-3 rounded-2xl font-medium text-black transition-all
                      hover:shadow-xl hover:-translate-y-0.5 ${goldButton}`}
                    >
                      + Add Owner
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* ✅ SEARCH BAR */}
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
                      value={ownerSearch}
                      onChange={(e) => setOwnerSearch(e.target.value)}
                      placeholder="Search owner by name / email / phone / login id / city..."
                      className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-white outline-none
                      focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                    />
                  </div>

                  <div className="text-sm text-zinc-600">
                    Total{" "}
                    <span className="font-semibold text-zinc-900">
                      {filteredOwners.length}
                    </span>{" "}
                    owners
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
                      Owners Directory
                    </h2>
                    <p className="text-sm text-zinc-600 mt-1">
                      Showing{" "}
                      <span className="font-semibold text-zinc-900">
                        {pageOwners.length}
                      </span>{" "}
                      of{" "}
                      <span className="font-semibold text-zinc-900">
                        {filteredOwners.length}
                      </span>{" "}
                      owners
                    </p>
                  </div>

                  {/* Pagination */}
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
                ) : pageOwners.length === 0 ? (
                  <div className="text-center text-zinc-500 py-14">
                    No owners found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-zinc-50 border-t border-b border-zinc-200">
                        <tr className="text-left text-zinc-600">
                          <th className="px-6 py-4 font-medium">Owner</th>
                          <th className="px-6 py-4 font-medium">Contact</th>
                          <th className="px-6 py-4 font-medium">Login</th>
                          <th className="px-6 py-4 font-medium">City</th>
                          <th className="px-6 py-4 font-medium">Status</th>
                          <th className="px-6 py-4 font-medium text-right">
                            Action
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {pageOwners.map((o) => (
                          <tr
                            key={o.id}
                            className="border-b border-zinc-100 hover:bg-zinc-50/70 transition"
                          >
                            <td className="px-6 py-4">
                              <div className="font-semibold text-zinc-900">
                                {o.full_name}
                              </div>
                              <div className="text-xs text-zinc-500 font-mono break-all mt-1">
                                {o.id}
                              </div>
                            </td>

                            <td className="px-6 py-4">
                              <div className="text-zinc-800">{o.email}</div>
                              <div className="text-zinc-600">{o.phone}</div>
                            </td>

                            <td className="px-6 py-4">
                              <span className="px-3 py-1 rounded-full bg-zinc-100 border border-zinc-200 text-zinc-700 font-medium">
                                {o.login_id}
                              </span>
                            </td>

                            <td className="px-6 py-4">
                              <span className="text-zinc-800 font-medium">
                                {getCityName(o.city_id)}
                              </span>
                            </td>

                            <td className="px-6 py-4">
                              <span
                                className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                                  o.is_active
                                    ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                                    : "bg-rose-100 text-rose-700 border-rose-200"
                                }`}
                              >
                                {o.is_active ? "Active" : "Inactive"}
                              </span>
                            </td>

                            <td className="px-6 py-4 text-right">
                              <button
                                onClick={() => openEditOwner(o)}
                                className={`px-4 py-2 rounded-2xl font-medium text-black transition-all
                                hover:shadow-lg hover:-translate-y-0.5 ${goldButton}`}
                              >
                                Edit ✏️
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* ✅ Add Owner Modal */}
            {showAddOwner && (
              <Modal
                title="Add Owner"
                onClose={() => setShowAddOwner(false)}
                goldBorder={goldBorder}
                goldGlow={goldGlow}
              >
                <Field label="Full Name">
                  <TextInput
                    placeholder="Enter full name"
                    value={addOwnerForm.full_name}
                    onChange={(v) =>
                      setAddOwnerForm({ ...addOwnerForm, full_name: v })
                    }
                  />
                </Field>

                <Field label="Email">
                  <TextInput
                    placeholder="Enter email"
                    value={addOwnerForm.email}
                    onChange={(v) =>
                      setAddOwnerForm({ ...addOwnerForm, email: v })
                    }
                  />
                </Field>

                <Field label="Phone">
                  <TextInput
                    placeholder="Enter phone"
                    value={addOwnerForm.phone}
                    onChange={(v) =>
                      setAddOwnerForm({ ...addOwnerForm, phone: v })
                    }
                  />
                </Field>

                <Field label="Login ID">
                  <TextInput
                    placeholder="Enter login id"
                    value={addOwnerForm.login_id}
                    onChange={(v) =>
                      setAddOwnerForm({ ...addOwnerForm, login_id: v })
                    }
                  />
                </Field>

                <Field label="Password">
                  <TextInput
                    placeholder="Enter password"
                    value={addOwnerForm.password}
                    onChange={(v) =>
                      setAddOwnerForm({ ...addOwnerForm, password: v })
                    }
                  />
                </Field>

                <Field label="Search City">
                  <TextInput
                    placeholder="Search city..."
                    value={addCitySearch}
                    onChange={setAddCitySearch}
                  />
                </Field>

                <Field label="Select City">
                  <select
                    className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-white outline-none
                    focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                    value={addOwnerForm.city_id}
                    onChange={(e) =>
                      setAddOwnerForm({
                        ...addOwnerForm,
                        city_id: e.target.value,
                      })
                    }
                  >
                    <option value="">Select City</option>
                    {filteredAddCities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <button
                  className={`w-full mt-4 px-6 py-3 rounded-2xl font-medium text-black transition-all
                  hover:shadow-xl hover:-translate-y-0.5 ${goldButton}`}
                  onClick={addOwner}
                >
                  Add Owner ✅
                </button>
              </Modal>
            )}

            {/* ✅ Edit Owner Modal */}
            {showEditOwner && (
              <Modal
                title="Edit Owner"
                onClose={() => setShowEditOwner(false)}
                goldBorder={goldBorder}
                goldGlow={goldGlow}
              >
                <Field label="Full Name">
                  <TextInput
                    placeholder="Enter full name"
                    value={editOwnerForm.full_name}
                    onChange={(v) =>
                      setEditOwnerForm({ ...editOwnerForm, full_name: v })
                    }
                  />
                </Field>

                <Field label="Email">
                  <TextInput
                    placeholder="Enter email"
                    value={editOwnerForm.email}
                    onChange={(v) =>
                      setEditOwnerForm({ ...editOwnerForm, email: v })
                    }
                  />
                </Field>

                <Field label="Phone">
                  <TextInput
                    placeholder="Enter phone"
                    value={editOwnerForm.phone}
                    onChange={(v) =>
                      setEditOwnerForm({ ...editOwnerForm, phone: v })
                    }
                  />
                </Field>

                <Field label="New Password (optional)">
                  <TextInput
                    placeholder="Leave blank to keep old password"
                    value={editOwnerForm.password}
                    onChange={(v) =>
                      setEditOwnerForm({ ...editOwnerForm, password: v })
                    }
                  />
                </Field>

                <Field label="Search City">
                  <TextInput
                    placeholder="Search city..."
                    value={editCitySearch}
                    onChange={setEditCitySearch}
                  />
                </Field>

                <Field label="Select City">
                  <select
                    className="w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-white outline-none
                    focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                    value={editOwnerForm.city_id}
                    onChange={(e) =>
                      setEditOwnerForm({
                        ...editOwnerForm,
                        city_id: e.target.value,
                      })
                    }
                  >
                    <option value="">Select City</option>
                    {filteredEditCities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <div className="mt-4 flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={editOwnerForm.is_active}
                    onChange={(e) =>
                      setEditOwnerForm({
                        ...editOwnerForm,
                        is_active: e.target.checked,
                      })
                    }
                    className="h-4 w-4"
                  />
                  <span className="text-sm text-zinc-700 font-medium">
                    Active
                  </span>
                </div>

                <button
                  className={`w-full mt-4 px-6 py-3 rounded-2xl font-medium text-black transition-all
                  hover:shadow-xl hover:-translate-y-0.5 ${goldButton}`}
                  onClick={updateOwner}
                >
                  Save Changes ✅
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
