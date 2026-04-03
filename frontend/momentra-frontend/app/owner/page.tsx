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

export default function OwnerLoginPage() {
  const router = useRouter();

  const [login_id, setLoginId] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // ✅ Premium theme (Momentra)
  const goldBorder = "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
  const goldGlow = "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
  const goldButton = "bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-black";

  const login = async () => {
    setError("");

    if (!login_id.trim() || !password.trim()) {
      setError("Please enter Login ID and Password");
      return;
    }

    try {
      setLoading(true);

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/owner-login`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            login_id: login_id.trim(),
            password: password.trim(),
          }),
        }
      );

      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.token) {
        setError(extractErrorMessage(data));
        return;
      }

      // ✅ Save both
      localStorage.setItem("owner_token", data.token);
      localStorage.setItem("owner_id", data.owner.id);

      router.push("/owner/dashboard");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white">
      {/* Background Gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#faf7f2] via-white to-[#f5efe6] -z-10" />
      
      {/* Decorative Gold Elements */}
      <div className="absolute top-0 left-0 w-64 h-64 bg-[#D4AF37]/5 rounded-full blur-3xl -z-10" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-[#D4AF37]/5 rounded-full blur-3xl -z-10" />
      
      <div className="min-h-screen flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          {/* Premium Outer Border with Animation */}
          <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-xl hover:shadow-2xl transition-shadow duration-300`}>
            <div className={`absolute inset-0 rounded-[34px] opacity-[0.07] blur-md ${goldGlow}`} />

            {/* Inner Glass Card */}
            <div className="relative rounded-[32px] bg-white/90 backdrop-blur-xl border border-white/40 overflow-hidden">
              
              {/* Decorative Top Bar */}
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent" />
              
              <div className="px-8 py-10 sm:px-10 sm:py-12">
                {/* Logo / Icon */}
                <div className="flex justify-center mb-6">
                  <div className="relative">
                    <div className="absolute inset-0 bg-[#D4AF37]/20 rounded-full blur-xl" />
                    <div className="relative w-20 h-20 bg-gradient-to-br from-[#D4AF37] to-[#B8860B] rounded-full flex items-center justify-center text-white text-3xl shadow-lg">
                      👑
                    </div>
                  </div>
                </div>

                {/* Header */}
                <div className="text-center mb-8">
                  <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900">
                    Welcome Back
                  </h1>
                  <p className="text-zinc-500 mt-2">
                    Access your venue dashboard
                  </p>
                </div>

                {/* Form */}
                <div className="space-y-5">
                  {/* Login ID */}
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">
                      Login ID
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 text-lg">
                        👤
                      </span>
                      <input
                        placeholder="Enter your login ID"
                        value={login_id}
                        onChange={(e) => setLoginId(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && login()}
                        className="w-full pl-11 pr-4 py-3.5 rounded-xl border border-zinc-200 bg-white/80 backdrop-blur-sm
                        focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none transition-all
                        placeholder:text-zinc-400"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">
                      Password
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 text-lg">
                        🔒
                      </span>
                      <input
                        type="password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && login()}
                        className="w-full pl-11 pr-4 py-3.5 rounded-xl border border-zinc-200 bg-white/80 backdrop-blur-sm
                        focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none transition-all
                        placeholder:text-zinc-400"
                      />
                    </div>
                  </div>

                  {/* Error Message */}
                  {error && (
                    <div className="animate-in fade-in slide-in-from-top-1 duration-300">
                      <div className="rounded-xl border border-rose-200 bg-rose-50/90 backdrop-blur-sm px-4 py-3">
                        <p className="text-sm font-medium text-rose-700 flex items-center gap-2">
                          <span>⚠️</span>
                          {error}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Login Button */}
                  <button
                    onClick={login}
                    disabled={loading}
                    className={`w-full py-4 rounded-xl font-medium text-black transition-all
                    hover:shadow-xl hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed 
                    disabled:hover:translate-y-0 relative overflow-hidden group ${goldButton}`}
                  >
                    <span className="relative z-10 flex items-center justify-center gap-2">
                      {loading ? (
                        <>
                          <svg className="animate-spin h-5 w-5 text-black" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          <span>Logging in...</span>
                        </>
                      ) : (
                        <>
                          <span>Login to Dashboard</span>
                          <span>→</span>
                        </>
                      )}
                    </span>
                  </button>

                  {/* Divider */}
                  <div className="relative my-6">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-zinc-200"></div>
                    </div>
                    <div className="relative flex justify-center text-xs">
                      <span className="px-2 bg-white/90 text-zinc-500">secure access</span>
                    </div>
                  </div>

                  {/* Back to Home */}
                  <button
                    onClick={() => router.push("/")}
                    className="w-full py-3.5 rounded-xl font-medium border border-zinc-200 bg-white/80 backdrop-blur-sm
                    text-zinc-700 hover:bg-zinc-50 transition-all hover:-translate-y-0.5 hover:shadow-md
                    flex items-center justify-center gap-2"
                  >
                    <span>←</span>
                    <span>Back to Home</span>
                  </button>
                </div>

                {/* Footer Note */}
                <p className="text-xs text-zinc-400 text-center mt-6">
                  Powered by <span className="font-semibold text-[#D4AF37]">Momentra</span> · Premium Venue Management
                </p>
              </div>
            </div>
          </div>

          {/* Trust Badges */}
          <div className="mt-8 flex flex-wrap justify-center gap-4 text-xs text-zinc-500">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              Secure Login
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]"></span>
              Owner Access Only
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>
              24/7 Dashboard
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}