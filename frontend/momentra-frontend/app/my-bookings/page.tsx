"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Inter, Cormorant_Garamond } from "next/font/google";

// Premium fonts
const inter = Inter({ 
  subsets: ["latin"],
  variable: '--font-inter',
});

const cormorant = Cormorant_Garamond({ 
  weight: ['300', '400', '500', '600', '700'],
  subsets: ["latin"],
  variable: '--font-cormorant',
});

export default function LoginPage() {
  const router = useRouter();
  const [loginMethod, setLoginMethod] = useState<"email" | "phone">("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  // Momentra's signature gold gradients
  const goldBorder = "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
  const goldGlow = "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
  const goldButton = "bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-black font-medium hover:shadow-xl hover:shadow-[#D4AF37]/20 hover:-translate-y-0.5 transition-all duration-300";
  const goldText = "text-[#D4AF37]";
  const goldBg = "bg-[#D4AF37]";
  const goldLightBg = "bg-amber-50";

  // Premium animations
  const fadeIn = "animate-in fade-in duration-700";
  const slideUp = "animate-in slide-in-from-bottom-4 duration-700";

  const sendOtp = async () => {
    setErr("");

    if (loginMethod === "email" && !email.trim()) {
      setErr("Please enter your email address");
      return;
    }
    if (loginMethod === "phone" && !phone.trim()) {
      setErr("Please enter your phone number");
      return;
    }

    try {
      setLoading(true);

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/send-otp`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: loginMethod === "email" ? email.trim() : null,
            phone: loginMethod === "phone" ? phone.trim() : null,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok || !data?.success) {
        setErr(data?.message || "Failed to send OTP");
        return;
      }

      setOtpSent(true);
    } catch {
      setErr("Network error while sending OTP");
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async () => {
    setErr("");

    if (!otp.trim()) {
      setErr("Enter OTP");
      return;
    }

    try {
      setLoading(true);

      const otpRes = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/verify-otp`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: loginMethod === "email" ? email.trim() : null,
            phone: loginMethod === "phone" ? phone.trim() : null,
            otp: otp.trim(),
          }),
        }
      );

      const otpData = await otpRes.json();

      if (!otpRes.ok || !otpData?.success) {
        setErr(otpData?.message || "OTP verification failed");
        return;
      }

      const userRes = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/users/find`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: loginMethod === "email" ? email.trim() : null,
            phone: loginMethod === "phone" ? phone.trim() : null,
          }),
        }
      );

      const userData = await userRes.json();

      if (!userRes.ok) {
        setErr(userData?.detail || "User not found");
        return;
      }

      sessionStorage.setItem("user", JSON.stringify(userData));
      router.push("/login-my-bookings");
      
    } catch {
      setErr("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen bg-gradient-to-br from-stone-50 via-white to-amber-50/30 relative overflow-hidden`}>
      
      {/* Premium Background Elements - Gold Theme */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-[#D4AF37]/10 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-amber-200/30 rounded-full blur-3xl"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-to-r from-transparent via-[#D4AF37]/5 to-transparent rounded-full blur-3xl"></div>
      </div>

      {/* Decorative Gold Lines */}
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent"></div>
      <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent"></div>

      <div className={`relative min-h-screen flex items-center justify-center px-4 py-12 ${fadeIn}`}>
        <div className="max-w-md w-full">
          
          {/* Brand Header with Gold Theme */}
          <div className={`text-center mb-10 ${slideUp}`}>
            <div className="inline-block mb-4">
              <div className="relative">
                <div className={`absolute inset-0 ${goldGlow} blur-xl rounded-full opacity-50`}></div>
                <div className={`relative w-20 h-20 ${goldButton} rounded-full flex items-center justify-center shadow-2xl shadow-[#D4AF37]/30`}>
                  <span className="text-3xl text-black">✨</span>
                </div>
              </div>
            </div>
            <h1 className={`${cormorant.className} text-5xl font-bold text-zinc-900 mb-3 tracking-tight`}>
              Momentra
            </h1>
            <p className="text-zinc-500 text-sm flex items-center justify-center gap-2">
              <span className="w-8 h-px bg-[#D4AF37]/50"></span>
              <span className={goldText}>Experience the extraordinary</span>
              <span className="w-8 h-px bg-[#D4AF37]/50"></span>
            </p>
          </div>

          {/* Main Card with Gold Border */}
          <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-2xl group ${slideUp}`} style={{ animationDelay: '100ms' }}>
            <div className={`absolute inset-0 rounded-[34px] ${goldGlow} blur-md opacity-20 group-hover:opacity-30 transition duration-1000`} />
            
            {/* Card Content */}
            <div className="relative rounded-[32px] bg-white/95 backdrop-blur-xl border border-white/40 p-8 md:p-10 overflow-hidden">
              
              {/* Inner Gold Glow */}
              <div className="absolute inset-0 bg-gradient-to-br from-[#D4AF37]/5 via-transparent to-[#D4AF37]/5 pointer-events-none"></div>
              
              <div className="relative">
                {/* Welcome Message */}
                <div className="text-center mb-8">
                  <h2 className={`${cormorant.className} text-3xl text-zinc-800 mb-2`}>
                    Welcome Back
                  </h2>
                  <p className="text-zinc-500 text-sm">Sign in to access your premium events</p>
                </div>

                {/* Method Toggle - Gold Theme */}
                <div className={`relative rounded-[20px] p-[1px] ${goldBorder} mb-8`}>
                  <div className={`absolute inset-0 rounded-[20px] ${goldGlow} blur-sm opacity-30`} />
                  <div className="relative rounded-[19px] bg-white/90 backdrop-blur-sm p-1">
                    <div className="flex">
                      <button
                        onClick={() => {
                          setLoginMethod("email");
                          setEmail("");
                          setPhone("");
                          setOtpSent(false);
                          setOtp("");
                        }}
                        className={`flex-1 py-3.5 rounded-xl font-medium transition-all duration-300 ${
                          loginMethod === "email"
                            ? goldButton
                            : "text-zinc-600 hover:text-[#D4AF37]"
                        }`}
                      >
                        <span className="flex items-center justify-center gap-2">
                          <span>📧</span>
                          <span className="hidden sm:inline">Email</span>
                        </span>
                      </button>
                      <button
                        onClick={() => {
                          setLoginMethod("phone");
                          setEmail("");
                          setPhone("");
                          setOtpSent(false);
                          setOtp("");
                        }}
                        className={`flex-1 py-3.5 rounded-xl font-medium transition-all duration-300 ${
                          loginMethod === "phone"
                            ? goldButton
                            : "text-zinc-600 hover:text-[#D4AF37]"
                        }`}
                      >
                        <span className="flex items-center justify-center gap-2">
                          <span>📱</span>
                          <span className="hidden sm:inline">Phone</span>
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Input Fields with Gold Theme */}
                <div className="space-y-5">
                  {loginMethod === "email" ? (
                    <div className="group/input">
                      <label className="block text-sm font-medium text-zinc-700 mb-2 ml-1">
                        Email Address
                      </label>
                      <div className={`relative rounded-[20px] p-[1px] ${goldBorder} transition-all duration-300 group-focus-within/input:shadow-lg group-focus-within/input:shadow-[#D4AF37]/20`}>
                        <div className={`absolute inset-0 rounded-[20px] ${goldGlow} blur-sm opacity-0 group-hover/input:opacity-30 transition duration-500`} />
                        <div className="relative rounded-[19px] bg-white/90 backdrop-blur-sm">
                          <input
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="your.email@example.com"
                            disabled={otpSent}
                            className="w-full px-5 py-4 bg-transparent border-none rounded-[19px] text-sm 
                            focus:outline-none disabled:opacity-50 transition-all duration-300"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="group/input">
                      <label className="block text-sm font-medium text-zinc-700 mb-2 ml-1">
                        Phone Number
                      </label>
                      <div className={`relative rounded-[20px] p-[1px] ${goldBorder} transition-all duration-300 group-focus-within/input:shadow-lg group-focus-within/input:shadow-[#D4AF37]/20`}>
                        <div className={`absolute inset-0 rounded-[20px] ${goldGlow} blur-sm opacity-0 group-hover/input:opacity-30 transition duration-500`} />
                        <div className="relative rounded-[19px] bg-white/90 backdrop-blur-sm">
                          <input
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="10 digit mobile number"
                            disabled={otpSent}
                            className="w-full px-5 py-4 bg-transparent border-none rounded-[19px] text-sm 
                            focus:outline-none disabled:opacity-50 transition-all duration-300"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {otpSent && (
                    <div className="group/input animate-in fade-in slide-in-from-top-2 duration-500">
                      <label className="block text-sm font-medium text-zinc-700 mb-2 ml-1">
                        One-Time Password
                      </label>
                      <div className={`relative rounded-[20px] p-[1px] ${goldBorder} transition-all duration-300 group-focus-within/input:shadow-lg group-focus-within/input:shadow-[#D4AF37]/20`}>
                        <div className={`absolute inset-0 rounded-[20px] ${goldGlow} blur-sm opacity-30`} />
                        <div className="relative rounded-[19px] bg-white/90 backdrop-blur-sm">
                          <input
                            value={otp}
                            onChange={(e) => setOtp(e.target.value)}
                            placeholder="Enter 6-digit OTP"
                            className="w-full px-5 py-4 bg-transparent border-none rounded-[19px] text-sm 
                            focus:outline-none tracking-widest text-center font-mono text-lg"
                            maxLength={6}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Error Message with Gold Theme */}
                {err && (
                  <div className="mt-5 p-4 rounded-xl bg-rose-50/90 backdrop-blur-sm border border-rose-200 animate-in fade-in slide-in-from-top-2 duration-300">
                    <p className="text-rose-600 text-sm flex items-center gap-2">
                      <span>⚠️</span>
                      {err}
                    </p>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="mt-8 space-y-3">
                  {!otpSent ? (
                    <button
                      onClick={sendOtp}
                      disabled={loading}
                      className={`w-full py-4 rounded-xl font-medium text-black ${goldButton} disabled:opacity-50 disabled:hover:translate-y-0 relative overflow-hidden group/btn`}
                    >
                      <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover/btn:translate-x-full transition-transform duration-1000"></span>
                      <span className="relative flex items-center justify-center gap-2">
                        {loading ? (
                          <>
                            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                            </svg>
                            <span>Sending...</span>
                          </>
                        ) : (
                          <>
                            <span>Send OTP</span>
                            <span>→</span>
                          </>
                        )}
                      </span>
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={verifyOtp}
                        disabled={loading}
                        className={`w-full py-4 rounded-xl font-medium text-black ${goldButton} disabled:opacity-50 disabled:hover:translate-y-0 relative overflow-hidden group/btn`}
                      >
                        <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover/btn:translate-x-full transition-transform duration-1000"></span>
                        <span className="relative flex items-center justify-center gap-2">
                          {loading ? (
                            <>
                              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                              </svg>
                              <span>Verifying...</span>
                            </>
                          ) : (
                            <>
                              <span>Verify & Continue</span>
                              <span>→</span>
                            </>
                          )}
                        </span>
                      </button>
                      <button
                        onClick={() => {
                          setOtpSent(false);
                          setOtp("");
                          setErr("");
                        }}
                        className="w-full py-4 rounded-xl font-medium border-2 border-[#D4AF37]/30 bg-white/80 backdrop-blur-sm text-zinc-700 
                        hover:border-[#D4AF37] hover:text-[#D4AF37] transition-all duration-300 
                        flex items-center justify-center gap-2 group"
                      >
                        <span className="group-hover:-translate-x-1 transition-transform">←</span>
                        <span>Back</span>
                      </button>
                    </>
                  )}
                </div>

                {/* Demo Hint with Gold Theme */}
                <div className="mt-8 p-4 bg-gradient-to-r from-amber-50 to-transparent rounded-xl border border-[#D4AF37]/30">
                  <p className="text-xs text-zinc-600 flex items-center justify-center gap-2">
                    <span className={goldText}>✦</span>
                    <span>Demo: Use any email/phone • OTP: <span className="font-mono font-bold text-[#D4AF37]">123456</span></span>
                    <span className={goldText}>✦</span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Footer with Gold Theme */}
          <div className={`text-center mt-8 ${slideUp}`} style={{ animationDelay: '200ms' }}>
            <div className="flex items-center justify-center gap-3 mb-3">
              <div className="w-12 h-px bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent"></div>
              <span className={`${goldText} text-xs tracking-widest font-medium`}>PREMIUM EVENTS</span>
              <div className="w-12 h-px bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent"></div>
            </div>
            <p className="text-xs text-zinc-400">
              Powered by <span className={`${goldText} font-medium hover:text-[#B8860B] transition-colors cursor-default`}>Momentra</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}