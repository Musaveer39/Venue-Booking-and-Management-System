"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function LoginClient() {
  const router = useRouter();
  const params = useSearchParams();
  const redirect = params.get("redirect") || "/";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const goldBorder =
    "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
  const goldGlow =
    "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
  const goldButton =
    "bg-gradient-to-r from-[#D4AF37] to-[#B8860B]";

  const login = async () => {
    setError("");

    if (!identifier || !password) {
      setError("Please enter email/phone and password");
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
            identifier,
            password,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        setError(data?.detail || "Invalid credentials");
        return;
      }

      localStorage.setItem("token", data.access_token);

      router.replace(redirect);
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-50 via-white to-zinc-100 flex items-center justify-center px-4">
      <div
        className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm w-full max-w-md`}
      >
        <div
          className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`}
        />

        <div className="relative rounded-[32px] bg-white/80 backdrop-blur-xl border border-white/40 p-8">
          <h1 className="text-2xl font-semibold text-zinc-900">
            Login to continue
          </h1>

          <p className="text-sm text-zinc-600 mt-2">
            Required before confirming your booking
          </p>

          <div className="mt-6 space-y-4">
            <input
              placeholder="Email or Phone"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl border border-zinc-200 outline-none
              focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
            />

            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl border border-zinc-200 outline-none
              focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
            />

            {error && (
              <p className="text-sm text-red-600 font-medium">{error}</p>
            )}

            <button
              onClick={login}
              disabled={loading}
              className={`w-full mt-2 px-6 py-3 rounded-2xl font-medium text-black
              hover:shadow-xl hover:-translate-y-0.5 transition-all
              disabled:opacity-60 disabled:cursor-not-allowed ${goldButton}`}
            >
              {loading ? "Logging in..." : "Login →"}
            </button>
          </div>

          <p className="text-xs text-zinc-500 mt-5 text-center">
            Secure login • No spam • No OTP for now
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <span className="text-zinc-500">Loading login…</span>
        </div>
      }
    >
      <LoginClient />
    </Suspense>
  );
}
