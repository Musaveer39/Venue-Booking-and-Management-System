"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import BookingReceipt from "@/components/BookingReceipt";
import { BookingDetails } from "@/types/booking";
import { Inter, Cormorant_Garamond } from "next/font/google";

// Premium font configuration
const inter = Inter({ 
  subsets: ["latin"],
  display: 'swap',
  variable: '--font-inter',
});

const cormorant = Cormorant_Garamond({ 
  weight: ['300', '400', '500', '600', '700'],
  subsets: ["latin"],
  display: 'swap',
  variable: '--font-cormorant',
});

// Premium theme classes
const goldBorder = "bg-gradient-to-r from-amber-100/50 via-[#D4AF37] to-amber-100/50";
const goldGlow = "bg-gradient-to-r from-amber-200/30 via-[#D4AF37]/50 to-amber-200/30";
const goldButton = "bg-[#D4AF37] hover:bg-[#B8860B] text-black transition-all hover:shadow-lg hover:shadow-[#D4AF37]/20";
const glassCard = "bg-white/80 backdrop-blur-sm border border-white/50 shadow-sm hover:shadow-md transition-shadow rounded-xl";

function PaymentSuccessClient() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const bookingId = searchParams.get("bookingId");
  const [cameFromBlockSlot, setCameFromBlockSlot] = useState(false);
  const [booking, setBooking] = useState<BookingDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [showReceipt, setShowReceipt] = useState(false);

  // Check referrer on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const referrer = document.referrer;
      if (referrer.includes('/owner/block-slot')) {
        setCameFromBlockSlot(true);
      }
    }
  }, []);

  useEffect(() => {
    if (!bookingId) return;

    setLoading(true);
    setErr("");

    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/bookings/${encodeURIComponent(bookingId)}`, {
      cache: "no-store"
    })
      .then((res) => res.json())
      .then((data) => {
        console.log("Booking data:", data);
        setBooking(data);
      })
      .catch((error) => {
        setErr("Failed to fetch booking details");
        console.error(error);
      })
      .finally(() => setLoading(false));
  }, [bookingId]);

  const handleBackButton = () => {
    if (cameFromBlockSlot) {
      router.push("/owner/dashboard");
    } else {
      router.push("/");
    }
  };

  const formattedDate = useMemo(() => {
    if (!booking?.date) return "—";
    try {
      const d = new Date(booking.date + "T00:00:00");
      return d.toLocaleDateString("en-IN", {
        weekday: 'long',
        day: "2-digit",
        month: "long",
        year: "numeric",
      });
    } catch {
      return booking.date;
    }
  }, [booking?.date]);

  const formattedCreatedAt = useMemo(() => {
    if (!booking?.created_at) return "—";
    try {
      return new Date(booking.created_at).toLocaleString("en-IN", {
        dateStyle: "full",
        timeStyle: "short",
      });
    } catch {
      return booking.created_at;
    }
  }, [booking?.created_at]);

  const hallName = useMemo(() => {
    return booking?.spaces?.[0]?.hall?.name || "Venue";
  }, [booking]);

  const hallAddress = useMemo(() => {
    return booking?.spaces?.[0]?.hall?.address || "";
  }, [booking]);

  const goToMyBookings = () => {
    const userId = booking?.user?.id || booking?.user_id;
    if (!userId) {
      router.push("/my-bookings");
      return;
    }
    router.push(`/my-bookings?userId=${userId}`);
  };

  const niceMoney = (amount?: number | null) => {
    if (amount === null || amount === undefined) return "—";
    return `₹${amount.toLocaleString('en-IN')}`;
  };

  const pendingAmount = (booking?.total_amount || 0) - (booking?.amount_paid || 0);
  
  // Payment status is separate from booking status
  const getPaymentStatus = () => {
    if (!booking?.amount_paid) return { text: "PAYMENT PENDING", color: "bg-yellow-100/80 text-yellow-700" };
    if (booking.amount_paid >= (booking?.total_amount || 0)) return { text: "PAID", color: "bg-emerald-100/80 text-emerald-700" };
    return { text: "PARTIAL PAYMENT", color: "bg-blue-100/80 text-blue-700" };
  };

  const paymentStatus = booking ? getPaymentStatus() : { text: "", color: "" };

  const backButtonText = cameFromBlockSlot ? 'Dashboard' : 'Home';

  return (
    <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen bg-gradient-to-br from-zinc-50 via-white to-amber-50/30`}>
      {/* Decorative Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-[#D4AF37]/5 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-amber-200/20 rounded-full blur-3xl"></div>
      </div>

      <div className="relative w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="max-w-6xl mx-auto">
          
          {/* Header Card with Gold Border */}
          <div className={`relative rounded-[24px] p-[2px] ${goldBorder} shadow-sm mb-8`}>
            <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
            <div className={`relative rounded-[22px] ${glassCard} px-6 py-6 sm:px-8 sm:py-7`}>
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <h1 className="font-serif text-3xl sm:text-4xl text-zinc-900 mb-2">
                    Booking Successful! 🎉
                  </h1>
                  <p className="text-zinc-500 text-sm">
                    Your booking has been confirmed. View details below.
                  </p>
                </div>
                <button
                  onClick={handleBackButton}
                  className={`px-6 py-3 rounded-xl font-medium text-sm text-black transition-all whitespace-nowrap ${goldButton}`}
                >
                  ← Back to {backButtonText}
                </button>
              </div>
            </div>
          </div>

          {/* Loading State */}
          {loading && (
            <div className={`${glassCard} p-12 text-center`}>
              <div className="inline-block h-12 w-12 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin"></div>
              <p className="text-zinc-500 text-sm mt-4">Loading your booking details...</p>
            </div>
          )}

          {/* Error State */}
          {!loading && err && (
            <div className={`relative rounded-[24px] p-[2px] ${goldBorder} max-w-xl mx-auto`}>
              <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
              <div className={`relative rounded-[22px] ${glassCard} p-12 text-center`}>
                <span className="text-6xl mb-4 block opacity-30">❌</span>
                <p className="text-rose-600 text-lg">{err}</p>
                <button
                  onClick={handleBackButton}
                  className={`mt-6 px-6 py-2.5 text-sm font-medium text-black rounded-xl ${goldButton}`}
                >
                  Go to {backButtonText}
                </button>
              </div>
            </div>
          )}

          {/* No Booking Found */}
          {!loading && !booking && !err && (
            <div className={`relative rounded-[24px] p-[2px] ${goldBorder} max-w-xl mx-auto`}>
              <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
              <div className={`relative rounded-[22px] ${glassCard} p-12 text-center`}>
                <span className="text-6xl mb-4 block opacity-30">🔍</span>
                <p className="text-zinc-500 text-lg">No booking found</p>
                <button
                  onClick={handleBackButton}
                  className={`mt-6 px-6 py-2.5 text-sm font-medium text-black rounded-xl ${goldButton}`}
                >
                  Go to {backButtonText}
                </button>
              </div>
            </div>
          )}

          {/* Booking Details */}
          {!loading && booking && (
            <div className="space-y-6">
              
              {/* Venue Header - Glass Card with Gold Border */}
              <div className={`relative rounded-[24px] p-[2px] ${goldBorder}`}>
                <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
                <div className={`relative rounded-[22px] ${glassCard} p-8 text-center`}>
                  <h1 className="font-serif text-4xl md:text-5xl text-[#D4AF37] mb-3">
                    {hallName}
                  </h1>
                  {hallAddress && (
                    <p className="text-zinc-500 text-base">{hallAddress}</p>
                  )}
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                    <span className="px-4 py-2 bg-white/50 backdrop-blur-sm rounded-full text-xs text-zinc-600 font-mono border border-white/50">
                      {booking.id.slice(0, 8)}...{booking.id.slice(-4)}
                    </span>
                    <span className="px-4 py-2 rounded-full text-xs font-medium bg-emerald-100/80 backdrop-blur-sm text-emerald-700 border border-emerald-200">
                      ✓ CONFIRMED
                    </span>
                    <span className={`px-4 py-2 rounded-full text-xs font-medium backdrop-blur-sm ${paymentStatus.color} border`}>
                      {paymentStatus.text}
                    </span>
                  </div>
                </div>
              </div>

              {/* Key Info Cards - Event Date, Slot, Total Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Event Date - Highlighted */}
                <div className={`${glassCard} p-5 border-l-4 border-[#D4AF37]`}>
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">📅</span>
                    <div>
                      <p className="text-xs text-zinc-500 uppercase tracking-wider">Event Date</p>
                      <p className="font-serif text-xl font-semibold text-zinc-900 mt-1">{formattedDate}</p>
                    </div>
                  </div>
                </div>

                {/* Slot - Highlighted */}
                <div className={`${glassCard} p-5 border-l-4 border-[#D4AF37]`}>
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">⏰</span>
                    <div>
                      <p className="text-xs text-zinc-500 uppercase tracking-wider">Slot</p>
                      <p className="font-serif text-xl font-semibold text-zinc-900 mt-1">{booking.slot_type}</p>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {booking.slot_type === 'FULL_DAY' ? 'Full Day' : 
                         booking.slot_type === 'AFTERNOON' ? '12 PM - 5 PM' : '6 PM - 11 PM'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Total Amount - Highlighted with Gold */}
                <div className={`${glassCard} p-5 border-l-4 border-[#D4AF37]`}>
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">💰</span>
                    <div>
                      <p className="text-xs text-zinc-500 uppercase tracking-wider">Total Amount</p>
                      <p className="font-serif text-2xl font-bold text-[#D4AF37] mt-1">{niceMoney(booking.total_amount)}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Spaces Summary - Glass Card with Gold Border */}
              <div className={`relative rounded-[24px] p-[2px] ${goldBorder}`}>
                <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
                <div className={`relative rounded-[22px] ${glassCard} overflow-hidden`}>
                  <div className="px-6 py-4 border-b border-white/30">
                    <h2 className="font-serif text-lg text-zinc-900">Spaces Booked</h2>
                  </div>
                  <div className="divide-y divide-white/30">
                    {booking.spaces.map((space, idx) => (
                      <div key={space.id} className="p-6 hover:bg-white/50 transition">
                        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <span className="w-6 h-6 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] flex items-center justify-center text-sm font-bold">
                                {idx + 1}
                              </span>
                              <h3 className="font-medium text-zinc-900">{space.name}</h3>
                              {space.capacity && (
                                <span className="text-xs text-zinc-500">Capacity: {space.capacity}</span>
                              )}
                            </div>
                            {space.pricing_model === "PER_PERSON" && (
                              <div className="flex gap-4 text-sm text-zinc-500 ml-9">
                                <span>👥 {space.guest_count || 0} guests</span>
                                <span>🍽️ {space.food_type || "—"}</span>
                              </div>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-zinc-500">Price</p>
                            <p className="text-xl font-serif font-bold text-[#D4AF37]">{niceMoney(space.calculated_price)}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Payment Summary - Glass Card with Gold Border */}
              <div className={`relative rounded-[24px] p-[2px] ${goldBorder}`}>
                <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
                <div className={`relative rounded-[22px] ${glassCard} p-6`}>
                  <h3 className="font-serif text-lg text-zinc-900 mb-4">Payment Summary</h3>
                  <div className="space-y-3">
                    {booking.original_amount && booking.original_amount !== booking.total_amount && (
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-500">Original Amount:</span>
                        <span className="text-zinc-400 line-through">{niceMoney(booking.original_amount)}</span>
                      </div>
                    )}
                    
                    {booking.discount_amount ? (
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-500">Discount:</span>
                        <span className="text-emerald-600">-{niceMoney(booking.discount_amount)}</span>
                      </div>
                    ) : null}
                    
                    <div className="flex justify-between text-lg font-bold pt-2 border-t border-white/30">
                      <span className="text-zinc-700">Final Amount:</span>
                      <span className="text-[#D4AF37]">{niceMoney(booking.total_amount)}</span>
                    </div>
                    
                    <div className="flex justify-between text-sm">
                      <span className="text-zinc-500">Amount Paid:</span>
                      <span className="text-emerald-600">{niceMoney(booking.amount_paid)}</span>
                    </div>
                    
                    <div className="flex justify-between text-sm">
                      <span className="text-zinc-500">Balance Due:</span>
                      <span className={`font-bold ${pendingAmount > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {niceMoney(pendingAmount)}
                      </span>
                    </div>
                    
                    {/* Payment Status */}
                    <div className="flex justify-end pt-2">
                      <span className={`inline-block px-4 py-1.5 rounded-full text-xs font-semibold backdrop-blur-sm ${paymentStatus.color}`}>
                        {paymentStatus.text}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Customer Details - Glass Card with Gold Border */}
              {booking.user && (
                <div className={`relative rounded-[24px] p-[2px] ${goldBorder}`}>
                  <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
                  <div className={`relative rounded-[22px] ${glassCard} p-6`}>
                    <h3 className="font-serif text-lg text-zinc-900 mb-4 flex items-center gap-2">
                      <span>👤</span> Guest Information
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {[
                        { label: "Full Name", value: booking.user.name, icon: "👤" },
                        { label: "Phone", value: booking.user.phone, icon: "📞" },
                        { label: "Email", value: booking.user.email, icon: "✉️" }
                      ].map((item, idx) => (
                        <div key={idx} className="bg-white/50 backdrop-blur-sm rounded-xl p-3 border border-white/30">
                          <p className="text-xs text-zinc-500 mb-1 flex items-center gap-1">
                            <span>{item.icon}</span> {item.label}
                          </p>
                          <p className="font-medium text-zinc-900 break-all">{item.value || "—"}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-3 justify-center pt-6">
                <button
                  onClick={() => setShowReceipt(true)}
                  className={`px-6 py-3 rounded-xl font-medium text-sm text-black transition-all hover:shadow-lg hover:-translate-y-0.5 flex items-center gap-2 ${goldButton}`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  View Receipt
                </button>
                
                <button
                  onClick={handleBackButton}
                  className={`px-6 py-3 rounded-xl font-medium text-sm text-black transition-all hover:shadow-lg hover:-translate-y-0.5 flex items-center gap-2 ${goldButton}`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                  </svg>
                  Browse Venues
                </button>

                <button
                  onClick={goToMyBookings}
                  className="px-6 py-3 rounded-xl font-medium text-sm border border-white/50 bg-white/30 backdrop-blur-sm text-zinc-700 hover:bg-white/50 transition flex items-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  My Bookings
                </button>
              </div>

              {/* Footer */}
              <p className="text-xs text-zinc-400 text-center pt-4">
                Powered by <span className="font-semibold text-[#D4AF37]">Momentra</span> · Premium Venue Booking Platform
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Receipt Modal - Glassmorphic */}
      {showReceipt && booking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 overflow-y-auto">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowReceipt(false)} />
          <div className={`relative w-full max-w-5xl rounded-[24px] p-[2px] ${goldBorder}`}>
            <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
            <div className={`relative rounded-[22px] bg-white/95 backdrop-blur-xl border border-white/40 overflow-hidden max-h-[90vh] overflow-y-auto`}>
              <BookingReceipt
                booking={booking}
                hallName={hallName}
                hallAddress={hallAddress}
                onClose={() => setShowReceipt(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen bg-gradient-to-br from-zinc-50 via-white to-amber-50/30 flex items-center justify-center`}>
          <div className="text-center">
            <div className="inline-block h-12 w-12 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin"></div>
            <p className="text-zinc-500 text-sm mt-4">Loading payment success...</p>
          </div>
        </div>
      }
    >
      <PaymentSuccessClient />
    </Suspense>
  );
}