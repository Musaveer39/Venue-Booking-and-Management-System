"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AdminDashboard() {
  const router = useRouter();

  // ✅ Protect page (must login)
  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (!token) {
      router.push("/admin/login");
    }
  }, [router]);

  // ✅ Premium theme (Momentra)
  const goldBorder =
    "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
  const goldGlow =
    "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
  const goldButton = "bg-gradient-to-r from-[#D4AF37] to-[#B8860B]";

  const logout = () => {
    localStorage.removeItem("admin_token");
    router.push("/admin");
  };

  const cards = [
    {
      title: "Manage Cities",
      desc: "Add, edit and control city listings",
      href: "/admin/cities",
      icon: "🏙️",
    },
    {
      title: "Manage Hall Owners",
      desc: "View owners, approve, manage access",
      href: "/admin/owners",
      icon: "👑",
    },
    {
      title: "Manage Halls",
      desc: "Approve halls, pricing models and details",
      href: "/admin/halls",
      icon: "🏛️",
    },
  ];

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
                      Admin Dashboard
                    </h1>
                    <p className="text-zinc-600 mt-2">
                      Control cities, owners and venue approvals ✨
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={() => router.push("/")}
                      className="px-5 py-3 rounded-2xl font-medium border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 transition"
                    >
                      ← Home
                    </button>

                    <button
                      onClick={logout}
                      className={`px-5 py-3 rounded-2xl font-medium text-black transition-all
                      hover:shadow-xl hover:-translate-y-0.5 ${goldButton}`}
                    >
                      Logout →
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* ✅ CARDS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {cards.map((c) => (
                <Link key={c.href} href={c.href} className="group">
                  <div
                    className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm transition-all duration-300 group-hover:shadow-md`}
                  >
                    <div
                      className={`absolute inset-0 rounded-[34px] opacity-[0.05] blur-md ${goldGlow}`}
                    />

                    <div className="relative rounded-[32px] bg-white/80 backdrop-blur-xl border border-white/40 p-6 h-full transition-all duration-300 group-hover:-translate-y-[2px]">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-4xl">{c.icon}</p>
                          <h2 className="text-xl font-semibold text-zinc-900 mt-4">
                            {c.title}
                          </h2>
                          <p className="text-sm text-zinc-600 mt-2">
                            {c.desc}
                          </p>
                        </div>

                        <span className="text-zinc-400 group-hover:text-zinc-900 transition">
                          →
                        </span>
                      </div>

                      <div className="mt-6">
                        <div className="h-px bg-zinc-200/70" />
                        <p className="text-xs text-zinc-500 mt-4">
                          Open module
                        </p>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            <p className="text-xs text-zinc-500 text-center pt-3">
              Admin Panel • Powered by{" "}
              <span className="font-semibold text-zinc-900">Momentra</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
