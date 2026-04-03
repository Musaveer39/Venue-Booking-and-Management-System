"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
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

interface SpaceDetail {
  space_id: string;
  name?: string;
  price?: number;
  guest_count?: number;
  food_type?: string;
}

interface BookingData {
  user_id: string;
  date: string;
  slot_type: string;
  spaces: SpaceDetail[];
  total_amount: number;
  discount_amount?: number;
}

// Premium theme classes
const goldBorder = "bg-gradient-to-r from-amber-100/50 via-[#D4AF37] to-amber-100/50";
const goldGlow = "bg-gradient-to-r from-amber-200/30 via-[#D4AF37]/50 to-amber-200/30";
const goldButton = "bg-[#D4AF37] hover:bg-[#B8860B] text-black transition-all hover:shadow-lg hover:shadow-[#D4AF37]/20";
const glassCard = "bg-white/80 backdrop-blur-sm border border-white/50 shadow-sm";

function PaymentPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [customAmount, setCustomAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("ONLINE");
  const [bookingData, setBookingData] = useState<BookingData | null>(null);
  const [spacesSummary, setSpacesSummary] = useState<{name: string, details: string}[]>([]);
  const [isExistingBooking, setIsExistingBooking] = useState(false);
  const [existingBookingId, setExistingBookingId] = useState<string | null>(null);
  const [pendingAmount, setPendingAmount] = useState<number | null>(null);

  // Get booking data from URL params
  const userId = searchParams.get("userId");
  const date = searchParams.get("date");
  const slotType = searchParams.get("slotType");
  const spaces = searchParams.get("spaces");
  const totalAmount = searchParams.get("totalAmount");
  const existingBookingIdParam = searchParams.get("existingBookingId");
  const pendingAmountParam = searchParams.get("pendingAmount");

  useEffect(() => {
    if (!userId || !date || !slotType || !spaces || !totalAmount) {
      setError("Invalid booking data");
      return;
    }

    try {
      const parsedSpaces = JSON.parse(decodeURIComponent(spaces));
      
      // Check if this is an existing booking payment
      if (existingBookingIdParam && pendingAmountParam) {
        setIsExistingBooking(true);
        setExistingBookingId(existingBookingIdParam);
        setPendingAmount(parseInt(pendingAmountParam));
      }

      // Create summary for display
      const summary = parsedSpaces.map((s: any) => ({
        name: s.name || 'Space',
        details: s.guest_count ? `${s.guest_count} guests • ${s.food_type}` : 'Fixed rate'
      }));
      setSpacesSummary(summary);

      setBookingData({
        user_id: userId,
        date: date,
        slot_type: slotType,
        spaces: parsedSpaces,
        total_amount: parseInt(totalAmount),
      });
      
      console.log("Booking data loaded:", {
        userId,
        date,
        slotType,
        spaces: parsedSpaces,
        totalAmount: parseInt(totalAmount),
        isExistingBooking: !!existingBookingIdParam,
        pendingAmount: pendingAmountParam
      });
    } catch (err) {
      console.error("Failed to parse booking data:", err);
      setError("Failed to parse booking data");
    }
  }, [userId, date, slotType, spaces, totalAmount, existingBookingIdParam, pendingAmountParam]);

  const totalAmountNum = bookingData?.total_amount || 0;
  const pendingAmountNum = pendingAmount || totalAmountNum;
  const twentyPercentAmount = Math.ceil(totalAmountNum * 0.2);
  
  // For existing bookings, min amount is 1 rupee
  // For new bookings, min amount is 20%
  const minAmount = isExistingBooking ? 1 : twentyPercentAmount;
  const maxAmount = isExistingBooking ? pendingAmountNum : totalAmountNum;

  // Handle payment option selection
  const handlePaymentSelection = (option: string) => {
    setPaymentAmount(option);
    if (option === "20%" && !isExistingBooking) {
      setCustomAmount(twentyPercentAmount.toString());
    } else if (option === "100%") {
      setCustomAmount(maxAmount.toString());
    }
  };

  // Validate custom amount
  const validateAmount = (amount: number) => {
    if (amount < minAmount) {
      if (isExistingBooking) {
        return `Amount must be at least ₹1`;
      }
      return `Amount cannot be less than 20% (₹${minAmount.toLocaleString()})`;
    }
    if (amount > maxAmount) {
      if (isExistingBooking) {
        return `Amount cannot exceed pending amount (₹${maxAmount.toLocaleString()})`;
      }
      return `Amount cannot exceed total amount (₹${maxAmount.toLocaleString()})`;
    }
    return null;
  };

  // Get auth token if exists (for user authentication)
  const getAuthToken = () => {
    try {
      const userStr = sessionStorage.getItem("user");
      if (userStr) {
        const user = JSON.parse(userStr);
        // You might need to store token separately
        return user.token || null;
      }
    } catch (err) {
      console.error("Error getting auth token:", err);
    }
    return null;
  };

  // Process payment
  const processPayment = async () => {
    if (!bookingData) return;

    const amount = parseInt(customAmount);
    if (!amount || amount <= 0) {
      setError("Please enter a valid amount");
      return;
    }

    const validationError = validateAmount(amount);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const token = getAuthToken();
      const headers: HeadersInit = {
        "Content-Type": "application/json",
      };
      
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      if (isExistingBooking && existingBookingId) {
        // Case 1: Additional payment for existing booking
        const payload = {
          booking_id: existingBookingId,
          amount: amount,
          payment_method: paymentMethod,
          reference: `PAYMENT_${Date.now()}`,
          paid_by: "USER"
        };

        console.log("Adding payment to existing booking:", payload);

        const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/payments/add`, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        });

        const data = await res.json();

        if (!res.ok) {
          console.error("Payment error response:", data);
          throw new Error(data?.detail || data?.message || "Payment failed");
        }

        console.log("Payment added successfully:", data);

        // Redirect to success page with existing booking
        router.push(`/payment-success?bookingId=${existingBookingId}&isAdditional=true&amount=${amount}`);
        
      } else {
        // Case 2: New booking with payment
        // First create the booking
        const bookingPayload = {
          user_id: bookingData.user_id,
          date: bookingData.date,
          slot_type: bookingData.slot_type,
          spaces: bookingData.spaces.map(s => ({ 
            space_id: s.space_id,
            guest_count: s.guest_count,
            food_type: s.food_type
          })),
          booked_by_owner: false
        };

        const bookingRes = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/bookings/multi`, {
          method: "POST",
          headers,
          body: JSON.stringify(bookingPayload),
        });

        const bookingData_res = await bookingRes.json();

        if (!bookingRes.ok) {
          throw new Error(bookingData_res?.detail || "Booking failed");
        }

        // Then add the payment to the new booking
        const paymentPayload = {
          booking_id: bookingData_res.booking_id,
          amount: amount,
          payment_method: paymentMethod,
          reference: `PAYMENT_${Date.now()}`,
          paid_by: "USER"
        };

        const paymentRes = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/payments/add`, {
          method: "POST",
          headers,
          body: JSON.stringify(paymentPayload),
        });

        const paymentData = await paymentRes.json();

        if (!paymentRes.ok) {
          console.error("Payment error:", paymentData);
          // Booking was created but payment failed - handle this gracefully
          router.push(`/payment-success?bookingId=${bookingData_res.booking_id}&paymentFailed=true`);
          return;
        }

        console.log("Booking and payment created successfully:", paymentData);

        // Redirect to success page
        router.push(`/payment-success?bookingId=${bookingData_res.booking_id}`);
      }
      
    } catch (err: any) {
      console.error("Payment error:", err);
      setError(err.message || "Payment failed");
    } finally {
      setLoading(false);
    }
  };

  if (!bookingData) {
    return (
      <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen bg-gradient-to-br from-zinc-50 via-white to-amber-50/30 flex items-center justify-center`}>
        <div className="text-center">
          <div className="inline-block h-8 w-8 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin"></div>
          <p className="text-zinc-500 text-sm mt-4">Loading payment details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen bg-gradient-to-br from-zinc-50 via-white to-amber-50/30`}>
      {/* Decorative Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-[#D4AF37]/5 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-amber-200/20 rounded-full blur-3xl"></div>
      </div>

      <div className="relative min-h-screen flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-lg">
          {/* Premium Card with Gold Border */}
          <div className={`relative rounded-[24px] p-[2px] ${goldBorder} shadow-xl`}>
            <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
            
            <div className={`relative rounded-[22px] ${glassCard} overflow-hidden`}>
              
              {/* Header */}
              <div className="px-8 py-8 text-center border-b border-white/30">
                <div className="relative mb-4">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-16 h-16 bg-[#D4AF37]/10 rounded-full blur-xl"></div>
                  </div>
                  <span className="relative text-5xl">
                    {isExistingBooking ? '💳' : '💰'}
                  </span>
                </div>
                <h1 className="font-serif text-3xl text-zinc-900 mb-2">
                  {isExistingBooking ? 'Complete Your Payment' : 'Secure Your Booking'}
                </h1>
                <p className="text-zinc-500 text-sm">
                  {isExistingBooking 
                    ? 'Pay the remaining amount for your booking' 
                    : 'Secure your slot with advance payment'}
                </p>
                {isExistingBooking && (
                  <div className="mt-3 inline-block px-3 py-1 bg-blue-50 text-blue-600 text-xs rounded-full border border-blue-200">
                    Additional Payment
                  </div>
                )}
              </div>

              {/* Booking Summary */}
              <div className="px-8 pt-6">
                <div className="bg-amber-50/50 backdrop-blur-sm rounded-xl p-4 border border-amber-200/50 mb-4">
                  <p className="text-xs text-amber-700 mb-2">Booking Summary</p>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-zinc-600">Date:</span>
                      <span className="font-medium text-zinc-900">{new Date(bookingData.date).toLocaleDateString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-zinc-600">Slot:</span>
                      <span className="font-medium text-zinc-900">{bookingData.slot_type}</span>
                    </div>
                    <div className="border-t border-amber-200/50 my-2"></div>
                    {spacesSummary.map((space, idx) => (
                      <div key={idx} className="flex justify-between text-sm">
                        <span className="text-zinc-600">{space.name}:</span>
                        <span className="font-medium text-zinc-900">{space.details}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Payment Details */}
              <div className="px-8 pb-8 space-y-6">
                
                {/* Total Amount Display */}
                <div className="bg-gradient-to-br from-amber-50 to-yellow-50/50 backdrop-blur-sm rounded-xl p-5 border border-amber-200/50">
                  <p className="text-xs text-amber-700 mb-1">
                    {isExistingBooking ? 'Total Booking Amount' : 'Total Booking Amount'}
                  </p>
                  <p className="font-serif text-3xl font-bold text-[#D4AF37]">₹{totalAmountNum.toLocaleString()}</p>
                  
                  {isExistingBooking && pendingAmount && (
                    <div className="mt-2 pt-2 border-t border-amber-200/50">
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-600">Already Paid:</span>
                        <span className="font-medium text-emerald-600">₹{(totalAmountNum - pendingAmount).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-sm font-medium">
                        <span className="text-zinc-700">Pending Amount:</span>
                        <span className="text-amber-600">₹{pendingAmount.toLocaleString()}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Payment Options */}
                <div className="space-y-4">
                  <p className="text-sm font-medium text-zinc-700">
                    {isExistingBooking ? 'Select Payment Amount' : 'Select Payment Option'}
                  </p>
                  
                  {!isExistingBooking && (
                    /* 20% Option - Only for new bookings */
                    <button
                      onClick={() => handlePaymentSelection("20%")}
                      className={`w-full p-5 rounded-xl border-2 text-left transition-all backdrop-blur-sm
                        ${paymentAmount === "20%" 
                          ? 'border-[#D4AF37] bg-amber-50/50 ring-2 ring-[#D4AF37]/20' 
                          : 'border-white/50 bg-white/30 hover:bg-white/50 hover:border-[#D4AF37]/30'}`}
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="font-medium text-zinc-900">Pay 20% Advance</p>
                          <p className="text-xs text-zinc-500 mt-1">Lock your slot with minimum payment</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-serif font-bold text-[#D4AF37]">₹{twentyPercentAmount.toLocaleString()}</p>
                          <p className="text-xs text-emerald-600">Save the rest</p>
                        </div>
                      </div>
                    </button>
                  )}

                  {/* Full Payment Option */}
                  <button
                    onClick={() => handlePaymentSelection("100%")}
                    className={`w-full p-5 rounded-xl border-2 text-left transition-all backdrop-blur-sm
                      ${paymentAmount === "100%" 
                        ? 'border-[#D4AF37] bg-amber-50/50 ring-2 ring-[#D4AF37]/20' 
                        : 'border-white/50 bg-white/30 hover:bg-white/50 hover:border-[#D4AF37]/30'}`}
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-medium text-zinc-900">
                          {isExistingBooking ? 'Pay Full Pending Amount' : 'Pay Full Amount'}
                        </p>
                        <p className="text-xs text-zinc-500 mt-1">
                          {isExistingBooking ? 'Clear all pending dues' : 'Complete payment now'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-serif font-bold text-[#D4AF37]">
                          ₹{maxAmount.toLocaleString()}
                        </p>
                        <p className="text-xs text-emerald-600">
                          {isExistingBooking ? 'No pending balance' : 'No pending balance'}
                        </p>
                      </div>
                    </div>
                  </button>

                  {/* Custom Amount Divider */}
                  <div className="relative my-6">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-white/30"></div>
                    </div>
                    <div className="relative flex justify-center text-xs">
                      <span className="px-3 bg-white/50 backdrop-blur-sm text-zinc-500 rounded-full">
                        {isExistingBooking ? 'or enter custom amount' : 'or enter custom amount'}
                      </span>
                    </div>
                  </div>

                  {/* Custom Amount Input */}
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">
                      Custom Amount (₹)
                    </label>
                    <input
                      type="number"
                      value={customAmount}
                      onChange={(e) => {
                        setCustomAmount(e.target.value);
                        setPaymentAmount("custom");
                        setError("");
                      }}
                      placeholder={`Enter between ₹${minAmount.toLocaleString()} - ₹${maxAmount.toLocaleString()}`}
                      min={minAmount}
                      max={maxAmount}
                      className="w-full px-4 py-3.5 rounded-xl border border-white/50 bg-white/30 backdrop-blur-sm outline-none focus:ring-2 focus:ring-[#D4AF37]/50 focus:border-transparent text-lg"
                    />
                    
                    {/* Amount Validation Hint */}
                    {customAmount && (
                      <div className="mt-2 flex items-center gap-2 text-sm">
                        <span className={`${parseInt(customAmount) >= minAmount && parseInt(customAmount) <= maxAmount ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {parseInt(customAmount) >= minAmount && parseInt(customAmount) <= maxAmount 
                            ? '✓ Valid amount' 
                            : isExistingBooking 
                              ? `Amount must be between ₹1 and ₹${maxAmount.toLocaleString()}`
                              : `Amount must be between ₹${minAmount.toLocaleString()} and ₹${maxAmount.toLocaleString()}`}
                        </span>
                      </div>
                    )}
                    
                    <p className="text-xs text-zinc-400 mt-2">
                      {isExistingBooking 
                        ? `Min: ₹1 • Max: ₹${maxAmount.toLocaleString()} (Pending amount)`
                        : `Min: ₹${minAmount.toLocaleString()} (20%) • Max: ₹${maxAmount.toLocaleString()} (100%)`}
                    </p>
                  </div>

                  {/* Payment Method */}
                  <div className="mt-4">
                    <label className="block text-sm font-medium text-zinc-700 mb-2">
                      Payment Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full px-4 py-3.5 rounded-xl border border-white/50 bg-white/30 backdrop-blur-sm outline-none focus:ring-2 focus:ring-[#D4AF37]/50 focus:border-transparent"
                    >
                      <option value="ONLINE">Online Payment</option>
                      <option value="CARD">Credit/Debit Card</option>
                      <option value="UPI">UPI (Google Pay, PhonePe, Paytm)</option>
                      <option value="NETBANKING">Net Banking</option>
                    </select>
                  </div>
                </div>

                {/* Error Message */}
                {error && (
                  <div className="p-4 rounded-xl bg-rose-50/50 backdrop-blur-sm border border-rose-200">
                    <p className="text-rose-600 text-sm flex items-center gap-2">
                      <span>⚠️</span> {error}
                    </p>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="space-y-3 pt-4">
                  <button
                    onClick={processPayment}
                    disabled={loading || !customAmount}
                    className={`w-full py-4 rounded-xl font-medium text-black transition-all
                    hover:shadow-xl hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed
                    flex items-center justify-center gap-3 ${goldButton}`}
                  >
                    {loading ? (
                      <>
                        <svg className="animate-spin h-5 w-5 text-black" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span>Processing...</span>
                      </>
                    ) : (
                      <>
                        <span>Pay ₹{parseInt(customAmount || '0').toLocaleString()}</span>
                        <span>→</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => router.back()}
                    disabled={loading}
                    className="w-full py-3.5 rounded-xl border border-white/50 bg-white/30 backdrop-blur-sm text-zinc-700 hover:bg-white/50 transition disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>

                {/* Terms */}
                <p className="text-xs text-zinc-400 text-center">
                  By making payment, you agree to our cancellation and refund policy
                </p>
              </div>
            </div>
          </div>

          {/* Security Badge */}
          <div className="mt-6 flex justify-center items-center gap-4 text-xs text-zinc-400">
            <span className="flex items-center gap-1">🔒 Secure Payment</span>
            <span className="w-1 h-1 bg-[#D4AF37] rounded-full"></span>
            <span className="flex items-center gap-1">✅ 128-bit SSL</span>
            <span className="w-1 h-1 bg-[#D4AF37] rounded-full"></span>
            <span className="flex items-center gap-1">💰 Moneyback Guarantee</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Single default export with Suspense wrapper
export default function PaymentPageWithSuspense() {
  return (
    <Suspense fallback={
      <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen bg-gradient-to-br from-zinc-50 via-white to-amber-50/30 flex items-center justify-center`}>
        <div className="text-center">
          <div className="inline-block h-8 w-8 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin"></div>
          <p className="text-zinc-500 text-sm mt-4">Loading payment page...</p>
        </div>
      </div>
    }>
      <PaymentPage />
    </Suspense>
  );
}