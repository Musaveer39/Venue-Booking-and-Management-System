"use client";

import { Suspense, useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import BookingReceipt from "@/components/BookingReceipt";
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

type UserInfo = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
};

type SpaceDetails = {
  id: string;
  name: string;
  capacity: number | null;
  pricing_model: string;
  price_half_day: number | null;
  price_full_day: number | null;
  price_per_person_veg: number | null;
  price_per_person_nonveg: number | null;
  calculated_price: number;
  guest_count?: number | null;
  food_type?: string | null;
  hall?: {
    id: string | null;
    name: string | null;
    address: string | null;
  } | null;
};

type Payment = {
  date: string;
  amount: number;
  mode: string;
  reference?: string | null;
};

type BookingItem = {
  id: string;
  date: string;
  slot_type: string;
  pricing_model: string;
  total_amount: number;
  discount_amount?: number;
  amount_paid?: number;
  payments?: Payment[];
  created_at: string | null;
  spaces_count: number;
  spaces: SpaceDetails[];
  hall?: {
    id: string | null;
    name: string | null;
    address: string | null;
  } | null;
};

function MyBookingsClient() {
  const router = useRouter();

  const [user, setUser] = useState<UserInfo | null>(null);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [expandedBookings, setExpandedBookings] = useState<Set<string>>(new Set());
  const [showReceipt, setShowReceipt] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<BookingItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  // Momentra's signature gold gradients
  const goldBorder = "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
  const goldGlow = "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
  const goldButton = "bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-black font-medium hover:shadow-xl hover:shadow-[#D4AF37]/20 hover:-translate-y-0.5 transition-all duration-300";
  const goldText = "text-[#D4AF37]";

  // Premium animations
  const fadeIn = "animate-in fade-in duration-700";
  const slideUp = "animate-in slide-in-from-bottom-4 duration-700";

  // Check authentication on mount
  useEffect(() => {
    const userStr = sessionStorage.getItem("user");
    if (!userStr) {
      router.push("/login");
      return;
    }

    try {
      const userData = JSON.parse(userStr);
      setUser(userData);
      fetchBookings(userData.id);
    } catch {
      router.push("/login");
    }
  }, []);

  const fetchBookings = async (userId: string) => {
    try {
      setLoading(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/bookings/user/${userId}`,
        { cache: "no-store" }
      );

      const data = await res.json();

      if (!res.ok) {
        setErr(data?.detail || "Failed to fetch bookings");
        return;
      }

      const bookingsData = Array.isArray(data?.bookings) ? data.bookings : [];
      
      // Enhance bookings with hall info from first space
      const enhancedBookings = bookingsData.map((booking: any) => {
        const firstSpace = booking.spaces?.[0];
        return {
          ...booking,
          hall: firstSpace?.hall ? {
            id: firstSpace.hall.id,
            name: firstSpace.hall.name,
            address: firstSpace.hall.address
          } : {
            id: null,
            name: "Venue",
            address: null
          }
        };
      });

      setBookings(enhancedBookings);
    } catch {
      setErr("Failed to load bookings");
    } finally {
      setLoading(false);
    }
  };

  const niceDate = (isoDate: string) => {
    try {
      const d = new Date(isoDate + "T00:00:00");
      return d.toLocaleDateString("en-IN", {
        weekday: 'short',
        day: "2-digit",
        month: 'short',
        year: "numeric",
      });
    } catch {
      return isoDate;
    }
  };

  const niceMoney = (amount?: number | null) => {
    if (amount === null || amount === undefined) return "—";
    return `₹${amount.toLocaleString()}`;
  };

  const getPaymentStatus = (booking: BookingItem) => {
    const paid = booking.amount_paid || 0;
    const total = booking.total_amount || 0;
    
    if (paid === 0) return { text: "PENDING", color: "bg-yellow-100 text-yellow-700" };
    if (paid >= total) return { text: "PAID", color: "bg-emerald-100 text-emerald-700" };
    return { text: "PARTIAL", color: "bg-blue-100 text-blue-700" };
  };

  const logout = () => {
    sessionStorage.removeItem("user");
    router.push("/login");
  };

  const toggleExpand = (bookingId: string) => {
    setExpandedBookings(prev => {
      const newSet = new Set(prev);
      if (newSet.has(bookingId)) {
        newSet.delete(bookingId);
      } else {
        newSet.add(bookingId);
      }
      return newSet;
    });
  };

  const viewReceipt = (booking: BookingItem) => {
    setSelectedBooking(booking);
    setShowReceipt(true);
  };

  const makePayment = (booking: BookingItem) => {
    const pendingAmount = (booking.total_amount || 0) - (booking.amount_paid || 0);
    
    if (pendingAmount <= 0) {
      alert("This booking is already fully paid");
      return;
    }

    const spacesData = (booking.spaces || []).map(space => ({
      space_id: space.id,
      name: space.name || "Space",
      guest_count: space.guest_count,
      food_type: space.food_type
    }));

    if (spacesData.length === 0) {
      spacesData.push({
        space_id: booking.id,
        name: booking.hall?.name || "Venue",
        guest_count: null,
        food_type: null
      });
    }

    const params = new URLSearchParams({
      userId: user?.id || '',
      date: booking.date,
      slotType: booking.slot_type,
      spaces: encodeURIComponent(JSON.stringify(spacesData)),
      totalAmount: booking.total_amount.toString(),
      existingBookingId: booking.id,
      pendingAmount: pendingAmount.toString()
    });

    router.push(`/payment?${params.toString()}`);
  };

  const cancelBooking = async (bookingId: string) => {
    const ok = confirm("Are you sure you want to cancel this booking?");
    if (!ok) return;

    try {
      setLoading(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/bookings/${bookingId}`,
        { method: "DELETE" }
      );

      const data = await res.json();

      if (!res.ok) {
        setErr(data?.detail || "Cancel failed");
        return;
      }

      setBookings((prev) => prev.filter((b) => b.id !== bookingId));
    } catch {
      setErr("Network error while cancelling booking");
    } finally {
      setLoading(false);
    }
  };

  if (loading && !user) {
    return (
      <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen bg-gradient-to-br from-zinc-50 via-white to-amber-50/30 flex items-center justify-center`}>
        <div className="text-center">
          <div className="relative mb-6">
            <div className={`absolute inset-0 ${goldGlow} blur-xl rounded-full opacity-50`}></div>
            <div className="relative w-16 h-16 border-4 border-[#D4AF37] border-t-transparent rounded-full animate-spin"></div>
          </div>
          <p className="text-zinc-500 text-sm">Loading your premium experiences...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen bg-gradient-to-br from-zinc-50 via-white to-amber-50/30 relative overflow-hidden`}>
      
      {/* Premium Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-[#D4AF37]/5 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-amber-200/20 rounded-full blur-3xl"></div>
      </div>

      {/* Decorative Gold Lines */}
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-[#D4AF37]/30 to-transparent"></div>
      <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-[#D4AF37]/30 to-transparent"></div>

      <div className="relative w-full px-4 sm:px-8 py-10">
        <div className="max-w-6xl mx-auto space-y-8">
          
          {/* Header with Gold Border */}
          <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm ${fadeIn}`}>
            <div className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`} />
            <div className="relative rounded-[32px] bg-white/90 backdrop-blur-xl border border-white/40 px-6 py-6 sm:px-8 sm:py-7">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h1 className={`${cormorant.className} text-4xl sm:text-5xl font-bold text-zinc-900 mb-2`}>
                    My Bookings
                  </h1>
                  <p className="text-zinc-500 text-sm flex items-center gap-2">
                    <span className="w-6 h-px bg-[#D4AF37]/30"></span>
                    <span>View and manage your premium experiences</span>
                    <span className="w-6 h-px bg-[#D4AF37]/30"></span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => router.push("/")}
                    className="px-5 py-2.5 rounded-xl border-2 border-[#D4AF37]/30 bg-white/80 backdrop-blur-sm text-zinc-700 
                    hover:border-[#D4AF37] hover:text-[#D4AF37] transition-all duration-300 flex items-center gap-2"
                  >
                    <span>←</span>
                    <span>Browse Venues</span>
                  </button>
                  <button
                    onClick={logout}
                    className="px-5 py-2.5 rounded-xl border-2 border-rose-200 bg-rose-50/80 backdrop-blur-sm text-rose-600 
                    hover:border-rose-300 hover:bg-rose-100 transition-all duration-300 flex items-center gap-2"
                  >
                    <span>🚪</span>
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* User Card with Gold Accent */}
          {user && (
            <div className={`relative rounded-[24px] p-[2px] ${goldBorder} shadow-sm ${slideUp}`} style={{ animationDelay: '100ms' }}>
              <div className={`absolute inset-0 rounded-[24px] opacity-[0.05] blur-md ${goldGlow}`} />
              <div className="relative rounded-[22px] bg-white/90 backdrop-blur-xl border border-white/40 p-6">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <div className={`absolute inset-0 ${goldGlow} blur-md rounded-full opacity-50`}></div>
                    <div className="relative w-14 h-14 rounded-full bg-gradient-to-br from-[#D4AF37] to-[#B8860B] flex items-center justify-center text-white font-bold text-2xl shadow-lg">
                      {user.name?.charAt(0).toUpperCase() || "U"}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-500 mb-1">Welcome back,</p>
                    <p className={`${cormorant.className} text-2xl font-semibold text-zinc-900`}>{user.name}</p>
                    <div className="flex flex-wrap gap-3 mt-1 text-sm">
                      {user.phone && (
                        <span className="text-zinc-600 flex items-center gap-1">
                          <span className="text-[#D4AF37]">📱</span> {user.phone}
                        </span>
                      )}
                      {user.email && (
                        <span className="text-zinc-600 flex items-center gap-1">
                          <span className="text-[#D4AF37]">✉️</span> {user.email}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {err && (
            <div className="rounded-xl bg-rose-50/90 backdrop-blur-sm border border-rose-200 p-4 animate-in fade-in slide-in-from-top-2 duration-300">
              <p className="text-rose-600 text-sm flex items-center gap-2">
                <span>⚠️</span>
                {err}
              </p>
            </div>
          )}

          {/* Bookings */}
          {bookings.length === 0 ? (
            <div className={`text-center py-20 ${slideUp}`} style={{ animationDelay: '200ms' }}>
              <div className="relative inline-block mb-6">
                <div className={`absolute inset-0 ${goldGlow} blur-2xl rounded-full opacity-30`}></div>
                <div className="relative text-7xl">📅</div>
              </div>
              <p className={`${cormorant.className} text-2xl text-zinc-700 mb-2`}>No bookings found</p>
              <p className="text-zinc-500 text-sm mb-8">Ready to create your first premium experience?</p>
              <button
                onClick={() => router.push("/")}
                className={`px-8 py-4 rounded-xl font-medium text-black ${goldButton} inline-flex items-center gap-2`}
              >
                <span>Browse Venues</span>
                <span>→</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {bookings.map((b, index) => {
                const paymentStatus = getPaymentStatus(b);
                const pendingAmount = (b.total_amount || 0) - (b.amount_paid || 0);
                
                return (
                  <div 
                    key={b.id} 
                    className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm hover:shadow-xl transition-all duration-500 hover:-translate-y-1 ${slideUp}`}
                    style={{ animationDelay: `${150 + index * 100}ms` }}
                  >
                    <div className={`absolute inset-0 rounded-[34px] opacity-[0.07] blur-md ${goldGlow} group-hover:opacity-20 transition duration-500`} />

                    <div className="relative rounded-[32px] bg-white/95 backdrop-blur-xl border border-white/40 overflow-hidden">
                      
                      {/* Main Booking Header */}
                      <div className="p-6">
                        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                          
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center flex-wrap gap-2 mb-3">
                              <h2 className={`${cormorant.className} text-2xl font-semibold text-zinc-900`}>
                                {b.hall?.name || "Venue"}
                              </h2>
                              <span className="px-3 py-1 bg-zinc-900 text-white text-xs rounded-full">
                                {b.spaces_count} {b.spaces_count === 1 ? 'Space' : 'Spaces'}
                              </span>
                              <span className={`px-3 py-1 rounded-full text-xs font-medium ${paymentStatus.color}`}>
                                {paymentStatus.text}
                              </span>
                            </div>
                            
                            {b.hall?.address && (
                              <p className="text-sm text-zinc-600 mb-3 flex items-center gap-1">
                                <span className="text-[#D4AF37]">📍</span>
                                {b.hall.address}
                              </p>
                            )}

                            <div className="flex flex-wrap gap-2 mb-4">
                              <span className="px-3 py-1.5 bg-zinc-100/80 backdrop-blur-sm rounded-lg text-xs font-medium text-zinc-700 flex items-center gap-1">
                                <span className="text-[#D4AF37]">📅</span>
                                {niceDate(b.date)}
                              </span>
                              <span className="px-3 py-1.5 bg-zinc-100/80 backdrop-blur-sm rounded-lg text-xs font-medium text-zinc-700 flex items-center gap-1">
                                <span className="text-[#D4AF37]">⏰</span>
                                {b.slot_type}
                              </span>
                            </div>

                            {/* Payment Summary - Premium Card */}
                            <div className="bg-gradient-to-r from-amber-50/50 to-transparent rounded-xl p-4 mb-4 border border-[#D4AF37]/20">
                              <div className="flex flex-wrap gap-6">
                                <div>
                                  <p className="text-xs text-zinc-500 mb-1">Total Amount</p>
                                  <p className={`${cormorant.className} text-2xl font-bold ${goldText}`}>
                                    {niceMoney(b.total_amount)}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs text-zinc-500 mb-1">Amount Paid</p>
                                  <p className="text-xl font-semibold text-emerald-600">
                                    {niceMoney(b.amount_paid)}
                                  </p>
                                </div>
                                {pendingAmount > 0 && (
                                  <div>
                                    <p className="text-xs text-zinc-500 mb-1">Pending Amount</p>
                                    <p className="text-xl font-semibold text-amber-600">
                                      {niceMoney(pendingAmount)}
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>

                            <button
                              onClick={() => toggleExpand(b.id)}
                              className="text-sm text-[#D4AF37] font-medium hover:underline flex items-center gap-1 group"
                            >
                              <span className="group-hover:scale-110 transition-transform">
                                {expandedBookings.has(b.id) ? '▼' : '▶'}
                              </span>
                              {expandedBookings.has(b.id) ? 'Hide spaces' : 'View spaces'}
                            </button>
                          </div>

                          <div className="lg:text-right space-y-3">
                            <div className="bg-zinc-50/80 backdrop-blur-sm rounded-lg px-4 py-2 border border-zinc-200">
                              <p className="text-xs text-zinc-400 mb-1">Booking ID</p>
                              <p className="font-mono text-xs text-zinc-600 break-all">
                                {b.id.slice(0, 8)}...{b.id.slice(-4)}
                              </p>
                            </div>

                            <div className="flex flex-col gap-2 min-w-[160px]">
                              <button
                                onClick={() => viewReceipt(b)}
                                className={`px-5 py-2.5 rounded-xl font-medium text-black transition-all text-sm
                                hover:shadow-lg hover:-translate-y-0.5 ${goldButton} flex items-center justify-center gap-2`}
                              >
                                <span>📄</span>
                                <span>Receipt</span>
                              </button>
                              
                              {pendingAmount > 0 && (
                                <button
                                  onClick={() => makePayment(b)}
                                  className={`px-5 py-2.5 rounded-xl font-medium text-black transition-all text-sm
                                  hover:shadow-lg hover:-translate-y-0.5 ${goldButton} flex items-center justify-center gap-2`}
                                >
                                  <span>💰</span>
                                  <span>Pay ₹{pendingAmount.toLocaleString()}</span>
                                </button>
                              )}

                              <button
                                onClick={() => cancelBooking(b.id)}
                                disabled={loading}
                                className="px-5 py-2.5 rounded-xl font-medium border-2 border-rose-200 bg-rose-50/80 backdrop-blur-sm text-rose-600 text-sm
                                hover:border-rose-300 hover:bg-rose-100 transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-50"
                              >
                                <span>✖</span>
                                <span>Cancel</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Expanded Space Details */}
                      {expandedBookings.has(b.id) && b.spaces && b.spaces.length > 0 && (
                        <div className="border-t border-[#D4AF37]/20 bg-gradient-to-b from-amber-50/30 to-transparent p-6">
                          <h3 className={`${cormorant.className} text-lg font-semibold text-zinc-800 mb-4 flex items-center gap-2`}>
                            <span className="w-1 h-5 bg-[#D4AF37] rounded-full"></span>
                            Spaces Included
                            <span className="text-xs bg-[#D4AF37]/10 text-[#D4AF37] px-2 py-0.5 rounded-full">
                              {b.spaces.length}
                            </span>
                          </h3>
                          
                          <div className="space-y-3">
                            {b.spaces.map((space, idx) => {
                              const isPerPerson = space.pricing_model === "PER_PERSON";
                              const rentPrice = b.slot_type === "FULL_DAY" ? space.price_full_day : space.price_half_day;
                              
                              return (
                                <div key={space.id} className="bg-white/80 backdrop-blur-sm rounded-xl border border-zinc-200 p-4 hover:border-[#D4AF37]/30 transition-all duration-300">
                                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                    <div className="flex items-start gap-3">
                                      <span className="w-6 h-6 rounded-full bg-[#D4AF37]/10 text-[#D4AF37] flex items-center justify-center text-xs font-bold">
                                        {idx + 1}
                                      </span>
                                      <div>
                                        <p className="font-medium text-zinc-900">
                                          {space.name || "Space"}
                                          {space.capacity && (
                                            <span className="ml-2 text-xs text-zinc-500 font-normal">
                                              (Up to {space.capacity} guests)
                                            </span>
                                          )}
                                        </p>
                                        
                                        <div className="flex flex-wrap gap-3 mt-2 text-xs">
                                          {isPerPerson ? (
                                            <>
                                              <span className="text-zinc-600 flex items-center gap-1">
                                                <span className="text-[#D4AF37]">👥</span>
                                                {space.guest_count || 0} guests
                                              </span>
                                              <span className="text-zinc-600 flex items-center gap-1">
                                                <span className="text-[#D4AF37]">🍽️</span>
                                                {space.food_type || "—"}
                                              </span>
                                              <span className="text-zinc-600">
                                                ₹{space.food_type === "VEG" ? space.price_per_person_veg : space.price_per_person_nonveg}/person
                                              </span>
                                            </>
                                          ) : (
                                            <span className="text-zinc-600 flex items-center gap-1">
                                              <span className="text-[#D4AF37]">💰</span>
                                              ₹{rentPrice}/{b.slot_type === "FULL_DAY" ? 'full day' : 'half day'}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                    
                                    <div className="text-right">
                                      <p className="text-xs text-zinc-400">Price</p>
                                      <p className={`${cormorant.className} text-xl font-bold ${goldText}`}>
                                        ₹{space.calculated_price?.toLocaleString() || "0"}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div className="mt-6 pt-4 border-t border-[#D4AF37]/20 flex justify-between items-center">
                            <span className="text-sm text-zinc-600">Booking Total</span>
                            <span className={`${cormorant.className} text-3xl font-bold ${goldText}`}>
                              ₹{b.total_amount?.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Premium Footer */}
          <div className="text-center pt-8">
            <div className="flex items-center justify-center gap-3 mb-3">
              <div className="w-12 h-px bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent"></div>
              <span className={`${goldText} text-xs tracking-widest font-medium`}>PREMIUM EXPERIENCES</span>
              <div className="w-12 h-px bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent"></div>
            </div>
            <p className="text-xs text-zinc-400">
              Powered by <span className={`${goldText} font-medium hover:text-[#B8860B] transition-colors`}>Momentra</span>
            </p>
          </div>
        </div>
      </div>

      {/* Receipt Modal */}
      {showReceipt && selectedBooking && user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 overflow-y-auto">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setShowReceipt(false)} />
          <div className="relative w-full max-w-5xl animate-in zoom-in-95 duration-300">
            <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-2xl`}>
              <div className={`absolute inset-0 rounded-[34px] opacity-20 blur-md ${goldGlow}`} />
              <div className="relative rounded-[32px] bg-white/95 backdrop-blur-xl border border-white/40 overflow-hidden max-h-[90vh] overflow-y-auto">
                <BookingReceipt
                  booking={{
                    id: selectedBooking.id,
                    user_id: user.id,
                    date: selectedBooking.date,
                    slot_type: selectedBooking.slot_type,
                    pricing_model: selectedBooking.pricing_model,
                    total_amount: selectedBooking.total_amount || 0,
                    original_amount: (selectedBooking.total_amount || 0) + (selectedBooking.discount_amount || 0),
                    discount_amount: selectedBooking.discount_amount || 0,
                    amount_paid: selectedBooking.amount_paid || 0,
                    payments: selectedBooking.payments || [],
                    created_at: selectedBooking.created_at,
                    spaces: (selectedBooking.spaces || []).map(space => ({
                      id: space?.id || 'unknown',
                      name: space?.name || 'Space',
                      capacity: space?.capacity || null,
                      pricing_model: space?.pricing_model || selectedBooking.pricing_model,
                      price_half_day: space?.price_half_day || null,
                      price_full_day: space?.price_full_day || null,
                      price_per_person_veg: space?.price_per_person_veg || null,
                      price_per_person_nonveg: space?.price_per_person_nonveg || null,
                      calculated_price: space?.calculated_price || 0,
                      guest_count: space?.guest_count || null,
                      food_type: space?.food_type || null,
                      hall: {
                        id: selectedBooking.hall?.id || null,
                        name: selectedBooking.hall?.name || null,
                        address: selectedBooking.hall?.address || null
                      }
                    })),
                    spaces_count: selectedBooking.spaces_count || 1,
                    user: {
                      id: user.id,
                      name: user.name,
                      email: user.email,
                      phone: user.phone
                    }
                  }}
                  hallName={selectedBooking.hall?.name || "Venue"}
                  hallAddress={selectedBooking.hall?.address || ""}
                  onClose={() => setShowReceipt(false)}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MyBookingsPage() {
  return (
    <Suspense fallback={
      <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen bg-gradient-to-br from-zinc-50 via-white to-amber-50/30 flex items-center justify-center`}>
        <div className="text-center">
          <div className="relative mb-6">
            <div className="absolute inset-0 bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300 blur-xl rounded-full opacity-30"></div>
            <div className="relative w-16 h-16 border-4 border-[#D4AF37] border-t-transparent rounded-full animate-spin"></div>
          </div>
          <p className="text-zinc-500 text-sm">Loading your premium experiences...</p>
        </div>
      </div>
    }>
      <MyBookingsClient />
    </Suspense>
  );
}