"use client";

import { useEffect, useMemo, useState, useCallback, memo } from "react";
import { useRouter } from "next/navigation";
import BookingReceipt from "@/components/BookingReceipt";
import MonthlyStatement from "@/components/MonthlyStatement";

// Move helper functions outside component to prevent recreation
function getErrorText(data: any) {
  if (Array.isArray(data?.detail))
    return data.detail.map((e: any) => e.msg).join(", ");
  if (typeof data?.detail === "string") return data.detail;
  if (typeof data?.message === "string") return data.message;
  return "Something went wrong";
}

type Payment = {
  date: string;
  amount: number;
  mode: string;
  reference?: string | null;
  paid_by?: string; // "USER" or "OWNER"
};

type Booking = {
  booking_id: string;
  hall_id: string;
  hall_name: string;
  date: string;
  slot: string;
  spaces_count: number;
  spaces_preview: string;
  pricing_model?: "RENT" | "PER_PERSON" | "MIXED";
  guest_counts?: (number | null)[];
  food_types?: (string | null)[];
  total_amount?: number | null;
  original_amount?: number | null;
  discount_amount?: number;
  amount_paid?: number;
  payments?: Payment[];
  booked_by_owner: boolean;
  created_at?: string;
  customer?: {
    id?: string | null;
    name?: string | null;
    phone?: string | null;
    email?: string | null;
  } | null;
};

// Memoized table row component
const BookingRow = memo(({ 
  booking, 
  onView, 
  onPayment, 
  onCancel,
  onDiscount,
  goldButton 
}: { 
  booking: Booking; 
  onView: (b: Booking) => void;
  onPayment: (b: Booking) => void;
  onCancel: (id: string) => void;
  onDiscount: (b: Booking) => void;
  goldButton: string;
}) => {
  // Cache date calculations
  const formattedDate = useMemo(() => {
    try {
      const d = new Date(booking.date + "T00:00:00");
      return d.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return booking.date;
    }
  }, [booking.date]);

  const isCompleted = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const bookingDate = new Date(booking.date);
    bookingDate.setHours(0, 0, 0, 0);
    return bookingDate < today;
  }, [booking.date]);

  // Get amounts
  const currentTotal = booking.total_amount || 0;
  const originalTotal = booking.original_amount || currentTotal;
  const discountAmount = booking.discount_amount || 0;
  const paid = booking.amount_paid || 0;
  const pendingAmount = currentTotal - paid;
  const paymentPercent = currentTotal > 0 ? Math.round((paid / currentTotal) * 100) : 0;

  const paymentStatus = useMemo(() => {
    if (paid === 0) return { text: "PENDING", color: "bg-yellow-100 text-yellow-700" };
    if (paid >= currentTotal) return { text: "PAID", color: "bg-emerald-100 text-emerald-700" };
    return { text: "PARTIAL", color: "bg-blue-100 text-blue-700" };
  }, [paid, currentTotal]);

  const statusColor = booking.booked_by_owner
    ? "bg-zinc-100 text-zinc-700 border-zinc-200"
    : "bg-emerald-100 text-emerald-700 border-emerald-200";

  const niceMoney = (amount?: number | null) => {
    if (amount === null || amount === undefined) return "—";
    return `₹${amount.toLocaleString()}`;
  };

  return (
    <tr className="hover:bg-zinc-50/70 transition group">
      <td className="px-6 py-5">
        <div className="font-semibold text-zinc-900">{formattedDate}</div>
        <div className="text-sm text-zinc-600 mt-1 flex items-center gap-2">
          <span className="px-2 py-0.5 bg-zinc-100 rounded-full text-xs">{booking.slot}</span>
          {isCompleted ? (
            <span className="text-emerald-600 text-xs">✓ Completed</span>
          ) : (
            <span className="text-blue-600 text-xs">📅 Upcoming</span>
          )}
        </div>
        <div className="text-xs text-zinc-400 font-mono mt-2">{booking.booking_id.slice(0, 8)}...</div>
      </td>

      <td className="px-6 py-5">
        <div className="text-zinc-900 font-medium">{booking.hall_name}</div>
        <div className="text-sm text-zinc-600 mt-1">{booking.spaces_count} spaces</div>
        <div className="text-xs text-zinc-500 mt-1 italic">{booking.spaces_preview}</div>
      </td>

      <td className="px-6 py-5">
        <div className="text-zinc-900 font-medium">{booking.customer?.name || "—"}</div>
        {booking.customer?.phone && <div className="text-sm text-zinc-600 mt-1">📞 {booking.customer.phone}</div>}
        {booking.customer?.email && <div className="text-xs text-zinc-500 mt-1">✉️ {booking.customer.email}</div>}
      </td>

      <td className="px-6 py-5">
        {/* Show current total with strikethrough original if discounted */}
        <div className="flex items-center gap-2 mb-1">
          <span className="text-lg font-bold text-[#D4AF37]">
            ₹{currentTotal.toLocaleString()}
          </span>
          {discountAmount > 0 && (
            <span className="text-sm text-zinc-400 line-through">
              ₹{originalTotal.toLocaleString()}
            </span>
          )}
        </div>
        
        {discountAmount > 0 && (
          <div className="text-xs text-emerald-600 mb-1">
            Total Discount: -₹{discountAmount.toLocaleString()}
          </div>
        )}
        
        <div className="text-xs text-zinc-500 mt-1">Paid: ₹{paid.toLocaleString()}</div>
        
        {/* Progress bar */}
        <div className="w-full bg-zinc-200 rounded-full h-1.5 mt-2">
          <div 
            className="bg-[#D4AF37] h-1.5 rounded-full transition-all"
            style={{ width: `${paymentPercent}%` }}
          />
        </div>
        
        <div className="flex justify-between text-xs mt-1">
          <span className="text-amber-600">Pending: ₹{pendingAmount.toLocaleString()}</span>
          <span className="text-zinc-400">{paymentPercent}%</span>
        </div>
      </td>

      <td className="px-6 py-5">
        <span className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${paymentStatus.color}`}>
          {paymentStatus.text}
        </span>
      </td>

      <td className="px-6 py-5">
        <div className="flex flex-col items-end space-y-2">
          {/* First Row: Add Payment + Discount + View */}
          <div className="flex space-x-2">
            <button
              onClick={() => onPayment(booking)}
              className="inline-flex items-center px-3 sm:px-4 py-2 
                         bg-emerald-500 hover:bg-emerald-600 
                         text-white text-xs font-medium rounded-lg
                         transition-all duration-200 shadow-sm hover:shadow-md
                         focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2"
              title="Add Payment"
            >
              <span className="mr-1">💰</span>
              <span className="hidden sm:inline">Add Payment</span>
              <span className="sm:hidden">Pay</span>
            </button>
            
            <button
              onClick={() => onDiscount(booking)}
              className="inline-flex items-center px-3 sm:px-4 py-2 
                         bg-blue-500 hover:bg-blue-600 
                         text-white text-xs font-medium rounded-lg
                         transition-all duration-200 shadow-sm hover:shadow-md
                         focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              title="Apply Discount"
            >
              <span className="mr-1">🏷️</span>
              <span className="hidden sm:inline">Discount</span>
              <span className="sm:hidden">-%</span>
            </button>
            
            <button
              onClick={() => onView(booking)}
              className={`inline-flex items-center px-3 sm:px-4 py-2 
                         ${goldButton} rounded-lg
                         text-xs font-medium
                         transition-all duration-200 shadow-sm hover:shadow-md
                         focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:ring-offset-2`}
            >
              <span className="mr-1">👁️</span>
              <span>View</span>
            </button>
          </div>

          {/* Second Row: Cancel (only if booked_by_owner) */}
          {booking.booked_by_owner && (
            <button
              onClick={() => onCancel(booking.booking_id)}
              className="inline-flex items-center px-3 sm:px-4 py-2 
                         bg-rose-500 hover:bg-rose-600 
                         text-white text-xs font-medium rounded-lg
                         transition-all duration-200 shadow-sm hover:shadow-md
                         focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2"
              title="Cancel Booking"
            >
              <span className="mr-1">✖</span>
              <span className="hidden sm:inline">Cancel Booking</span>
              <span className="sm:hidden">Cancel</span>
            </button>
          )}
        </div>
      </td>
    </tr>
  );
});

BookingRow.displayName = 'BookingRow';

export default function OwnerDashboardPage() {
  const router = useRouter();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [halls, setHalls] = useState<{ id: string; name: string }[]>([]);
  const [selectedHallId, setSelectedHallId] = useState<string>("all");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [successMessage, setSuccessMessage] = useState("");
  
  // Full booking details for receipt
  const [fullBookingDetails, setFullBookingDetails] = useState<any>(null);
  
  // Discount modal state
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [selectedBookingForDiscount, setSelectedBookingForDiscount] = useState<Booking | null>(null);
  const [discountAmount, setDiscountAmount] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [discountError, setDiscountError] = useState("");
  
  // Tab state
  const [activeTab, setActiveTab] = useState<"upcoming" | "completed" | "pending" | "paid">("upcoming");

  // Search with debounce
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Pagination
  const PAGE_SIZE = 20;
  const [page, setPage] = useState(1);

  // Modal states
  const [selected, setSelected] = useState<Booking | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedBookingForPayment, setSelectedBookingForPayment] = useState<Booking | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentError, setPaymentError] = useState("");

  // Statement modal
  const [statementModalOpen, setStatementModalOpen] = useState(false);
  const [showStatement, setShowStatement] = useState(false);
  const [statementData, setStatementData] = useState<{
    bookings: Booking[];
    summary: any;
    venueName: string;
  } | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

  // Subscription state per venue
  const [venueSubscriptions, setVenueSubscriptions] = useState<Map<string, {
    isActive: boolean;
    expiryDate: string;
    onlineBookingsThisMonth: number;
    bookingsNeededForFree: number;
  }>>(new Map());

  // Premium theme
  const goldBorder = "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
  const goldGlow = "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
  const goldButton = "bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-black";

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const niceMoney = useCallback((amount?: number | null) => {
    if (amount === null || amount === undefined) return "—";
    return `₹${amount.toLocaleString()}`;
  }, []);

  const formatDateTime = useCallback((dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  }, []);

  // Single effect to load all data
  useEffect(() => {
    let isMounted = true;
    
    const fetchData = async () => {
      const token = localStorage.getItem("owner_token");
      if (!token) {
        router.push("/owner");
        return;
      }

      setLoading(true);
      setError("");

      try {
        // Load halls
        const hallsRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/owner/halls`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          }
        );
        
        if (hallsRes.status === 401) {
          localStorage.removeItem("owner_token");
          localStorage.removeItem("owner_id");
          router.push("/owner");
          return;
        }

        const hallsData = await hallsRes.json();
        
        if (!hallsRes.ok) {
          setError(getErrorText(hallsData));
          return;
        }

        const hallsArray = Array.isArray(hallsData) ? hallsData : [];
        
        if (isMounted) {
          setHalls(hallsArray);
          if (hallsArray.length > 0 && selectedHallId === "all") {
            setSelectedHallId(hallsArray[0].id);
          }
        }

        // Load bookings
        const bookingsRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/owner/bookings`,
          {
            headers: { 
              Authorization: `Bearer ${token}`,
              'Cache-Control': 'no-cache',
              'Pragma': 'no-cache'
            },
            cache: 'no-store'
          }
        );

        if (bookingsRes.status === 401) {
          localStorage.removeItem("owner_token");
          localStorage.removeItem("owner_id");
          router.push("/owner");
          return;
        }

        const bookingsData = await bookingsRes.json();

        if (!bookingsRes.ok) {
          setError(getErrorText(bookingsData));
          return;
        }

        if (isMounted) {
          const bookingsArray = Array.isArray(bookingsData?.bookings) ? bookingsData.bookings : [];
          
          // Enhance bookings with original_amount (total + discount)
          const enhancedBookings = bookingsArray.map((b: Booking) => ({
            ...b,
            original_amount: (b.total_amount || 0) + (b.discount_amount || 0)
          }));
          
          setBookings(enhancedBookings);
          
          // Calculate online bookings for each venue this month
          const now = new Date();
          const currentMonth = now.getMonth();
          const currentYear = now.getFullYear();
          
          const venueMap = new Map();
          
          enhancedBookings.forEach((b: Booking) => {
            if (!venueMap.has(b.hall_id)) {
              venueMap.set(b.hall_id, { online: 0, onlineThisMonth: 0 });
            }
            
            const stats = venueMap.get(b.hall_id);
            
            // Count all online bookings (all time)
            if (!b.booked_by_owner) {
              stats.online++;
            }
            
            // Count online bookings created this month
            if (b.created_at && !b.booked_by_owner) {
              const createdDate = new Date(b.created_at);
              if (createdDate.getMonth() === currentMonth && createdDate.getFullYear() === currentYear) {
                stats.onlineThisMonth = (stats.onlineThisMonth || 0) + 1;
              }
            }
          });
          
          // Create subscription status for each venue
          const subs = new Map();
          hallsArray.forEach((hall: any) => {
            const stats = venueMap.get(hall.id) || { online: 0, onlineThisMonth: 0 };
            subs.set(hall.id, {
              isActive: true,
              expiryDate: new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().split('T')[0],
              onlineBookingsThisMonth: stats.onlineThisMonth || 0,
              bookingsNeededForFree: 6
            });
          });
          
          setVenueSubscriptions(subs);
        }
      } catch (err) {
        if (isMounted) {
          setError("Server error");
          setBookings([]);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();
    
    return () => {
      isMounted = false;
    };
  }, [router, selectedHallId]);

  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(""), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  // Get today's date for comparison
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  // Filter bookings by selected hall
  const filteredByHallBookings = useMemo(() => {
    if (selectedHallId === "all") return bookings;
    return bookings.filter(b => b.hall_id === selectedHallId);
  }, [bookings, selectedHallId]);

  /// Split bookings into categories with proper sorting (recent to old)
const { upcomingBookings, completedBookings, pendingBookings, paidBookings } = useMemo(() => {
  const upcoming: Booking[] = [];
  const completed: Booking[] = [];
  const pending: Booking[] = [];
  const paid: Booking[] = [];

  filteredByHallBookings.forEach(booking => {
    const bookingDate = new Date(booking.date);
    bookingDate.setHours(0, 0, 0, 0);
    const paidAmount = booking.amount_paid || 0;
    const totalAmount = booking.total_amount || 0;
    const pendingAmount = totalAmount - paidAmount;
    
    // Categorize by payment status
    if (pendingAmount > 0) {
      pending.push(booking);
    }
    if (paidAmount >= totalAmount && totalAmount > 0) {
      paid.push(booking);
    }
    
    // Categorize by date
    if (bookingDate < today) {
      completed.push(booking);
    } else {
      upcoming.push(booking);
    }
  });

  // Sort all arrays by date (MOST RECENT FIRST)
  // Convert date strings to timestamps for proper comparison
  const sortByDateDesc = (a: Booking, b: Booking) => {
  const dateA = new Date(a.date).getTime();
  const dateB = new Date(b.date).getTime();
  return dateA - dateB; // Ascending: older first
};
  
  upcoming.sort(sortByDateDesc);
  completed.sort(sortByDateDesc);
  pending.sort(sortByDateDesc);
  paid.sort(sortByDateDesc);

  return { 
    upcomingBookings: upcoming, 
    completedBookings: completed, 
    pendingBookings: pending, 
    paidBookings: paid 
  };
}, [filteredByHallBookings, today]);

  // Get current tab bookings
  const currentTabBookings = useMemo(() => {
    switch(activeTab) {
      case "upcoming": return upcomingBookings;
      case "completed": return completedBookings;
      case "pending": return pendingBookings;
      case "paid": return paidBookings;
      default: return upcomingBookings;
    }
  }, [activeTab, upcomingBookings, completedBookings, pendingBookings, paidBookings]);

  // Enhanced financial tracking
  const stats = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const currentDate = now.getDate();
    
    // Initialize counters
    let total = 0;
    let onlineBookings = 0;
    let offlineBookings = 0;
    let completedBookingsCount = 0;
    let upcomingBookingsCount = 0;
    let pendingBookingsCount = 0;
    let paidBookingsCount = 0;
    
    // Financial tracking
    let totalBookingValue = 0;
    let totalOriginalValue = 0;
    let totalDiscountAmount = 0;
    let totalPlatformCommission = 0;
    let totalPaymentsReceived = 0;
    let totalPendingPayments = 0;
    
    // Today's metrics
    let bookingsMadeToday = 0;
    let onlineBookingsToday = 0;
    let offlineBookingsToday = 0;
    let paymentsReceivedToday = 0;
    let netIncomeToday = 0;
    let commissionToday = 0;
    
    // Monthly metrics
    let bookingsMadeThisMonth = 0;
    let onlineBookingsThisMonth = 0;
    let offlineBookingsThisMonth = 0;
    let paymentsReceivedThisMonth = 0;
    let netIncomeThisMonth = 0;
    let monthEarnings = 0;
    let monthOriginalValue = 0;
    let monthDiscountAmount = 0;
    let commissionThisMonth = 0;
    
    // Single pass through bookings
    for (const b of filteredByHallBookings) {
      total++;
      
      const finalAmount = b.total_amount || 0;
      const originalAmount = b.original_amount || finalAmount;
      const discount = b.discount_amount || 0;
      const paid = b.amount_paid || 0;
      
      totalBookingValue += finalAmount;
      totalOriginalValue += originalAmount;
      totalDiscountAmount += discount;
      totalPaymentsReceived += paid;
      totalPendingPayments += (finalAmount - paid);
      
      if (b.booked_by_owner) {
        offlineBookings++;
      } else {
        onlineBookings++;
        totalPlatformCommission += 500;
      }
      
      const bookingDate = new Date(b.date);
      bookingDate.setHours(0, 0, 0, 0);
      
      if (bookingDate < today) {
        completedBookingsCount++;
      } else {
        upcomingBookingsCount++;
      }
      
      // Payment status counts
        const pendingAmount = finalAmount - paid;
        if (pendingAmount > 0) {
          pendingBookingsCount++; // Any pending amount counts
        }
        if (paid >= finalAmount && finalAmount > 0) {
          paidBookingsCount++;
        }
      
      // Check if booking was CREATED today
      if (b.created_at) {
        const createdDate = new Date(b.created_at);
        if (createdDate.getDate() === currentDate && 
            createdDate.getMonth() === currentMonth && 
            createdDate.getFullYear() === currentYear) {
          bookingsMadeToday++;
          
          if (!b.booked_by_owner) {
            onlineBookingsToday++;
            commissionToday += 500;
          } else {
            offlineBookingsToday++;
          }
        }
      }
      
      // Check if booking was CREATED this month
      if (b.created_at) {
        const createdDate = new Date(b.created_at);
        if (createdDate.getMonth() === currentMonth && createdDate.getFullYear() === currentYear) {
          bookingsMadeThisMonth++;
          monthEarnings += finalAmount;
          monthOriginalValue += originalAmount;
          monthDiscountAmount += discount;
          
          if (!b.booked_by_owner) {
            onlineBookingsThisMonth++;
            commissionThisMonth += 500;
          } else {
            offlineBookingsThisMonth++;
          }
        }
      }
      
      // Check if any payments were received today
      if (b.payments && b.payments.length > 0) {
        b.payments.forEach(payment => {
          const paymentDate = new Date(payment.date);
          if (paymentDate.getDate() === currentDate && 
              paymentDate.getMonth() === currentMonth && 
              paymentDate.getFullYear() === currentYear) {
            paymentsReceivedToday += payment.amount;
          }
          
          if (paymentDate.getMonth() === currentMonth && paymentDate.getFullYear() === currentYear) {
            paymentsReceivedThisMonth += payment.amount;
          }
        });
      }
    }
    
    netIncomeToday = paymentsReceivedToday - commissionToday;
    netIncomeThisMonth = paymentsReceivedThisMonth - commissionThisMonth;

    return {
      total,
      onlineBookings,
      offlineBookings,
      onlineBookingsThisMonth,
      offlineBookingsThisMonth,
      completedBookings: completedBookingsCount,
      upcomingBookings: upcomingBookingsCount,
      pendingBookings: pendingBookingsCount,
      paidBookings: paidBookingsCount,
      totalBookingValue,
      totalOriginalValue,
      totalDiscountAmount,
      totalPlatformCommission,
      totalPaymentsReceived,
      totalPendingPayments,
      bookingsMadeToday,
      onlineBookingsToday,
      offlineBookingsToday,
      bookingsMadeThisMonth,
      paymentsReceivedToday,
      paymentsReceivedThisMonth,
      netIncomeToday,
      netIncomeThisMonth,
      commissionToday,
      commissionThisMonth,
      monthEarnings,
      monthOriginalValue,
      monthDiscountAmount
    };
  }, [filteredByHallBookings, today]);

  // Optimized filtering for current tab
  const filteredBookings = useMemo(() => {
    const q = debouncedSearch.toLowerCase().trim();
    if (!q) return currentTabBookings;

    return currentTabBookings.filter((b) => {
      const customerName = (b.customer?.name || "").toLowerCase();
      const customerPhone = (b.customer?.phone || "").toLowerCase();
      const customerEmail = (b.customer?.email || "").toLowerCase();
      const hallName = (b.hall_name || "").toLowerCase();
      const bookingId = (b.booking_id || "").toLowerCase();

      return (
        hallName.includes(q) ||
        bookingId.includes(q) ||
        customerName.includes(q) ||
        customerPhone.includes(q) ||
        customerEmail.includes(q)
      );
    });
  }, [currentTabBookings, debouncedSearch]);

  // Pagination
  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(filteredBookings.length / PAGE_SIZE));
  }, [filteredBookings.length]);

  const pageBookings = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredBookings.slice(start, start + PAGE_SIZE);
  }, [filteredBookings, page]);

  // Reset page when tab, hall, or search changes
  useEffect(() => {
    setPage(1);
  }, [activeTab, debouncedSearch, selectedHallId]);

  const logout = useCallback(() => {
    localStorage.removeItem("owner_token");
    localStorage.removeItem("owner_id");
    router.push("/owner");
  }, [router]);

  const quickBook = useCallback(() => {
    if (halls.length === 0) {
      setError("No halls found. Please create a hall first.");
      return;
    }
    
    if (halls.length === 1) {
      router.push(`/owner/block-slot?hallId=${halls[0].id}`);
    } else {
      router.push("/owner/halls");
    }
  }, [halls, router]);

  // Discount handlers
  const openDiscountModal = useCallback((booking: Booking) => {
    setSelectedBookingForDiscount(booking);
    setDiscountAmount("");
    setDiscountReason("");
    setDiscountError("");
    setDiscountModalOpen(true);
  }, []);

  const applyDiscount = useCallback(async () => {
    const token = localStorage.getItem("owner_token");
    
    if (!selectedBookingForDiscount) return;
    
    const additionalAmount = parseInt(discountAmount);
    if (!additionalAmount || additionalAmount <= 0) {
      setDiscountError("Please enter a valid discount amount");
      return;
    }
    
    const currentDiscount = selectedBookingForDiscount.discount_amount || 0;
    const newTotalDiscount = currentDiscount + additionalAmount;
    const originalTotal = selectedBookingForDiscount.original_amount || 
                          (selectedBookingForDiscount.total_amount || 0) + currentDiscount;
    
    if (newTotalDiscount > originalTotal) {
      setDiscountError(`Total discount cannot exceed original amount of ${niceMoney(originalTotal)}`);
      return;
    }
    
    try {
      setLoading(true);
      
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/owner/bookings/apply-discount`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            booking_id: selectedBookingForDiscount.booking_id,
            discount_amount: newTotalDiscount,
            reason: discountReason || null,
          }),
        }
      );
      
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.detail || "Failed to apply discount");
      
      setBookings(prev => prev.map(b => 
        b.booking_id === selectedBookingForDiscount.booking_id
          ? { 
              ...b, 
              discount_amount: data.discount_amount,
              total_amount: data.new_total,
            }
          : b
      ));
      
      setSuccessMessage(`✅ Additional discount of ₹${additionalAmount.toLocaleString()} applied. Total discount: ₹${data.discount_amount.toLocaleString()}`);
      setDiscountModalOpen(false);
      setSelected(null);
      
    } catch (err: any) {
      setDiscountError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedBookingForDiscount, discountAmount, discountReason, niceMoney]);

  const openPaymentModal = useCallback((booking: Booking) => {
    setSelectedBookingForPayment(booking);
    setPaymentAmount("");
    setPaymentMethod("CASH");
    setPaymentReference("");
    setPaymentError("");
    setPaymentModalOpen(true);
  }, []);

  const validatePayment = useCallback((amount: number, booking: Booking) => {
    const pendingAmount = (booking.total_amount || 0) - (booking.amount_paid || 0);
    if (amount <= 0) {
      return "Payment amount must be greater than 0";
    }
    if (amount > pendingAmount) {
      return `Payment cannot exceed pending amount of ${niceMoney(pendingAmount)}`;
    }
    return null;
  }, [niceMoney]);

  const addPayment = useCallback(async () => {
    const token = localStorage.getItem("owner_token");
    
    if (!selectedBookingForPayment) return;
    
    const amount = parseInt(paymentAmount);
    const validationError = validatePayment(amount, selectedBookingForPayment);
    
    if (validationError) {
      setPaymentError(validationError);
      return;
    }
    
    try {
      setLoading(true);
      setPaymentError("");
      
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/owner/bookings/add-payment`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            booking_id: selectedBookingForPayment.booking_id,
            amount: amount,
            payment_method: paymentMethod,
            reference: paymentReference || null,
          }),
        }
      );
      
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.detail || "Failed to record payment");
      
      if (data.booking) {
        setBookings(prev => prev.map(b => 
          b.booking_id === data.booking.booking_id
            ? { 
                ...b, 
                amount_paid: data.booking.amount_paid,
                payments: data.booking.payments 
              }
            : b
        ));
      }
      
      setSuccessMessage(`✅ Payment of ${niceMoney(amount)} recorded successfully`);
      setPaymentModalOpen(false);
      setSelected(null);
      
    } catch (err: any) {
      setPaymentError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedBookingForPayment, paymentAmount, validatePayment, paymentMethod, paymentReference, niceMoney]);

  const cancelBooking = useCallback(async (bookingId: string) => {
    const token = localStorage.getItem("owner_token");
    
    if (!confirm("Are you sure you want to cancel this booking? This action cannot be undone.")) return;
    
    try {
      setLoading(true);
      
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/bookings/${bookingId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.detail || "Failed to cancel booking");
      
      setBookings(prev => prev.filter(b => b.booking_id !== bookingId));
      setSelected(null);
      setSuccessMessage("✅ Booking cancelled successfully");
      
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Function to fetch full booking details for receipt
  const fetchFullBookingDetails = useCallback(async (bookingId: string) => {
    const token = localStorage.getItem("owner_token");
    if (!token) return;

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/bookings/${bookingId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }
      );
      
      if (res.ok) {
        const data = await res.json();
        
        // Enhance spaces with calculated prices
        const enhancedSpaces = data.spaces.map((space: any, index: number) => {
          let calculatedPrice = 0;
          
          if (data.pricing_model === "RENT") {
            if (data.slot_type === "FULL_DAY") {
              calculatedPrice = space.price_full_day || 0;
            } else {
              calculatedPrice = space.price_half_day || 0;
            }
          } else if (data.pricing_model === "PER_PERSON") {
            const guestCount = data.guest_counts?.[index] || 0;
            const foodType = data.food_types?.[index] || "VEG";
            const perPersonPrice = foodType === "VEG" 
              ? space.price_per_person_veg 
              : space.price_per_person_nonveg;
            const multiplier = data.slot_type === "FULL_DAY" ? 2 : 1;
            calculatedPrice = (perPersonPrice || 0) * guestCount * multiplier;
          }
          
          return {
            ...space,
            calculated_price: calculatedPrice
          };
        });
        
        const enhancedBooking = {
          ...data,
          spaces: enhancedSpaces,
          hall: data.hall || data.spaces?.[0]?.hall || { name: data.hall_name || "Venue", address: "" }
        };
        
        setFullBookingDetails(enhancedBooking);
      }
    } catch (error) {
      console.error("Error fetching booking details:", error);
    }
  }, []);

  const handleViewBooking = useCallback((booking: Booking) => {
    setSelected(booking);
    setShowReceiptModal(false); // Ensure receipt is closed
  }, []);

  const handleViewReceipt = useCallback(async () => {
    if (!selected) return;
    
    await fetchFullBookingDetails(selected.booking_id);
    setShowReceiptModal(true);
  }, [selected, fetchFullBookingDetails]);

  const handlePaymentClick = useCallback((booking: Booking) => {
    openPaymentModal(booking);
  }, [openPaymentModal]);

  const handleDiscountClick = useCallback((booking: Booking) => {
    openDiscountModal(booking);
  }, [openDiscountModal]);

  const handleCancelClick = useCallback((bookingId: string) => {
    cancelBooking(bookingId);
  }, [cancelBooking]);

  const generateStatement = useCallback(async () => {
    const token = localStorage.getItem("owner_token");
    
    try {
      setLoading(true);
      
      const monthBookings = filteredByHallBookings.filter(b => {
        const d = new Date(b.date);
        return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
      });
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const completedCount = monthBookings.filter(b => {
        const bookingDate = new Date(b.date);
        bookingDate.setHours(0, 0, 0, 0);
        return bookingDate < today;
      }).length;
      
      const upcomingCount = monthBookings.filter(b => {
        const bookingDate = new Date(b.date);
        bookingDate.setHours(0, 0, 0, 0);
        return bookingDate >= today;
      }).length;
      
      const totalEarnings = monthBookings.reduce((sum, b) => {
        return sum + (b.total_amount || 0);
      }, 0);
      
      const totalCollected = monthBookings.reduce((sum, b) => {
        return sum + (b.amount_paid || 0);
      }, 0);
      
      const onlineBookings = monthBookings.filter(b => !b.booked_by_owner).length;
      const offlineBookings = monthBookings.filter(b => b.booked_by_owner).length;
      
      const platformCommission = onlineBookings * 500;
      
      const customerPending = monthBookings.reduce((sum, b) => {
        return sum + ((b.total_amount || 0) - (b.amount_paid || 0));
      }, 0);
      
      const summary = {
        month: new Date(selectedYear, selectedMonth).toLocaleString('default', { month: 'long' }),
        year: selectedYear,
        total_earnings: totalEarnings,
        total_collected: totalCollected,
        online_bookings: onlineBookings,
        offline_bookings: offlineBookings,
        platform_commission: platformCommission,
        customer_pending: customerPending,
        bookings_count: monthBookings.length,
        completed_count: completedCount,
        upcoming_count: upcomingCount
      };
      
      const venueName = selectedHallId !== "all" 
        ? halls.find(h => h.id === selectedHallId)?.name || "Your Venue"
        : "All Venues";
      
      setStatementData({
        bookings: monthBookings,
        summary,
        venueName
      });
      setShowStatement(true);
      
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
      setStatementModalOpen(false);
    }
  }, [filteredByHallBookings, selectedMonth, selectedYear, selectedHallId, halls]);

  const refreshData = useCallback(async () => {
    const token = localStorage.getItem("owner_token");
    if (!token) return;

    setLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/owner/bookings`,
        {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache'
          },
          cache: 'no-store'
        }
      );

      const data = await res.json();
      
      if (res.ok) {
        const bookingsArray = Array.isArray(data?.bookings) ? data.bookings : [];
        const enhancedBookings = bookingsArray.map((b: Booking) => ({
          ...b,
          original_amount: (b.total_amount || 0) + (b.discount_amount || 0)
        }));
        setBookings(enhancedBookings);
        setSuccessMessage("✅ Data refreshed");
        setTimeout(() => setSuccessMessage(""), 3000);
      }
    } catch (err) {
      console.error("Refresh error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Get current venue subscription
  const currentVenueSub = selectedHallId !== "all" ? venueSubscriptions.get(selectedHallId) : null;

  return (
    <div className="min-h-screen w-full bg-white">
      <div className="min-h-screen bg-gradient-to-b from-zinc-50 via-white to-zinc-100">
        <div className="w-full px-4 sm:px-8 py-10">
          <div className="max-w-7xl mx-auto space-y-8">

            {/* HEADER */}
            <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}>
              <div className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`} />
              <div className="relative rounded-[32px] bg-white/75 backdrop-blur-xl border border-white/40 px-6 py-6 sm:px-8 sm:py-7">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div>
                    <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900">
                      Owner Dashboard
                    </h1>
                    <p className="text-zinc-600 mt-2">
                      Manage your venues, track earnings, and view all bookings ✨
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={quickBook}
                      className={`px-4 py-2.5 rounded-xl font-medium text-black transition-all whitespace-nowrap
                      hover:shadow-lg hover:-translate-y-0.5 ${goldButton}`}
                    >
                      ⚡ Quick Book
                    </button>
                    <button
                      onClick={() => router.push("/owner/halls")}
                      className={`px-4 py-2.5 rounded-xl font-medium text-black transition-all whitespace-nowrap
                      hover:shadow-lg hover:-translate-y-0.5 ${goldButton}`}
                    >
                      🏛️ My Halls
                    </button>
                    <button
                      onClick={() => setStatementModalOpen(true)}
                      className={`px-4 py-2.5 rounded-xl font-medium text-black transition-all whitespace-nowrap
                      hover:shadow-lg hover:-translate-y-0.5 ${goldButton}`}
                    >
                      📊 Statement
                    </button>
                    <button
                      onClick={refreshData}
                      className={`px-4 py-2.5 rounded-xl font-medium text-black transition-all whitespace-nowrap
                      hover:shadow-lg hover:-translate-y-0.5 ${goldButton}`}
                    >
                      ↻ Refresh
                    </button>
                    <button
                      onClick={logout}
                      className={`px-4 py-2.5 rounded-xl font-medium text-black transition-all whitespace-nowrap
                      hover:shadow-lg hover:-translate-y-0.5 ${goldButton}`}
                    >
                      → Logout
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* SUCCESS MESSAGE */}
            {successMessage && (
              <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-4 animate-in fade-in">
                <p className="text-emerald-700 font-medium flex items-center gap-2">
                  <span>✅</span> {successMessage}
                </p>
              </div>
            )}

            {/* VENUE SELECTOR & SUBSCRIPTION CARD */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
              {/* Venue Selector */}
              <div className="lg:col-span-3 bg-white rounded-2xl p-5 border border-zinc-200 shadow-sm">
                <p className="text-sm text-zinc-500 mb-2">Select Venue</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setSelectedHallId("all")}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                      selectedHallId === "all"
                        ? "bg-[#D4AF37] text-white"
                        : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                    }`}
                  >
                    All Venues
                  </button>
                  {halls.map((hall) => (
                    <button
                      key={hall.id}
                      onClick={() => setSelectedHallId(hall.id)}
                      className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                        selectedHallId === hall.id
                          ? "bg-[#D4AF37] text-white"
                          : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                      }`}
                    >
                      {hall.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Subscription Card */}
              {selectedHallId !== "all" && currentVenueSub && (
                <div className="bg-gradient-to-br from-amber-50 to-yellow-50/50 rounded-2xl p-5 border border-amber-200 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-zinc-700">Venue Subscription</p>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      currentVenueSub.isActive 
                        ? 'bg-emerald-100 text-emerald-700' 
                        : 'bg-amber-100 text-amber-700'
                    }`}>
                      {currentVenueSub.isActive ? 'Active' : 'Due'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mb-1">Valid till</p>
                  <p className="text-lg font-semibold text-zinc-900">
                    {new Date(currentVenueSub.expiryDate).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    })}
                  </p>
                  <div className="mt-3 pt-3 border-t border-amber-200/50">
                    <p className="text-xs text-zinc-500">Online bookings this month</p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xl font-bold text-[#D4AF37]">
                        {currentVenueSub.onlineBookingsThisMonth}
                      </span>
                      <span className="text-xs text-zinc-400">/ {currentVenueSub.bookingsNeededForFree}</span>
                    </div>
                    <div className="w-full bg-zinc-200 rounded-full h-1.5 mt-2">
                      <div 
                        className="bg-[#D4AF37] h-1.5 rounded-full transition-all"
                        style={{ 
                          width: `${Math.min(100, (currentVenueSub.onlineBookingsThisMonth / currentVenueSub.bookingsNeededForFree) * 100)}%` 
                        }}
                      />
                    </div>
                    <p className="text-xs text-zinc-500 mt-2">
                      {currentVenueSub.onlineBookingsThisMonth >= currentVenueSub.bookingsNeededForFree
                        ? "🎉 Free this month! 6+ bookings"
                        : `${currentVenueSub.bookingsNeededForFree - currentVenueSub.onlineBookingsThisMonth} more to waive subscription`
                      }
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* STATS CARDS - Updated with today's metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Bookings Card */}
              <div className="bg-white rounded-2xl p-5 border border-zinc-200 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm text-zinc-500">Bookings</p>
                  <span className="text-2xl">📊</span>
                </div>
                <div className="space-y-2">
                  <div>
                    <p className="text-xs text-zinc-400">Today</p>
                    <p className="text-2xl font-bold text-zinc-900">
                      {stats.bookingsMadeToday} <span className="text-sm font-normal text-zinc-500">({stats.onlineBookingsToday} online · {stats.offlineBookingsToday} offline)</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">This Month</p>
                    <p className="text-2xl font-bold text-[#D4AF37]">
                      {stats.bookingsMadeThisMonth} <span className="text-sm font-normal text-zinc-500">({stats.onlineBookingsThisMonth} online · {stats.offlineBookingsThisMonth} offline)</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Payments Received Card */}
              <div className="bg-white rounded-2xl p-5 border border-zinc-200 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm text-zinc-500">Payments Received</p>
                  <span className="text-2xl">💰</span>
                </div>
                <div className="space-y-2">
                  <div>
                    <p className="text-xs text-zinc-400">Today</p>
                    <p className="text-2xl font-bold text-emerald-600">{niceMoney(stats.paymentsReceivedToday)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">This Month</p>
                    <p className="text-2xl font-bold text-[#D4AF37]">{niceMoney(stats.paymentsReceivedThisMonth)}</p>
                  </div>
                </div>
              </div>

              {/* Net Income Card */}
              <div className="bg-white rounded-2xl p-5 border border-zinc-200 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm text-zinc-500">Net Income</p>
                  <span className="text-2xl">📈</span>
                </div>
                <div className="space-y-2">
                  <div>
                    <p className="text-xs text-zinc-400">Today</p>
                    <p className="text-2xl font-bold text-emerald-600">{niceMoney(stats.netIncomeToday)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">This Month</p>
                    <p className="text-2xl font-bold text-[#D4AF37]">{niceMoney(stats.netIncomeThisMonth)}</p>
                  </div>
                </div>
              </div>

              {/* Pending Payments Card */}
              <div className="bg-white rounded-2xl p-5 border border-zinc-200 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm text-zinc-500">Pending Payments</p>
                  <span className="text-2xl">⏳</span>
                </div>
                <p className="text-3xl font-bold text-amber-600">{niceMoney(stats.totalPendingPayments)}</p>
                <p className="text-xs text-zinc-400 mt-2">Total pending across all bookings</p>
                <div className="flex justify-between mt-2 text-xs">
                  <span className="text-zinc-500">Pending bookings:</span>
                  <span className="font-medium text-amber-600">{stats.pendingBookings}</span>
                </div>
              </div>
            </div>

            {/* SEARCH */}
            <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}>
              <div className={`absolute inset-0 rounded-[34px] opacity-[0.05] blur-md ${goldGlow}`} />
              <div className="relative rounded-[32px] bg-white/80 backdrop-blur-xl border border-white/40 p-6">
                <div className="flex flex-col lg:flex-row gap-6 lg:items-center lg:justify-between">
                  <div className="flex-1 relative">
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search by hall, customer, phone, booking ID..."
                      className="w-full px-5 py-4 rounded-2xl border border-zinc-200 bg-white outline-none
                      focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] pl-12"
                    />
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 text-xl">
                      🔍
                    </span>
                  </div>
                  <div className="text-sm text-zinc-600 whitespace-nowrap">
                    Showing <span className="font-semibold text-zinc-900">{pageBookings.length}</span> of{" "}
                    <span className="font-semibold text-zinc-900">{filteredBookings.length}</span> {activeTab} bookings
                  </div>
                </div>
              </div>
            </div>

            {/* ERROR */}
            {!loading && error && (
              <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6">
                <p className="text-rose-700 font-medium flex items-center gap-2">⚠️ {error}</p>
              </div>
            )}

            {/* TABS - Updated with 4 categories */}
            <div className="flex border-b border-zinc-200 overflow-x-auto">
              <button
                onClick={() => setActiveTab("upcoming")}
                className={`px-6 py-3 font-medium text-sm transition-all relative whitespace-nowrap ${
                  activeTab === "upcoming"
                    ? "text-[#D4AF37] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#D4AF37]"
                    : "text-zinc-500 hover:text-zinc-700"
                }`}
              >
                Upcoming ({upcomingBookings.length})
              </button>
              <button
                onClick={() => setActiveTab("completed")}
                className={`px-6 py-3 font-medium text-sm transition-all relative whitespace-nowrap ${
                  activeTab === "completed"
                    ? "text-[#D4AF37] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#D4AF37]"
                    : "text-zinc-500 hover:text-zinc-700"
                }`}
              >
                Completed ({completedBookings.length})
              </button>
              <button
                onClick={() => setActiveTab("pending")}
                className={`px-6 py-3 font-medium text-sm transition-all relative whitespace-nowrap ${
                  activeTab === "pending"
                    ? "text-[#D4AF37] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#D4AF37]"
                    : "text-zinc-500 hover:text-zinc-700"
                }`}
              >
                Pending ({pendingBookings.length})
              </button>
              <button
                onClick={() => setActiveTab("paid")}
                className={`px-6 py-3 font-medium text-sm transition-all relative whitespace-nowrap ${
                  activeTab === "paid"
                    ? "text-[#D4AF37] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#D4AF37]"
                    : "text-zinc-500 hover:text-zinc-700"
                }`}
              >
                Paid ({paidBookings.length})
              </button>
            </div>

            {/* BOOKINGS TABLE */}
            <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}>
              <div className={`absolute inset-0 rounded-[34px] opacity-[0.05] blur-md ${goldGlow}`} />
              <div className="relative rounded-[32px] bg-white/85 backdrop-blur-xl border border-white/40 overflow-hidden">

                {/* Table Header with Pagination */}
                <div className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-zinc-200">
                  <h2 className="text-lg font-semibold text-zinc-900">
                    {activeTab === "upcoming" ? "Upcoming Bookings" : 
                     activeTab === "completed" ? "Completed Bookings" :
                     activeTab === "pending" ? "Pending Payment Bookings" : "Paid Bookings"}
                  </h2>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="px-4 py-2.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 
                      transition disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      ← Previous
                    </button>
                    <div className="px-4 py-2.5 bg-zinc-100 rounded-xl">
                      <span className="text-sm">Page {page} of {totalPages}</span>
                    </div>
                    <button
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page >= totalPages}
                      className={`px-4 py-2.5 rounded-xl font-medium text-black transition-all
                      hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed ${goldButton}`}
                    >
                      Next →
                    </button>
                  </div>
                </div>

                {/* Loading State */}
                {loading ? (
                  <div className="p-6 space-y-4">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="h-16 bg-zinc-100 animate-pulse rounded-2xl" />
                    ))}
                  </div>
                ) : !error && pageBookings.length === 0 ? (
                  <div className="text-center py-20">
                    <div className="text-6xl mb-4">📭</div>
                    <p className="text-zinc-500 text-lg">No {activeTab} bookings found</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-zinc-50 border-b border-zinc-200">
                        <tr className="text-left text-zinc-600">
                          <th className="px-6 py-4 font-semibold">Booking</th>
                          <th className="px-6 py-4 font-semibold">Hall / Spaces</th>
                          <th className="px-6 py-4 font-semibold">Customer</th>
                          <th className="px-6 py-4 font-semibold">Amount</th>
                          <th className="px-6 py-4 font-semibold">Payment Status</th>
                          <th className="px-6 py-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {pageBookings.map((b) => (
                          <BookingRow
                            key={b.booking_id}
                            booking={b}
                            onView={handleViewBooking}
                            onPayment={handlePaymentClick}
                            onCancel={handleCancelClick}
                            onDiscount={handleDiscountClick}
                            goldButton={goldButton}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="text-center pt-4">
              <p className="text-xs text-zinc-500">
                Owner Panel • Powered by <span className="font-semibold text-[#D4AF37]">Momentra</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* STATEMENT MODAL - Month Selection */}
      {statementModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setStatementModalOpen(false)} />
          <div className="relative w-full max-w-md animate-in fade-in zoom-in duration-300">
            <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-2xl`}>
              <div className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`} />
              <div className="relative rounded-[32px] bg-white/95 backdrop-blur-xl border border-white/40 overflow-hidden p-6">
                
                <h3 className="text-xl font-semibold text-zinc-900 mb-4">Generate Monthly Statement</h3>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">Month</label>
                    <select
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 outline-none focus:ring-2 focus:ring-[#D4AF37]"
                    >
                      {Array.from({ length: 12 }).map((_, i) => (
                        <option key={i} value={i}>
                          {new Date(2000, i).toLocaleString('default', { month: 'long' })}
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">Year</label>
                    <select
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 outline-none focus:ring-2 focus:ring-[#D4AF37]"
                    >
                      {Array.from({ length: 5 }).map((_, i) => {
                        const year = new Date().getFullYear() - 2 + i;
                        return (
                          <option key={year} value={year}>{year}</option>
                        );
                      })}
                    </select>
                  </div>
                  
                  <div className="flex gap-3 pt-4">
                    <button
                      onClick={() => setStatementModalOpen(false)}
                      className="flex-1 px-6 py-3 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={generateStatement}
                      disabled={loading}
                      className={`flex-1 px-6 py-3 rounded-xl font-medium text-black transition-all
                      hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-50 ${goldButton}`}
                    >
                      {loading ? "Generating..." : "Generate →"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STATEMENT DISPLAY */}
      {showStatement && statementData && (
        <MonthlyStatement
          bookings={statementData.bookings}
          summary={statementData.summary}
          venueName={statementData.venueName}
          onClose={() => {
            setShowStatement(false);
            setStatementData(null);
          }}
        />
      )}

      {/* PAYMENT MODAL */}
      {paymentModalOpen && selectedBookingForPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setPaymentModalOpen(false)} />
          <div className="relative w-full max-w-md animate-in fade-in zoom-in duration-300">
            <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-2xl`}>
              <div className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`} />
              <div className="relative rounded-[32px] bg-white/95 backdrop-blur-xl border border-white/40 overflow-hidden p-6">
                
                <h3 className="text-xl font-semibold text-zinc-900 mb-4">Record Payment</h3>
                
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-zinc-500">Total Amount</p>
                      <p className="text-lg font-bold text-[#D4AF37]">{niceMoney(selectedBookingForPayment.total_amount)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-500">Discount</p>
                      <p className="text-lg font-bold text-emerald-600">{niceMoney(selectedBookingForPayment.discount_amount)}</p>
                    </div>
                  </div>
                  
                  <div className="bg-amber-50 p-3 rounded-lg">
                    <p className="text-sm text-amber-700">
                      Final Amount: {niceMoney(selectedBookingForPayment.total_amount || 0)}
                    </p>
                    <p className="text-xs text-blue-600 mt-1">
                      Already Paid: {niceMoney(selectedBookingForPayment.amount_paid)}
                    </p>
                    <p className="text-xs text-amber-600 mt-1">
                      Pending: {niceMoney((selectedBookingForPayment.total_amount || 0) - (selectedBookingForPayment.amount_paid || 0))}
                    </p>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">Payment Amount (₹)</label>
                    <input
                      type="number"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 outline-none focus:ring-2 focus:ring-[#D4AF37]"
                      placeholder="Enter amount"
                      max={(selectedBookingForPayment.total_amount || 0) - (selectedBookingForPayment.amount_paid || 0)}
                    />
                  </div>
                  
                  {paymentError && (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200">
                      <p className="text-rose-600 text-sm">{paymentError}</p>
                    </div>
                  )}
                  
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">Payment Method</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 outline-none focus:ring-2 focus:ring-[#D4AF37]"
                    >
                      <option value="CASH">Cash</option>
                      <option value="CARD">Card</option>
                      <option value="UPI">UPI</option>
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">Reference (Optional)</label>
                    <input
                      type="text"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 outline-none focus:ring-2 focus:ring-[#D4AF37]"
                      placeholder="Transaction ID, UTR, etc."
                    />
                  </div>
                  
                  <div className="flex gap-3 pt-4">
                    <button
                      onClick={() => setPaymentModalOpen(false)}
                      className="flex-1 px-6 py-3 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={addPayment}
                      disabled={!paymentAmount || loading}
                      className={`flex-1 px-6 py-3 rounded-xl font-medium text-black transition-all
                      hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-50 ${goldButton}`}
                    >
                      {loading ? "Processing..." : "Record Payment"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DISCOUNT MODAL */}
      {discountModalOpen && selectedBookingForDiscount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDiscountModalOpen(false)} />
          <div className="relative w-full max-w-md animate-in fade-in zoom-in duration-300">
            <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-2xl`}>
              <div className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`} />
              <div className="relative rounded-[32px] bg-white/95 backdrop-blur-xl border border-white/40 overflow-hidden p-6">
                
                <h3 className="text-xl font-semibold text-zinc-900 mb-4">Apply Additional Discount</h3>
                
                <div className="space-y-4">
                  <div className="bg-zinc-50 p-3 rounded-lg space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-zinc-600">Original Amount:</span>
                      <span className="font-bold text-[#D4AF37]">{niceMoney(selectedBookingForDiscount.original_amount)}</span>
                    </div>
                    {selectedBookingForDiscount.discount_amount ? (
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-600">Current Discount:</span>
                        <span className="font-bold text-emerald-600">-{niceMoney(selectedBookingForDiscount.discount_amount)}</span>
                      </div>
                    ) : null}
                    <div className="flex justify-between text-sm pt-2 border-t border-zinc-200">
                      <span className="text-zinc-600">Current Total:</span>
                      <span className="font-bold text-zinc-900">{niceMoney(selectedBookingForDiscount.total_amount)}</span>
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">Additional Discount Amount (₹)</label>
                    <input
                      type="number"
                      value={discountAmount}
                      onChange={(e) => setDiscountAmount(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 outline-none focus:ring-2 focus:ring-[#D4AF37]"
                      placeholder="Enter additional discount"
                      max={(selectedBookingForDiscount.original_amount || 0) - (selectedBookingForDiscount.total_amount || 0)}
                    />
                    <p className="text-xs text-zinc-500 mt-1">
                      Max additional discount: {niceMoney((selectedBookingForDiscount.original_amount || 0) - (selectedBookingForDiscount.total_amount || 0))}
                    </p>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">Reason (Optional)</label>
                    <input
                      type="text"
                      value={discountReason}
                      onChange={(e) => setDiscountReason(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 outline-none focus:ring-2 focus:ring-[#D4AF37]"
                      placeholder="e.g., Customer loyalty, early booking"
                    />
                  </div>
                  
                  {discountError && (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200">
                      <p className="text-rose-600 text-sm">{discountError}</p>
                    </div>
                  )}
                  
                  <div className="flex gap-3 pt-4">
                    <button
                      onClick={() => setDiscountModalOpen(false)}
                      className="flex-1 px-6 py-3 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={applyDiscount}
                      disabled={!discountAmount || loading}
                      className={`flex-1 px-6 py-3 rounded-xl font-medium text-black transition-all
                      hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-50 ${goldButton}`}
                    >
                      {loading ? "Applying..." : "Apply Additional Discount"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DETAILS MODAL */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelected(null)} />
          <div className="relative w-full max-w-4xl animate-in fade-in zoom-in duration-300">
            <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-2xl`}>
              <div className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`} />
              <div className="relative rounded-[32px] bg-white/95 backdrop-blur-xl border border-white/40 overflow-hidden">
                
                {/* Modal Header */}
                <div className="flex items-center justify-between p-6 border-b border-zinc-200">
                  <div>
                    <p className="text-xs text-zinc-500 uppercase tracking-wider">Booking Details</p>
                    <h3 className="text-xl font-semibold text-zinc-900 mt-1">{selected.hall_name}</h3>
                    <p className="text-xs text-zinc-500 font-mono mt-1">{selected.booking_id}</p>
                  </div>
                  <button
                    onClick={() => setSelected(null)}
                    className="w-10 h-10 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 transition flex items-center justify-center text-xl"
                  >
                    ✕
                  </button>
                </div>

                {/* Modal Content */}
                <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
                  
                  {/* Info Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-zinc-50 rounded-xl p-4 border border-zinc-200">
                      <p className="text-xs text-zinc-500 mb-1">Date</p>
                      <p className="font-semibold text-zinc-900">{new Date(selected.date).toLocaleDateString('en-IN')}</p>
                    </div>
                    <div className="bg-zinc-50 rounded-xl p-4 border border-zinc-200">
                      <p className="text-xs text-zinc-500 mb-1">Slot</p>
                      <p className="font-semibold text-zinc-900">{selected.slot}</p>
                    </div>
                    <div className="bg-zinc-50 rounded-xl p-4 border border-zinc-200">
                      <p className="text-xs text-zinc-500 mb-1">Spaces</p>
                      <p className="font-semibold text-zinc-900">{selected.spaces_count}</p>
                      <p className="text-xs text-zinc-500 mt-1">{selected.spaces_preview}</p>
                    </div>
                    <div className="bg-zinc-50 rounded-xl p-4 border border-zinc-200">
                      <p className="text-xs text-zinc-500 mb-1">Type</p>
                      <span className={`inline-block px-3 py-1.5 rounded-full text-xs font-semibold border ${
                        selected.booked_by_owner
                          ? "bg-zinc-100 text-zinc-700 border-zinc-200"
                          : "bg-emerald-100 text-emerald-700 border-emerald-200"
                      }`}>
                        {selected.booked_by_owner ? "🔒 Blocked" : "✅ Booked"}
                      </span>
                    </div>
                  </div>

                  {/* Payment Details */}
                  <div className="bg-white rounded-xl border border-zinc-200 p-5">
                    <p className="text-sm font-semibold text-zinc-900 mb-4 flex items-center gap-2">
                      <span>💰</span> Payment Details
                    </p>
                    
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4 p-4 bg-amber-50 rounded-lg">
                        <div>
                          <p className="text-xs text-zinc-500">Original Amount</p>
                          <p className="text-xl font-bold text-[#D4AF37]">{niceMoney(selected.original_amount)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-zinc-500">Discount</p>
                          <p className="text-lg font-semibold text-emerald-600">{niceMoney(selected.discount_amount)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-zinc-500">Final Amount</p>
                          <p className="text-xl font-bold text-[#D4AF37]">{niceMoney(selected.total_amount)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-zinc-500">Amount Paid</p>
                          <p className="text-xl font-bold text-emerald-600">{niceMoney(selected.amount_paid)}</p>
                        </div>
                      </div>

                      {selected.payments && selected.payments.length > 0 && (
                        <div>
                          <p className="text-sm font-medium text-zinc-700 mb-3">Payment History</p>
                          <div className="border border-zinc-200 rounded-lg overflow-hidden">
                            <table className="w-full">
                              <thead className="bg-zinc-50">
                                <tr>
                                  <th className="px-4 py-2 text-left text-xs font-medium text-zinc-500">Date</th>
                                  <th className="px-4 py-2 text-left text-xs font-medium text-zinc-500">Amount</th>
                                  <th className="px-4 py-2 text-left text-xs font-medium text-zinc-500">Mode</th>
                                  <th className="px-4 py-2 text-left text-xs font-medium text-zinc-500">Reference</th>
                                  <th className="px-4 py-2 text-left text-xs font-medium text-zinc-500">Paid By</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-zinc-100">
                                {selected.payments.map((payment, idx) => (
                                  <tr key={idx}>
                                    <td className="px-4 py-2 text-sm">{formatDateTime(payment.date)}</td>
                                    <td className="px-4 py-2 text-sm font-medium text-emerald-600">₹{payment.amount.toLocaleString()}</td>
                                    <td className="px-4 py-2 text-sm">
                                      <span className="px-2 py-1 bg-zinc-100 rounded-full text-xs">
                                        {payment.mode}
                                      </span>
                                    </td>
                                    <td className="px-4 py-2 text-sm text-zinc-500">{payment.reference || '—'}</td>
                                    <td className="px-4 py-2 text-sm">
                                      <span className={`px-2 py-1 rounded-full text-xs ${
                                        payment.paid_by === 'OWNER' 
                                          ? 'bg-amber-100 text-amber-700' 
                                          : 'bg-blue-100 text-blue-700'
                                      }`}>
                                        {payment.paid_by === 'OWNER' ? 'Owner' : 'Customer'}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Customer Details */}
                  {selected.customer && (
                    <div className="bg-white rounded-xl border border-zinc-200 p-5">
                      <p className="text-sm font-semibold text-zinc-900 mb-4 flex items-center gap-2">
                        <span>👤</span> Customer Information
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <p className="text-xs text-zinc-500 mb-1">Name</p>
                          <p className="font-medium text-zinc-900">{selected.customer.name || "—"}</p>
                        </div>
                        <div>
                          <p className="text-xs text-zinc-500 mb-1">Phone</p>
                          <p className="font-medium text-zinc-900">{selected.customer.phone || "—"}</p>
                        </div>
                        <div>
                          <p className="text-xs text-zinc-500 mb-1">Email</p>
                          <p className="font-medium text-zinc-900 break-all">{selected.customer.email || "—"}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex justify-end gap-3 pt-4 border-t border-zinc-200">
                    <button
                      onClick={handleViewReceipt}
                      disabled={loading}
                      className={`px-6 py-3 rounded-xl font-medium text-black transition-all
                      hover:shadow-xl hover:-translate-y-0.5 disabled:opacity-50 ${goldButton}`}
                    >
                      {loading ? "Loading..." : "View Receipt"}
                    </button>
                    
                    <button
                      onClick={() => setSelected(null)}
                      className="px-6 py-3 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 transition"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RECEIPT MODAL */}
      {showReceiptModal && fullBookingDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8 overflow-y-auto">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => {
            setShowReceiptModal(false);
            setFullBookingDetails(null);
          }} />
          <div className="relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <BookingReceipt
              booking={fullBookingDetails}
              hallName={fullBookingDetails.hall?.name || fullBookingDetails.hall_name || "Venue"}
              hallAddress={fullBookingDetails.hall?.address || ""}
              onClose={() => {
                setShowReceiptModal(false);
                setFullBookingDetails(null);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}