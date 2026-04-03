"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

function extractErrorMessage(data: any) {
  if (Array.isArray(data?.detail))
    return data.detail.map((e: any) => e.msg).join(", ");
  if (typeof data?.detail === "string") return data.detail;
  if (typeof data?.message === "string") return data.message;
  return "Login failed";
}

export default function AdminLoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // ✅ Premium theme (Momentra)
  const goldBorder =
    "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
  const goldGlow =
    "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
  const goldButton = "bg-gradient-to-r from-[#D4AF37] to-[#B8860B]";

  const login = async () => {
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Email and password required");
      return;
    }

    try {
      setLoading(true);

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/login`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            login_id: email.trim(), // ✅ backend expects login_id
            password: password.trim(),
          }),
        }
      );

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(extractErrorMessage(data));
        return;
      }

      // ✅ must receive token
      if (!data?.token) {
        setError("Token not received");
        return;
      }

      // ✅ must be ADMIN role
      if (data?.role !== "ADMIN") {
        setError("Not authorized as admin");
        return;
      }

      // ✅ store admin token
      localStorage.setItem("admin_token", data.token);

      // ✅ go dashboard
      router.push("/admin/dashboard");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white dark:bg-white">
      <div className="min-h-screen relative bg-gradient-to-b from-zinc-50 via-white to-zinc-100 flex items-center justify-center px-4 py-10 overflow-hidden">
        {/* ✅ Background image */}
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "url(https://images.unsplash.com/photo-1528605248644-14dd04022da1?q=80&w=1800)",
            backgroundSize: "cover",
            backgroundPosition: "center",
            filter: "blur(10px)",
          }}
        />

        {/* ✅ Overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-black/10 via-transparent to-[#D4AF37]/10" />

        <div className="relative z-10 w-full max-w-lg">
          {/* ✅ Premium Outer Border */}
          <div
            className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}
          >
            {/* ✅ soft glow */}
            <div
              className={`absolute inset-0 rounded-[34px] opacity-[0.07] blur-md ${goldGlow}`}
            />

            {/* ✅ Glass Card */}
            <div className="relative rounded-[32px] bg-white/80 backdrop-blur-xl border border-white/40 overflow-hidden">
              <div className="px-7 py-8 sm:px-10 sm:py-10">
                {/* Header */}
                <div className="text-center">
                  <div className="text-5xl mb-3">🛡️</div>

                  <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900">
                    Admin Login
                  </h1>

                  <p className="text-zinc-600 mt-3">
                    Manage halls, owners & approvals in Momentra.
                  </p>
                </div>

                <div className="mt-7 h-px bg-zinc-200/70" />

                {/* Inputs */}
                <div className="mt-7 space-y-4">
                  <div>
                    <label className="text-sm font-medium text-zinc-700">
                      Email
                    </label>
                    <input
                      placeholder="Enter admin email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-2 w-full px-4 py-3 rounded-2xl border border-zinc-200 bg-white outline-none
                      focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium text-zinc-700">
                      Password
                    </label>

                    <div className="mt-2 relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") login();
                        }}
                        className="w-full px-4 py-3 pr-12 rounded-2xl border border-zinc-200 bg-white outline-none
                        focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                      />

                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-900 transition"
                        aria-label="Toggle password"
                      >
                        {showPassword ? "🙈" : "👁️"}
                      </button>
                    </div>
                  </div>

                  {/* Error */}
                  {error && (
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
                      <p className="text-sm font-medium text-rose-700">
                        {error}
                      </p>
                    </div>
                  )}

                  {/* Login Button */}
                  <button
                    onClick={login}
                    disabled={loading}
                    className={`w-full px-6 py-3 rounded-2xl font-medium text-black transition-all
                    hover:shadow-xl hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 ${goldButton}`}
                  >
                    {loading ? "Logging in..." : "Login →"}
                  </button>

                  {/* Back */}
                  <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between pt-2">
                    <button
                      onClick={() => router.push("/")}
                      className="px-5 py-3 rounded-2xl font-medium border border-zinc-200 bg-white text-zinc-800
                      hover:bg-zinc-50 transition"
                    >
                      ← Back to Home
                    </button>

                    <p className="text-xs text-zinc-500 text-center sm:text-right">
                      Powered by{" "}
                      <span className="font-semibold text-zinc-900">
                        Momentra
                      </span>
                      .
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <p className="text-xs text-zinc-500 mt-6 text-center">
            Secure admin access • Approvals • Management
          </p>
        </div>
      </div>
    </div>
  );
}
