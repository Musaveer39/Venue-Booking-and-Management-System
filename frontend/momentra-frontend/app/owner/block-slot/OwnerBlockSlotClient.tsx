"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

type Space = {
  id: string;
  name: string;
  capacity: number | null;
  pricing_model: string;
  price_half_day: number | null;
  price_full_day: number | null;
};

type SpaceAvailability = {
  space_id: string;
  afternoon: boolean;
  evening: boolean;
  full_day: boolean;
};

type CustomerDetails = {
  name: string;
  phone: string;
  email: string;
  notes?: string;
};

export default function OwnerBlockSlotClient() {
  const router = useRouter();
  const params = useSearchParams();
  const hallId = params.get("hallId");

  const [spaces, setSpaces] = useState<Space[]>([]);
  const [selectedSpaceIds, setSelectedSpaceIds] = useState<Set<string>>(new Set());

  const [date, setDate] = useState("");
  const [slotType, setSlotType] = useState("AFTERNOON");

  // Availability for all spaces
  const [availabilityMap, setAvailabilityMap] = useState<Map<string, Map<string, SpaceAvailability>>>(new Map());
  
  const [monthOffset, setMonthOffset] = useState(0);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  // Customer Modal
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [customerDetails, setCustomerDetails] = useState<CustomerDetails>({
    name: "",
    phone: "",
    email: "",
    notes: ""
  });

  // Discount and Advance Payment
  const [discountAmount, setDiscountAmount] = useState("");
  const [advanceAmount, setAdvanceAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");

  const goldBorder = "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
  const goldGlow = "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
  const goldButton = "bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-black";

  /* ================= LOAD SPACES ================= */
  useEffect(() => {
    const token = localStorage.getItem("owner_token");
    if (!token || !hallId) return;

    fetch(
      `${process.env.NEXT_PUBLIC_API_BASE_URL}/spaces/hall/${hallId}`,
      { 
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store" 
      }
    )
      .then((r) => r.json())
      .then((data) => {
        console.log("Spaces loaded:", data);
        setSpaces(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        console.error("Failed to load spaces:", err);
        setError("Failed to load spaces");
      });
  }, [hallId]);

  /* ================= FETCH AVAILABILITY ================= */
  useEffect(() => {
    const fetchAvailabilityForSpaces = async () => {
      if (selectedSpaceIds.size === 0) return;

      const promises = Array.from(selectedSpaceIds).map(async (spaceId) => {
        try {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_BASE_URL}/availability/space/${spaceId}?start_date=${getStartDate()}&end_date=${getEndDate()}`
          );
          const data = await res.json();
          return { spaceId, data };
        } catch {
          return { spaceId, data: { availability: {} } };
        }
      });

      const results = await Promise.all(promises);
      
      const newAvailabilityMap = new Map(availabilityMap);
      
      results.forEach(({ spaceId, data }) => {
        if (data.availability) {
          Object.entries(data.availability).forEach(([dateStr, availability]: [string, any]) => {
            if (!newAvailabilityMap.has(dateStr)) {
              newAvailabilityMap.set(dateStr, new Map());
            }
            newAvailabilityMap.get(dateStr)!.set(spaceId, {
              space_id: spaceId,
              afternoon: availability.afternoon,
              evening: availability.evening,
              full_day: availability.full_day
            });
          });
        }
      });
      
      setAvailabilityMap(newAvailabilityMap);
    };

    fetchAvailabilityForSpaces();
  }, [selectedSpaceIds]);

  const getStartDate = () => {
    const d = new Date();
    return d.toISOString().split('T')[0];
  };

  const getEndDate = () => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().split('T')[0];
  };

  /* ================= TOGGLE SPACE SELECTION ================= */
  const toggleSpace = (spaceId: string) => {
    setSelectedSpaceIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(spaceId)) {
        newSet.delete(spaceId);
      } else {
        newSet.add(spaceId);
      }
      return newSet;
    });
    setDate("");
    setSlotType("AFTERNOON");
  };

  /* ================= AVAILABILITY HELPERS ================= */
  const getAvailabilityForDate = (dateStr: string, spaceId: string) => {
    const dateAvailability = availabilityMap.get(dateStr);
    if (!dateAvailability) return null;
    return dateAvailability.get(spaceId);
  };

  const getCommonAvailableSlotsForDate = (dateStr: string) => {
    if (selectedSpaceIds.size === 0) {
      return { afternoon: false, evening: false, fullDay: false };
    }

    let common = {
      afternoon: true,
      evening: true,
      fullDay: true
    };

    for (const spaceId of selectedSpaceIds) {
      const availability = getAvailabilityForDate(dateStr, spaceId);
      if (!availability) {
        continue;
      }
      common.afternoon = common.afternoon && availability.afternoon;
      common.evening = common.evening && availability.evening;
      common.fullDay = common.fullDay && availability.full_day;
    }

    return common;
  };

  const getDateStatus = (dateStr: string) => {
    if (selectedSpaceIds.size === 0) return "AVAILABLE";
    
    const isPast = new Date(dateStr) < new Date(new Date().setHours(0,0,0,0));
    if (isPast) return "PAST";
    
    if (selectedSpaceIds.size === 1) {
      const spaceId = Array.from(selectedSpaceIds)[0];
      const availability = getAvailabilityForDate(dateStr, spaceId);
      
      if (!availability) return "AVAILABLE";
      
      const allSlotsAvailable = availability.afternoon && availability.evening && availability.full_day;
      if (allSlotsAvailable) return "FULLY_AVAILABLE";
      
      const anySlotAvailable = availability.afternoon || availability.evening || availability.full_day;
      if (anySlotAvailable) return "PARTIALLY_AVAILABLE";
      
      return "FULLY_BOOKED";
    } else {
      const commonSlots = getCommonAvailableSlotsForDate(dateStr);
      
      let allSpacesFullyAvailable = true;
      for (const spaceId of selectedSpaceIds) {
        const availability = getAvailabilityForDate(dateStr, spaceId);
        if (!availability || !(availability.afternoon && availability.evening && availability.full_day)) {
          allSpacesFullyAvailable = false;
          break;
        }
      }
      
      if (allSpacesFullyAvailable) return "FULLY_AVAILABLE";
      
      const hasCommonSlot = commonSlots.afternoon || commonSlots.evening || commonSlots.fullDay;
      if (hasCommonSlot) return "PARTIALLY_AVAILABLE";
      
      return "FULLY_BOOKED";
    }
  };

  /* ================= MONTH GENERATION ================= */
  const currentMonth = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + monthOffset);
    d.setDate(1);
    return d;
  }, [monthOffset]);

  const monthDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDay = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();

    const days: (string | null)[] = [];

    for (let i = 0; i < firstDay; i++) {
      days.push(null);
    }

    for (let d = 1; d <= lastDate; d++) {
      const date = new Date(year, month, d);
      const iso = date.toISOString().split('T')[0];
      days.push(iso);
    }

    return days;
  }, [currentMonth]);

  /* ================= AVAILABLE SLOTS FOR SELECTED DATE ================= */
  const commonAvailableSlots = useMemo(() => {
    if (!date || selectedSpaceIds.size === 0) {
      return { afternoon: false, evening: false, fullDay: false };
    }
    return getCommonAvailableSlotsForDate(date);
  }, [date, selectedSpaceIds, availabilityMap]);

  /* ================= CALCULATE TOTAL PRICE ================= */
  const calculateTotalPrice = useMemo(() => {
    if (selectedSpaceIds.size === 0 || !slotType) return 0;
    
    let total = 0;
    
    selectedSpaceIds.forEach((spaceId) => {
      const space = spaces.find(s => s.id === spaceId);
      if (space) {
        if (slotType === "FULL_DAY") {
          total += space.price_full_day || 0;
        } else {
          total += space.price_half_day || 0;
        }
      }
    });
    
    return total;
  }, [selectedSpaceIds, slotType, spaces]);

  const finalAmount = useMemo(() => {
    const total = calculateTotalPrice;
    const discount = parseInt(discountAmount) || 0;
    return Math.max(0, total - discount);
  }, [calculateTotalPrice, discountAmount]);

  const pendingAfterAdvance = useMemo(() => {
    const final = finalAmount;
    const advance = parseInt(advanceAmount) || 0;
    return Math.max(0, final - advance);
  }, [finalAmount, advanceAmount]);

  /* ================= BLOCK SLOTS ================= */
  const openCustomerModal = () => {
    if (selectedSpaceIds.size === 0) {
      setError("Please select at least one space");
      return;
    }
    if (!date) {
      setError("Please select a date");
      return;
    }
    if (!slotType || !commonAvailableSlots[slotType.toLowerCase() as keyof typeof commonAvailableSlots]) {
      setError("Please select an available slot");
      return;
    }
    setCustomerModalOpen(true);
  };

  const blockSlots = async () => {
    const token = localStorage.getItem("owner_token");

    if (!customerDetails.name || !customerDetails.phone) {
      setError("Name and phone are required");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const userRes = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/users/find-or-create`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: customerDetails.name,
            phone: customerDetails.phone,
            email: customerDetails.email || null,
          }),
        }
      );

      const userData = await userRes.json();
      if (!userRes.ok) throw new Error("Failed to create user");

      const spacesData = Array.from(selectedSpaceIds).map(spaceId => {
        return {
          space_id: spaceId,
        };
      });

      const payload = {
        user_id: userData.id,
        date: date,
        slot_type: slotType,
        spaces: spacesData,
        booked_by_owner: true,
        discount_amount: parseInt(discountAmount) || 0,
        advance_amount: parseInt(advanceAmount) || 0,
        payment_method: paymentMethod,
        notes: customerDetails.notes
      };

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/bookings/multi`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.detail || data?.message || "Failed to block slots");
      }

      setMsg(`✅ Successfully blocked ${selectedSpaceIds.size} space(s) with advance ₹${parseInt(advanceAmount) || 0}`);
      setCustomerModalOpen(false);
      
      setSelectedSpaceIds(new Set());
      setDate("");
      setSlotType("AFTERNOON");
      setDiscountAmount("");
      setAdvanceAmount("");
      setCustomerDetails({ name: "", phone: "", email: "", notes: "" });

      if (data.booking_id) {
        router.push(`/payment-success?bookingId=${data.booking_id}`);
      }

    } catch (err: any) {
      setError(err.message || "Failed to block slots");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-50 via-white to-zinc-100">
      <div className="w-full px-4 sm:px-8 py-10">
        <div className="max-w-4xl mx-auto space-y-8">

          {/* HEADER */}
          <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}>
            <div className={`absolute inset-0 rounded-[34px] opacity-10 blur-md ${goldGlow}`} />
            <div className="relative rounded-[32px] bg-white/75 backdrop-blur-xl border border-white/40 px-6 py-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">
                    Block Space Slots
                  </h1>
                  <p className="text-zinc-600 mt-2">
                    Block multiple spaces for owner bookings ✨
                  </p>
                </div>
                <button
                  onClick={() => router.push("/owner/dashboard")}
                  className="px-5 py-2.5 rounded-xl border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 transition"
                >
                  ← Back to Dashboard
                </button>
              </div>
            </div>
          </div>

          {/* MAIN CARD */}
          <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}>
            <div className={`absolute inset-0 rounded-[34px] opacity-10 blur-md ${goldGlow}`} />
            <div className="relative rounded-[32px] bg-white/80 backdrop-blur-xl border border-white/40 p-6 space-y-6">

              {/* SPACE SELECTION */}
              {spaces.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-3">
                    Select Spaces to Block
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {spaces.map((space) => {
                      const isSelected = selectedSpaceIds.has(space.id);
                      return (
                        <button
                          key={space.id}
                          onClick={() => toggleSpace(space.id)}
                          className={`
                            px-5 py-2.5 rounded-full font-medium transition-all border-2 text-sm
                            ${isSelected 
                              ? "bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-white border-[#D4AF37]"
                              : "bg-white border-zinc-200 hover:bg-zinc-50 text-zinc-700"
                            }
                          `}
                        >
                          {space.name}
                          {space.capacity && (
                            <span className="ml-1 text-xs opacity-75">
                              (Cap: {space.capacity})
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {selectedSpaceIds.size > 0 && (
                    <p className="text-sm text-[#D4AF37] mt-2">
                      ✓ {selectedSpaceIds.size} space(s) selected
                    </p>
                  )}
                </div>
              )}

              {/* CALENDAR */}
              {selectedSpaceIds.size > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <label className="block text-sm font-medium text-zinc-700">
                      Select Date
                    </label>
                    <button
                      onClick={() => setCalendarOpen(!calendarOpen)}
                      className={`px-4 py-2 rounded-xl font-medium text-sm transition-all ${goldButton}`}
                    >
                      {calendarOpen ? "Close Calendar" : "Pick Date 📅"}
                    </button>
                  </div>

                  {calendarOpen && (
                    <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
                      <div className="flex items-center justify-between mb-4">
                        <button
                          onClick={() => setMonthOffset((p) => p - 1)}
                          className="px-4 py-2 rounded-xl border border-zinc-200 hover:bg-zinc-50 transition"
                        >
                          ← Prev
                        </button>
                        <h2 className="text-lg font-semibold">
                          {currentMonth.toLocaleString("default", { month: "long", year: "numeric" })}
                        </h2>
                        <button
                          onClick={() => setMonthOffset((p) => p + 1)}
                          className="px-4 py-2 rounded-xl border border-zinc-200 hover:bg-zinc-50 transition"
                        >
                          Next →
                        </button>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center text-xs text-zinc-500 mb-2">
                        {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => (
                          <div key={d}>{d}</div>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-1">
                        {monthDays.map((d, i) => {
                          if (!d) return <div key={i} className="p-2" />;

                          const status = getDateStatus(d);
                          const isPast = new Date(d) < new Date(new Date().setHours(0,0,0,0));

                          let bgColor = "bg-white hover:bg-zinc-50";
                          if (!isPast) {
                            if (status === "FULLY_AVAILABLE") bgColor = "bg-emerald-100 hover:bg-emerald-200";
                            else if (status === "PARTIALLY_AVAILABLE") bgColor = "bg-amber-100 hover:bg-amber-200";
                            else if (status === "FULLY_BOOKED") bgColor = "bg-rose-100";
                          } else {
                            bgColor = "bg-zinc-100 text-zinc-400";
                          }

                          return (
                            <button
                              key={d}
                              onClick={() => {
                                setDate(d);
                                setCalendarOpen(false);
                              }}
                              disabled={isPast || status === "FULLY_BOOKED"}
                              className={`p-2 rounded-lg border ${bgColor} ${
                                date === d ? "ring-2 ring-black" : ""
                              } ${isPast || status === "FULLY_BOOKED" ? "cursor-not-allowed opacity-60" : ""}`}
                            >
                              {d.split("-")[2]}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex gap-4 text-xs mt-4">
                        <span className="flex items-center gap-1">
                          <span className="w-3 h-3 bg-emerald-100 rounded"></span> All slots available
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-3 h-3 bg-amber-100 rounded"></span> Some slots available
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-3 h-3 bg-rose-100 rounded"></span> Fully booked
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SLOT SELECTION */}
              {date && selectedSpaceIds.size > 0 && (
                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-3">
                    Select Slot
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      onClick={() => setSlotType("AFTERNOON")}
                      disabled={!commonAvailableSlots.afternoon}
                      className={`px-4 py-3 rounded-xl font-medium transition-all border ${
                        slotType === "AFTERNOON"
                          ? "bg-black text-white border-black"
                          : !commonAvailableSlots.afternoon
                          ? "bg-zinc-100 text-zinc-400 cursor-not-allowed"
                          : "bg-white hover:bg-zinc-50"
                      }`}
                    >
                      Afternoon
                    </button>
                    <button
                      onClick={() => setSlotType("EVENING")}
                      disabled={!commonAvailableSlots.evening}
                      className={`px-4 py-3 rounded-xl font-medium transition-all border ${
                        slotType === "EVENING"
                          ? "bg-black text-white border-black"
                          : !commonAvailableSlots.evening
                          ? "bg-zinc-100 text-zinc-400 cursor-not-allowed"
                          : "bg-white hover:bg-zinc-50"
                      }`}
                    >
                      Evening
                    </button>
                    <button
                      onClick={() => setSlotType("FULL_DAY")}
                      disabled={!commonAvailableSlots.fullDay}
                      className={`px-4 py-3 rounded-xl font-medium transition-all border ${
                        slotType === "FULL_DAY"
                          ? "bg-black text-white border-black"
                          : !commonAvailableSlots.fullDay
                          ? "bg-zinc-100 text-zinc-400 cursor-not-allowed"
                          : "bg-white hover:bg-zinc-50"
                      }`}
                    >
                      Full Day
                    </button>
                  </div>
                </div>
              )}

              {/* PRICE SUMMARY */}
              {selectedSpaceIds.size > 0 && slotType && (
                <div className="bg-gradient-to-r from-amber-50 to-yellow-50 rounded-xl p-5 border border-amber-200">
                  <h3 className="font-semibold text-amber-800 mb-3">Price Summary</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Base Price:</span>
                      <span className="font-bold">₹{calculateTotalPrice.toLocaleString()}</span>
                    </div>
                    {discountAmount && (
                      <div className="flex justify-between text-emerald-600">
                        <span>Discount:</span>
                        <span>-₹{parseInt(discountAmount).toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold pt-2 border-t border-amber-200">
                      <span>Final Amount:</span>
                      <span className="text-[#D4AF37]">₹{finalAmount.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* ERROR MESSAGE */}
              {error && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200">
                  <p className="text-rose-600 text-sm">{error}</p>
                </div>
              )}

              {/* SUCCESS MESSAGE */}
              {msg && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                  <p className="text-emerald-600 text-sm">{msg}</p>
                </div>
              )}

              {/* CONTINUE BUTTON */}
              <button
                onClick={openCustomerModal}
                disabled={!date || !slotType || selectedSpaceIds.size === 0 || loading}
                className={`w-full py-4 rounded-xl font-medium transition-all ${
                  !date || !slotType || selectedSpaceIds.size === 0 || loading
                    ? "bg-zinc-300 text-zinc-500 cursor-not-allowed"
                    : `${goldButton} hover:shadow-lg hover:-translate-y-0.5`
                }`}
              >
                {loading ? "Processing..." : "Continue →"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* CUSTOMER DETAILS MODAL - FIXED */}
      {customerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setCustomerModalOpen(false)} />
          <div className="relative w-full max-w-lg animate-in fade-in zoom-in duration-300">
            <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-2xl`}>
              <div className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`} />
              <div className="relative rounded-[32px] bg-white/95 backdrop-blur-xl border border-white/40 overflow-hidden">
                
                {/* Modal Header */}
                <div className="flex items-center justify-between p-6 border-b border-zinc-200">
                  <div>
                    <h3 className="text-xl font-semibold text-zinc-900">Customer Details</h3>
                    <p className="text-sm text-zinc-500 mt-1">
                      Blocking {selectedSpaceIds.size} space(s) on {date && new Date(date).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <button
                    onClick={() => setCustomerModalOpen(false)}
                    className="w-10 h-10 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 transition flex items-center justify-center text-xl"
                  >
                    ✕
                  </button>
                </div>

                {/* Modal Content */}
                <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={customerDetails.name}
                      onChange={(e) => setCustomerDetails({...customerDetails, name: e.target.value})}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-white outline-none
                      focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                      placeholder="Enter customer name"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      value={customerDetails.phone}
                      onChange={(e) => setCustomerDetails({...customerDetails, phone: e.target.value})}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-white outline-none
                      focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                      placeholder="10 digit mobile number"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">
                      Email (Optional)
                    </label>
                    <input
                      type="email"
                      value={customerDetails.email}
                      onChange={(e) => setCustomerDetails({...customerDetails, email: e.target.value})}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-white outline-none
                      focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                      placeholder="customer@example.com"
                    />
                  </div>

                  {/* Payment Details Section */}
                  <div className="bg-amber-50 rounded-xl p-4 border border-amber-200 space-y-3">
                    <h4 className="font-semibold text-amber-800">Payment Details</h4>
                    
                    <div>
                      <label className="block text-sm text-amber-700 mb-1">Discount Amount (₹)</label>
                      <input
                        type="number"
                        value={discountAmount}
                        onChange={(e) => setDiscountAmount(e.target.value)}
                        className="w-full px-4 py-2 rounded-lg border border-amber-200 bg-white
                        focus:ring-2 focus:ring-[#D4AF37] outline-none"
                        placeholder="Enter discount"
                      />
                    </div>

                    <div>
                      <label className="block text-sm text-amber-700 mb-1">Advance Payment (₹)</label>
                      <input
                        type="number"
                        value={advanceAmount}
                        onChange={(e) => setAdvanceAmount(e.target.value)}
                        className="w-full px-4 py-2 rounded-lg border border-amber-200 bg-white
                        focus:ring-2 focus:ring-[#D4AF37] outline-none"
                        placeholder="Enter advance amount"
                        max={finalAmount}
                      />
                    </div>

                    <div>
                      <label className="block text-sm text-amber-700 mb-1">Payment Method</label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full px-4 py-2 rounded-lg border border-amber-200 bg-white
                        focus:ring-2 focus:ring-[#D4AF37] outline-none"
                      >
                        <option value="CASH">Cash</option>
                        <option value="CARD">Card</option>
                        <option value="UPI">UPI</option>
                        <option value="BANK_TRANSFER">Bank Transfer</option>
                      </select>
                    </div>

                    {/* Payment Summary */}
                    <div className="mt-3 pt-3 border-t border-amber-200">
                      <div className="flex justify-between text-sm">
                        <span>Final Amount:</span>
                        <span className="font-bold text-[#D4AF37]">₹{finalAmount.toLocaleString()}</span>
                      </div>
                      {advanceAmount && (
                        <>
                          <div className="flex justify-between text-sm mt-2">
                            <span>Advance Paid:</span>
                            <span className="font-bold text-emerald-600">₹{parseInt(advanceAmount).toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between text-sm mt-2">
                            <span>Pending Amount:</span>
                            <span className="font-bold text-amber-600">₹{pendingAfterAdvance.toLocaleString()}</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">
                      Notes (Optional)
                    </label>
                    <textarea
                      value={customerDetails.notes}
                      onChange={(e) => setCustomerDetails({...customerDetails, notes: e.target.value})}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-white outline-none
                      focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37]"
                      rows={3}
                      placeholder="Any special requests..."
                    />
                  </div>

                  {/* Selected Spaces Summary */}
                  <div className="bg-amber-50 rounded-xl p-4 border border-amber-200">
                    <p className="text-sm font-medium text-amber-800 mb-2">Selected Spaces:</p>
                    <div className="space-y-1 max-h-24 overflow-y-auto">
                      {Array.from(selectedSpaceIds).map(id => {
                        const space = spaces.find(s => s.id === id);
                        return (
                          <p key={id} className="text-sm text-amber-700">
                            • {space?.name} {space?.capacity && `(Capacity: ${space.capacity})`}
                          </p>
                        );
                      })}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3 pt-4">
                    <button
                      onClick={() => setCustomerModalOpen(false)}
                      className="flex-1 px-6 py-3 rounded-xl border border-zinc-200 bg-white text-zinc-800
                      hover:bg-zinc-50 transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={blockSlots}
                      disabled={!customerDetails.name || !customerDetails.phone || loading}
                      className={`flex-1 px-6 py-3 rounded-xl font-medium text-black transition-all
                      hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed ${goldButton}`}
                    >
                      {loading ? "Processing..." : "Confirm Booking"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}