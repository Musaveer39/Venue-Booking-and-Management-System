"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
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

type SlotType = "AFTERNOON" | "EVENING" | "FULL_DAY";
type PricingModel = "RENT" | "PER_PERSON";
type FoodType = "VEG" | "NON_VEG";

interface Space {
  id: string;
  name: string;
  capacity: number | null;
  pricing_model: PricingModel | null;
  price_half_day: number | null;
  price_full_day: number | null;
  price_per_person_veg: number | null;
  price_per_person_nonveg: number | null;
  booking_amount?: number | null;
  description?: string;
  area_sqft?: number;
  is_available?: boolean;
}

interface MediaItem {
  id: string;
  url: string;
  file_name?: string;
  media_type: 'IMAGE' | 'PDF';
  category: 'VENUE_GENERAL' | 'SPACE' | 'MENU' | 'RULES';
  is_cover: boolean;
  space_id?: string;
}

interface SpaceAvailability {
  space_id: string;
  afternoon: boolean;
  evening: boolean;
  full_day: boolean;
}

type HallDetails = {
  id: string;
  name: string;
  address: string;
  city_id: string;
  image_url?: string;
};

type HallImage = {
  id: string;
  url: string;
  is_cover: boolean;
};

// Premium theme classes
const goldBorder = "bg-gradient-to-r from-amber-100/50 via-[#D4AF37] to-amber-100/50";
const goldGlow = "bg-gradient-to-r from-amber-200/30 via-[#D4AF37]/50 to-amber-200/30";
const goldButton = "bg-[#D4AF37] hover:bg-[#B8860B] text-black transition-all hover:shadow-lg hover:shadow-[#D4AF37]/20";
const goldSelected = "bg-[#D4AF37] text-white border-[#D4AF37]";
const glassCard = "bg-white/80 backdrop-blur-sm border border-white/50 shadow-sm hover:shadow-md transition-shadow rounded-xl";

function BookingClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const hallId = searchParams.get("hallId");

  const [hall, setHall] = useState<HallDetails | null>(null);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [selectedSpaceIds, setSelectedSpaceIds] = useState<Set<string>>(new Set());

  // Store availability for each space by date
  const [availabilityByDate, setAvailabilityByDate] = useState<Map<string, Map<string, SpaceAvailability>>>(new Map());
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  
  // Selected date
  const [selectedDate, setSelectedDate] = useState("");
  
  // Single slot for ALL selected spaces
  const [selectedSlot, setSelectedSlot] = useState<SlotType | "">("");
  
  // Per-space details for PER_PERSON model
  const [spaceDetails, setSpaceDetails] = useState<Map<string, { foodType: FoodType | ""; guestCount: string }>>(new Map());

  // UI states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  
  // Media states
  const [imagesOpen, setImagesOpen] = useState(false);
  const [uploadedImages, setUploadedImages] = useState<HallImage[]>([]);
  const [imagesLoading, setImagesLoading] = useState(false);
  
  // Rules & Menu states
  const [rulesOpen, setRulesOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [rulesMedia, setRulesMedia] = useState<MediaItem[]>([]);
  const [menuMedia, setMenuMedia] = useState<MediaItem[]>([]);
  const [spaceImages, setSpaceImages] = useState<Map<string, MediaItem[]>>(new Map());
  const [selectedSpaceForImages, setSelectedSpaceForImages] = useState<string | null>(null);

  // User modal states
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userName, setUserName] = useState("");
  const [userPhone, setUserPhone] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpValue, setOtpValue] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);
  const [userSubmitting, setUserSubmitting] = useState(false);
  const [userError, setUserError] = useState("");

  // Lock states
  const [lockCreated, setLockCreated] = useState(false);
  const [lockError, setLockError] = useState("");
  const [lockExpiry, setLockExpiry] = useState<Date | null>(null);

  // Default fallback cover
  const DEFAULT_COVER = "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80";

  if (!hallId) {
    return (
      <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen w-full bg-white flex items-center justify-center`}>
        <div className="text-red-600 font-semibold">Invalid booking link</div>
      </div>
    );
  }

  // Fetch hall details
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/halls/${hallId}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then(setHall)
      .catch(() => setHall(null));
  }, [hallId]);

  // Fetch spaces for the hall
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/spaces/hall/${hallId}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((data) => {
        console.log("Spaces loaded:", data);
        setSpaces(data);
      })
      .catch(() => setSpaces([]));
  }, [hallId]);

  // Fetch hall media (rules, menu, space images)
  const fetchHallMedia = async () => {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/media/hall/${hallId}`,
        { cache: "no-store" }
      );
      
      if (!res.ok) {
        console.error("Failed to fetch media:", res.status);
        return;
      }
      
      const data = await res.json();
      console.log("Media data:", data);
      
      if (data) {
        // Set rules
        if (data.rules) {
          setRulesMedia(data.rules);
        }
        
        // Set menu
        if (data.menus) {
          setMenuMedia(data.menus);
        }
        
        // Set space images
        if (data.spaces) {
          const spaceImagesMap = new Map();
          Object.values(data.spaces).forEach((spaceMedia: any) => {
            spaceImagesMap.set(spaceMedia.space_id, spaceMedia.images);
          });
          setSpaceImages(spaceImagesMap);
        }
      }
    } catch (error) {
      console.error("Error fetching hall media:", error);
    }
  };

  useEffect(() => {
    fetchHallMedia();
  }, [hallId]);

  // Fetch uploaded hall images
  const loadHallImages = async () => {
    try {
      setImagesLoading(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/halls/${hallId}/images`,
        { cache: "no-store" }
      );

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setUploadedImages([]);
        return;
      }

      const list = Array.isArray(data?.images) ? data.images : [];
      setUploadedImages(list);
    } catch {
      setUploadedImages([]);
    } finally {
      setImagesLoading(false);
    }
  };

  // Fetch availability for a specific date range
  const fetchAvailabilityForDateRange = async (startDate: string, endDate: string) => {
    if (selectedSpaceIds.size === 0) return;

    setLoadingAvailability(true);
    
    try {
      const promises = Array.from(selectedSpaceIds).map(async (spaceId) => {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/availability/space/${spaceId}?start_date=${startDate}&end_date=${endDate}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        return { spaceId, data };
      });

      const results = await Promise.all(promises);
      
      const newAvailabilityByDate = new Map(availabilityByDate);
      
      results.forEach(({ spaceId, data }) => {
        if (data.availability) {
          Object.entries(data.availability).forEach(([dateStr, availability]: [string, any]) => {
            if (!newAvailabilityByDate.has(dateStr)) {
              newAvailabilityByDate.set(dateStr, new Map());
            }
            newAvailabilityByDate.get(dateStr)!.set(spaceId, {
              space_id: spaceId,
              afternoon: availability.afternoon,
              evening: availability.evening,
              full_day: availability.full_day
            });
          });
        }
      });
      
      setAvailabilityByDate(newAvailabilityByDate);
    } catch (error) {
      console.error("Failed to fetch availability:", error);
    } finally {
      setLoadingAvailability(false);
    }
  };

  // Fetch availability when spaces are selected
  useEffect(() => {
    if (selectedSpaceIds.size > 0) {
      const today = new Date().toISOString().split('T')[0];
      const nextYear = new Date();
      nextYear.setFullYear(nextYear.getFullYear() + 1);
      const endDate = nextYear.toISOString().split('T')[0];
      
      fetchAvailabilityForDateRange(today, endDate);
    }
  }, [selectedSpaceIds]);

  // Toggle space selection
  const toggleSpace = (spaceId: string) => {
    setSelectedSpaceIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(spaceId)) {
        newSet.delete(spaceId);
        // Clean up related state
        setSpaceDetails(prevDetails => {
          const newDetails = new Map(prevDetails);
          newDetails.delete(spaceId);
          return newDetails;
        });
      } else {
        newSet.add(spaceId);
        // Initialize space details with empty guest count
        const space = spaces.find(s => s.id === spaceId);
        if (space?.pricing_model === "PER_PERSON") {
          setSpaceDetails(prev => {
            const newDetails = new Map(prev);
            newDetails.set(spaceId, { foodType: "", guestCount: "" });
            return newDetails;
          });
        }
      }
      // Reset slot selection when spaces change
      setSelectedSlot("");
      return newSet;
    });
  };

  // Update food type for a specific space
  const updateSpaceFoodType = (spaceId: string, foodType: FoodType) => {
    setSpaceDetails(prev => {
      const newDetails = new Map(prev);
      const current = newDetails.get(spaceId) || { foodType: "", guestCount: "" };
      newDetails.set(spaceId, { ...current, foodType });
      return newDetails;
    });
  };

  // Update guest count for a specific space
  const updateSpaceGuestCount = (spaceId: string, guestCount: string) => {
    setSpaceDetails(prev => {
      const newDetails = new Map(prev);
      const current = newDetails.get(spaceId) || { foodType: "", guestCount: "" };
      newDetails.set(spaceId, { ...current, guestCount });
      return newDetails;
    });
  };

  // Get availability for a specific date and space
  const getAvailabilityForDate = (date: string, spaceId: string) => {
    const dateAvailability = availabilityByDate.get(date);
    if (!dateAvailability) return null;
    return dateAvailability.get(spaceId);
  };

  // Get date status for calendar
  const getDateStatus = (date: string) => {
    if (selectedSpaceIds.size === 0) return "AVAILABLE";
    
    const isPast = new Date(date) < new Date(new Date().setHours(0,0,0,0));
    if (isPast) return "PAST";
    
    if (selectedSpaceIds.size === 1) {
      // SINGLE SPACE LOGIC
      const spaceId = Array.from(selectedSpaceIds)[0];
      const availability = getAvailabilityForDate(date, spaceId);
      
      if (!availability) return "AVAILABLE"; // No data yet, assume available
      
      // Check if all slots are available
      const allSlotsAvailable = availability.afternoon && availability.evening && availability.full_day;
      if (allSlotsAvailable) return "FULLY_AVAILABLE";
      
      // Check if any slot is available
      const anySlotAvailable = availability.afternoon || availability.evening || availability.full_day;
      if (anySlotAvailable) return "PARTIALLY_AVAILABLE";
      
      return "FULLY_BOOKED";
      
    } else {
      // MULTIPLE SPACES LOGIC
      
      // Check if all spaces have ALL slots available
      let allSpacesFullyAvailable = true;
      for (const spaceId of selectedSpaceIds) {
        const availability = getAvailabilityForDate(date, spaceId);
        if (!availability || !(availability.afternoon && availability.evening && availability.full_day)) {
          allSpacesFullyAvailable = false;
          break;
        }
      }
      
      if (allSpacesFullyAvailable) return "FULLY_AVAILABLE";
      
      // Check if there's at least one common slot available for all spaces
      let hasCommonSlot = false;
      let afternoon = true, evening = true, fullDay = true;
      
      for (const spaceId of selectedSpaceIds) {
        const availability = getAvailabilityForDate(date, spaceId);
        if (!availability) continue;
        
        afternoon = afternoon && availability.afternoon;
        evening = evening && availability.evening;
        fullDay = fullDay && availability.afternoon && availability.evening;
      }
      
      hasCommonSlot = afternoon || evening || fullDay;
      
      if (hasCommonSlot) return "PARTIALLY_AVAILABLE";
      
      return "FULLY_BOOKED";
    }
  };

  const generateDateRange = (months = 12) => {
    const dates: string[] = [];
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setMonth(end.getMonth() + months);

    const current = new Date(start);
    while (current <= end) {
      dates.push(current.toISOString().split("T")[0]);
      current.setDate(current.getDate() + 1);
    }
    return dates;
  };

  const datesByMonth = useMemo(() => {
    const map: Record<string, string[]> = {};
    generateDateRange(12).forEach((d) => {
      const month = d.slice(0, 7);
      if (!map[month]) map[month] = [];
      map[month].push(d);
    });
    return map;
  }, []);

  // Get available common slots for selected date - FIXED
  const getCommonAvailableSlots = useMemo(() => {
    if (!selectedDate || selectedSpaceIds.size === 0) {
      return { afternoon: false, evening: false, fullDay: false };
    }
    
    let afternoon = true;
    let evening = true;
    let fullDay = true;
    
    for (const spaceId of selectedSpaceIds) {
      const availability = getAvailabilityForDate(selectedDate, spaceId);
      if (!availability) continue;
      
      afternoon = afternoon && availability.afternoon;
      evening = evening && availability.evening;
      // FULL_DAY requires BOTH afternoon AND evening to be available
      fullDay = fullDay && availability.afternoon && availability.evening;
    }
    
    console.log("Common slots:", { afternoon, evening, fullDay });
    return { afternoon, evening, fullDay };
  }, [selectedDate, selectedSpaceIds, availabilityByDate]);

  // Calculate total price for all selected spaces
  const totalPreviewPrice = useMemo(() => {
    if (selectedSpaceIds.size === 0 || !selectedDate || !selectedSlot) return null;
    
    let total = 0;
    
    for (const spaceId of selectedSpaceIds) {
      const space = spaces.find(s => s.id === spaceId);
      
      if (!space) continue;
      
      const pricingModel = space.pricing_model || "RENT";
      const slotMultiplier = selectedSlot === "FULL_DAY" ? 2 : 1;
      
      if (pricingModel === "RENT") {
        const price = selectedSlot === "FULL_DAY"
          ? space.price_full_day
          : space.price_half_day;
        if (price) total += price;
      } else {
        const details = spaceDetails.get(spaceId);
        if (!details?.foodType || !details?.guestCount) return null;
        
        const guestCount = Number(details.guestCount);
        if (!Number.isFinite(guestCount) || guestCount < 1) return null;
        
        const perPersonPrice = details.foodType === "VEG"
          ? space.price_per_person_veg
          : space.price_per_person_nonveg;
        
        if (perPersonPrice) {
          total += perPersonPrice * guestCount * slotMultiplier;
        }
      }
    }
    
    return total;
  }, [selectedSpaceIds, spaces, selectedSlot, spaceDetails, selectedDate]);

  // Calculate minimum booking amount (either space-specific or 20% of total) - FIXED
  const minBookingAmount = useMemo(() => {
    if (selectedSpaceIds.size === 0 || !totalPreviewPrice) return 0;
    
    console.log("Calculating min booking amount...");
    console.log("Selected spaces:", Array.from(selectedSpaceIds));
    
    // Check if any space has a custom booking amount
    let totalCustomAmount = 0;
    let hasCustomAmount = false;
    
    for (const spaceId of selectedSpaceIds) {
      const space = spaces.find(s => s.id === spaceId);
      console.log(`Space ${spaceId}:`, space);
      
      if (space?.booking_amount && space.booking_amount > 0) {
        hasCustomAmount = true;
        totalCustomAmount += space.booking_amount;
        console.log(`Space has custom amount: ${space.booking_amount}`);
      }
    }
    
    if (hasCustomAmount) {
      console.log(`Using custom total: ${totalCustomAmount}`);
      return totalCustomAmount;
    }
    
    // Default to 20% of total
    const twentyPercent = Math.ceil(totalPreviewPrice * 0.2);
    console.log(`Using 20% rule: ${twentyPercent}`);
    return twentyPercent;
  }, [selectedSpaceIds, spaces, totalPreviewPrice]);

  // Validate all selections
  const validateSelections = () => {
    if (selectedSpaceIds.size === 0) {
      setError("Please select at least one space");
      return false;
    }
    
    if (!selectedDate) {
      setError("Please select a date");
      return false;
    }
    
    if (!selectedSlot) {
      setError("Please select a slot");
      return false;
    }
    
    // Check if selected slot is available for all spaces
    const commonSlots = getCommonAvailableSlots;
    if (selectedSlot === "AFTERNOON" && !commonSlots.afternoon) {
      setError("Afternoon slot is not available for all selected spaces");
      return false;
    }
    if (selectedSlot === "EVENING" && !commonSlots.evening) {
      setError("Evening slot is not available for all selected spaces");
      return false;
    }
    if (selectedSlot === "FULL_DAY" && !commonSlots.fullDay) {
      setError("Full day slot is not available for all selected spaces (requires both afternoon and evening)");
      return false;
    }
    
    for (const spaceId of selectedSpaceIds) {
      const space = spaces.find(s => s.id === spaceId);
      
      if (space?.pricing_model === "PER_PERSON") {
        const details = spaceDetails.get(spaceId);
        if (!details?.foodType) {
          setError(`Please choose food type for ${space?.name}`);
          return false;
        }
        
        if (!details?.guestCount || details.guestCount === "") {
          setError(`Please enter guest count for ${space?.name}`);
          return false;
        }
        
        const guestCount = Number(details.guestCount);
        if (!Number.isFinite(guestCount) || guestCount < 1) {
          setError(`Please enter valid guest count for ${space?.name}`);
          return false;
        }
        
        if (space.capacity && guestCount > space.capacity) {
          setError(`Guest count for ${space?.name} cannot exceed capacity (${space.capacity})`);
          return false;
        }
      }
    }
    
    return true;
  };

  // Check if booking is ready
  const isBookingReady = useMemo(() => {
    if (selectedSpaceIds.size === 0 || !selectedDate || !selectedSlot) return false;
    
    const commonSlots = getCommonAvailableSlots;
    if (selectedSlot === "AFTERNOON" && !commonSlots.afternoon) return false;
    if (selectedSlot === "EVENING" && !commonSlots.evening) return false;
    if (selectedSlot === "FULL_DAY" && !commonSlots.fullDay) return false;
    
    for (const spaceId of selectedSpaceIds) {
      const space = spaces.find(s => s.id === spaceId);
      
      if (space?.pricing_model === "PER_PERSON") {
        const details = spaceDetails.get(spaceId);
        if (!details?.foodType || !details?.guestCount) return false;
        
        const guestCount = Number(details.guestCount);
        if (!Number.isFinite(guestCount) || guestCount < 1) return false;
        
        if (space.capacity && guestCount > space.capacity) return false;
      }
    }
    
    return true;
  }, [selectedSpaceIds, spaces, selectedSlot, spaceDetails, selectedDate, getCommonAvailableSlots]);

  // Send OTP
  const sendOtp = async () => {
    setUserError("");

    if (!userName.trim()) return setUserError("Please enter full name");
    if (!userPhone.trim() && !userEmail.trim())
      return setUserError("Please enter phone or email");

    try {
      setUserSubmitting(true);

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/send-otp`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: userPhone.trim() || null,
            email: userEmail.trim() || null,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok || !data.success) {
        setUserError(data.message || "Failed to send OTP");
        return;
      }

      setOtpSent(true);
    } catch {
      setUserError("Network error while sending OTP");
    } finally {
      setUserSubmitting(false);
    }
  };

  // Verify OTP
  const verifyOtp = async () => {
    setUserError("");

    if (!otpValue.trim()) return setUserError("Enter OTP");

    try {
      setUserSubmitting(true);

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/verify-otp`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: userPhone.trim() || null,
            email: userEmail.trim() || null,
            otp: otpValue.trim(),
          }),
        }
      );

      const data = await res.json();

      if (!res.ok || !data.success) {
        setUserError(data.message || "OTP verification failed");
        return;
      }

      setOtpVerified(true);
    } catch {
      setUserError("Network error while verifying OTP");
    } finally {
      setUserSubmitting(false);
    }
  };

  // Create / find user
  const findOrCreateUser = async () => {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_BASE_URL}/users/find-or-create`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: userName.trim(),
          phone: userPhone.trim() || null,
          email: userEmail.trim() || null,
        }),
      }
    );

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data?.detail || "Unable to create user");
    }

    return data.id as string;
  };

  // Create temporary lock for selected spaces
  const createTempLock = async (userId: string) => {
    try {
      // Reset lock error
      setLockError("");
      
      // Prepare spaces data
      const spacesData = [];
      for (const spaceId of selectedSpaceIds) {
        const space = spaces.find(s => s.id === spaceId);
        if (!space || !selectedSlot) continue;
        
        spacesData.push({
          space_id: spaceId,
        });
      }

      const payload = {
        user_id: userId,
        date: selectedDate,
        slot_type: selectedSlot,
        spaces: spacesData,
        expiry_minutes: 15
      };

      console.log("Creating temp lock with payload:", payload);

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/bookings/temp-lock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 409) {
          // Conflict - slots are locked by someone else
          const errorDetail = data.detail;
          if (errorDetail?.unavailable_spaces) {
            throw new Error(
              `The following spaces are temporarily locked: ${errorDetail.unavailable_spaces.join(', ')}. Please try again in 15 minutes or select different spaces.`
            );
          } else if (errorDetail?.message) {
            throw new Error(errorDetail.message);
          }
        }
        throw new Error(data?.detail || data?.message || "Failed to lock slots");
      }

      console.log("Lock created successfully:", data);
      setLockCreated(true);
      setLockExpiry(new Date(data.expires_at));
      return data.lock_id;
    } catch (err: any) {
      console.error("Lock creation error:", err);
      setLockError(err.message);
      throw err;
    }
  };

  // Check lock status periodically
  useEffect(() => {
    if (!lockCreated || !lockExpiry) return;

    const interval = setInterval(() => {
      const now = new Date();
      if (now > lockExpiry) {
        setLockCreated(false);
        setLockExpiry(null);
        setError("Your slot lock has expired. Please try booking again.");
        setUserModalOpen(false);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [lockCreated, lockExpiry]);

  // Proceed to payment page with slot locking and validation
  const handleProceedToPayment = async () => {
    setError("");
    setUserError("");
    setLockError("");

    if (!otpVerified) {
      setUserError("Please verify OTP before proceeding");
      return;
    }

    // Validate all PER_PERSON spaces have valid guest counts
    for (const spaceId of selectedSpaceIds) {
      const space = spaces.find(s => s.id === spaceId);
      if (space?.pricing_model === "PER_PERSON") {
        const details = spaceDetails.get(spaceId);
        
        // Check if food type is selected
        if (!details?.foodType) {
          setError(`Please select food type for ${space.name}`);
          return;
        }
        
        // Check if guest count is empty
        if (!details?.guestCount || details.guestCount === "") {
          setError(`Please enter guest count for ${space.name}`);
          return;
        }
        
        const guestCount = Number(details.guestCount);
        
        // Check if guest count is a valid number
        if (isNaN(guestCount) || guestCount < 1) {
          setError(`Please enter a valid guest count for ${space.name}`);
          return;
        }
        
        // Check if guest count exceeds capacity
        if (space.capacity && guestCount > space.capacity) {
          setError(`Guest count for ${space.name} cannot exceed capacity (${space.capacity})`);
          return;
        }
      }
    }

    try {
      setLoading(true);

      // First find or create user
      const userId = await findOrCreateUser();
      
      // Create temporary lock for selected spaces
      await createTempLock(userId);
      
      // Prepare spaces data for payment page with validation
      const spacesData = [];
      for (const spaceId of selectedSpaceIds) {
        const space = spaces.find(s => s.id === spaceId);
        if (!space || !selectedSlot) continue;
        
        if (space.pricing_model === "PER_PERSON") {
          const details = spaceDetails.get(spaceId);
          spacesData.push({
            space_id: spaceId,
            name: space.name,
            guest_count: Number(details?.guestCount),
            food_type: details?.foodType
          });
        } else {
          spacesData.push({
            space_id: spaceId,
            name: space.name
          });
        }
      }

      // Encode data for URL
      const params = new URLSearchParams({
        userId: userId,
        date: selectedDate,
        slotType: selectedSlot,
        spaces: encodeURIComponent(JSON.stringify(spacesData)),
        totalAmount: totalPreviewPrice?.toString() || "0",
        minBookingAmount: minBookingAmount.toString()
      });

      // Redirect to payment page
      router.push(`/payment?${params.toString()}`);
      
    } catch (e: any) {
      setError(e?.message || "Failed to lock slots. Please try again.");
      setUserModalOpen(false);
    } finally {
      setLoading(false);
    }
  };

  // Cover image
  const baseImage = hall?.image_url || DEFAULT_COVER;

  // Images in popup
  const hallImages = useMemo(() => {
    const urls = uploadedImages.map((x) => x.url).filter(Boolean);
    const unique = Array.from(new Set([baseImage, ...urls]));
    if (unique.length === 0) return [DEFAULT_COVER];
    return unique;
  }, [uploadedImages, baseImage]);

  return (
    <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen bg-gradient-to-br from-zinc-50 via-white to-amber-50/30`}>
      {/* Decorative Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-[#D4AF37]/5 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-amber-200/20 rounded-full blur-3xl"></div>
      </div>

      <div className="relative w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="max-w-6xl mx-auto space-y-8">

          {/* HERO SECTION - Glassmorphic with Gold Border */}
          <div className={`relative rounded-[24px] p-[2px] ${goldBorder}`}>
            <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
            <div className={`relative rounded-[22px] overflow-hidden bg-black/40 backdrop-blur-sm border border-white/20`}>
              <div className="relative h-[320px] sm:h-[380px]">
                <img
                  src={baseImage}
                  alt={hall?.name || "Hall"}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                    <div>
                      <h1 className="font-serif text-3xl sm:text-4xl text-white mb-2">
                        {hall?.name || "Loading..."}
                      </h1>
                      <p className="text-white/80 text-sm">{hall?.address || "—"}</p>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => router.back()}
                        className="px-4 py-2 rounded-xl bg-white/10 backdrop-blur-sm border border-white/20 text-white hover:bg-white/20 transition-all"
                      >
                        ← Back
                      </button>

                      <button
                        onClick={async () => {
                          setImagesOpen(true);
                          await loadHallImages();
                        }}
                        className="px-4 py-2 rounded-xl bg-white/10 backdrop-blur-sm border border-white/20 text-white hover:bg-white/20 transition-all"
                      >
                        View Images 🖼️
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* SPACE SELECTION TABS - Glassmorphic with Gold Border */}
          {/* SPACE SELECTION TABS - Glassmorphic with Gold Border */}
{spaces.length > 0 && (
  <div className={`relative rounded-[24px] p-[2px] ${goldBorder}`}>
    <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
    <div className={`relative rounded-[22px] ${glassCard} p-5`}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-serif text-lg text-zinc-900">
          Select Areas to Book Together
        </h2>
        <span className="text-sm text-zinc-500 bg-white/50 backdrop-blur-sm px-3 py-1 rounded-full">
          {selectedSpaceIds.size} selected
        </span>
      </div>
      
      <div className="flex flex-wrap gap-3">
        {spaces.map((space) => {
          const isSelected = selectedSpaceIds.has(space.id);
          const spaceImageCount = spaceImages.get(space.id)?.length || 0;
          
          return (
            <div key={space.id} className="flex items-center gap-2">
              <button
                onClick={() => toggleSpace(space.id)}
                className={`
                  px-5 py-2.5 rounded-full font-medium transition-all border text-sm
                  ${isSelected 
                    ? goldSelected
                    : "bg-white/50 backdrop-blur-sm border-zinc-200 hover:bg-white/80 text-zinc-700"
                  }
                `}
              >
                <span className="mr-2">{space.name}</span>
                {space.capacity && (
                  <span className="text-xs opacity-75">
                    (Up to {space.capacity})
                  </span>
                )}
              </button>
              
              {/* Space Images Button - Fixed with null check */}
              {spaceImageCount > 0 && (
                <button
                  onClick={() => setSelectedSpaceForImages(space.id)}
                  className="p-2 rounded-full bg-white/50 backdrop-blur-sm border border-zinc-200 hover:bg-white/80 transition-all"
                  title={`View ${space.name} photos (${spaceImageCount})`}
                >
                  📸
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  </div>
)}

          {/* TERMS & CONDITIONS SECTION */}
          {(rulesMedia.length > 0 || menuMedia.length > 0) && (
            <div className={`relative rounded-[24px] p-[2px] ${goldBorder}`}>
              <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
              <div className={`relative rounded-[22px] ${glassCard} p-5`}>
                <h2 className="font-serif text-lg text-zinc-900 mb-4">
                  Venue Information
                </h2>
                
                <div className="flex flex-wrap gap-3">
                  {rulesMedia.length > 0 && (
                    <button
                      onClick={() => setRulesOpen(true)}
                      className="px-5 py-2.5 rounded-full bg-white/50 backdrop-blur-sm border border-zinc-200 hover:bg-white/80 transition-all text-sm flex items-center gap-2"
                    >
                      <span>📋</span> View Rules & Regulations
                    </button>
                  )}
                  
                  {menuMedia.length > 0 && (
                    <button
                      onClick={() => setMenuOpen(true)}
                      className="px-5 py-2.5 rounded-full bg-white/50 backdrop-blur-sm border border-zinc-200 hover:bg-white/80 transition-all text-sm flex items-center gap-2"
                    >
                      <span>🍽️</span> View Menu
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* MAIN GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* LEFT COLUMN */}
            <div className="lg:col-span-2 space-y-6">
              {/* CALENDAR - Glassmorphic with Gold Border */}
              {selectedSpaceIds.size > 0 && (
                <div className={`relative rounded-[24px] p-[2px] ${goldBorder}`}>
                  <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
                  <div className={`relative rounded-[22px] ${glassCard} p-5`}>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-zinc-500">Selected Date</p>
                        <p className="font-serif text-lg text-zinc-900">
                          {selectedDate ? new Date(selectedDate).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric'
                          }) : "None"}
                        </p>
                      </div>

                      <button
                        onClick={() => setCalendarOpen((p) => !p)}
                        className={`px-5 py-2.5 rounded-xl font-medium text-sm transition-all text-black ${goldButton}`}
                      >
                        {calendarOpen ? "Close Calendar" : "Pick Date 📅"}
                      </button>
                    </div>

                    {calendarOpen && (
                      <div className="mt-5 max-h-[520px] overflow-y-auto border border-zinc-200 rounded-xl p-4 bg-white/50 backdrop-blur-sm">
                        {loadingAvailability && (
                          <div className="text-center text-zinc-500 py-4">
                            Loading availability...
                          </div>
                        )}
                        {Object.entries(datesByMonth).map(([month, days]) => (
                          <div key={month} className="mb-6">
                            <h3 className="font-medium mb-3 text-zinc-700">
                              {new Date(month + "-01").toLocaleString("default", {
                                month: "long",
                                year: "numeric",
                              })}
                            </h3>

                            <div className="grid grid-cols-7 gap-2">
                              {days.map((d) => {
                                const status = getDateStatus(d);
                                const isPast = new Date(d) < new Date(new Date().setHours(0,0,0,0));

                                const color = isPast 
                                  ? "bg-zinc-100 text-zinc-400"
                                  : status === "FULLY_AVAILABLE"
                                  ? "bg-emerald-100 hover:bg-emerald-200"
                                  : status === "PARTIALLY_AVAILABLE"
                                  ? "bg-amber-100 hover:bg-amber-200"
                                  : "bg-rose-100";

                                const tooltip = selectedSpaceIds.size === 1
                                  ? status === "FULLY_AVAILABLE"
                                    ? "All slots available"
                                    : status === "PARTIALLY_AVAILABLE"
                                    ? "Some slots available"
                                    : "Fully booked"
                                  : status === "FULLY_AVAILABLE"
                                    ? "All spaces have all slots"
                                    : status === "PARTIALLY_AVAILABLE"
                                    ? "Common slot available"
                                    : "No common slot";

                                return (
                                  <button
                                    key={d}
                                    disabled={isPast || status === "FULLY_BOOKED"}
                                    onClick={() => {
                                      setSelectedDate(d);
                                      setSelectedSlot("");
                                      setCalendarOpen(false);
                                    }}
                                    className={`p-2 text-sm rounded-xl transition font-medium ${color} ${
                                      selectedDate === d
                                        ? "ring-2 ring-black"
                                        : "ring-1 ring-zinc-200"
                                    } ${
                                      isPast || status === "FULLY_BOOKED"
                                        ? "cursor-not-allowed opacity-60"
                                        : ""
                                    }`}
                                    title={tooltip}
                                  >
                                    {d.split("-")[2]}
                                  </button>
                                );
                              })}
                            </div>

                            <div className="flex flex-wrap gap-4 text-xs text-zinc-500 mt-3">
                              {selectedSpaceIds.size === 1 ? (
                                <>
                                  <span>🟢 All slots</span>
                                  <span>🟡 Some slots</span>
                                  <span>🔴 Full</span>
                                </>
                              ) : (
                                <>
                                  <span>🟢 All spaces</span>
                                  <span>🟡 Common slot</span>
                                  <span>🔴 No common</span>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SLOT SELECTION - Glassmorphic with Gold Border */}
              {selectedDate && selectedSpaceIds.size > 0 && (
                <div className={`relative rounded-[24px] p-[2px] ${goldBorder}`}>
                  <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
                  <div className={`relative rounded-[22px] ${glassCard} p-5`}>
                    <h2 className="font-serif text-lg text-zinc-900 mb-4">
                      {selectedSpaceIds.size === 1 
                        ? "Select Time" 
                        : "Select Common Time for All Areas"}
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <button
                        disabled={!getCommonAvailableSlots.afternoon}
                        onClick={() => setSelectedSlot("AFTERNOON")}
                        className={`px-4 py-3 rounded-xl font-medium transition-all border text-sm
                        ${
                          selectedSlot === "AFTERNOON"
                            ? "bg-black text-white border-black"
                            : !getCommonAvailableSlots.afternoon
                            ? "bg-zinc-200 text-zinc-500 border-zinc-200 cursor-not-allowed"
                            : "bg-white/50 backdrop-blur-sm border-zinc-200 hover:bg-white/80"
                        }`}
                      >
                        Afternoon (12PM - 5PM)
                        {!getCommonAvailableSlots.afternoon && (
                          <span className="ml-1 text-xs block">(Not Available)</span>
                        )}
                      </button>

                      <button
                        disabled={!getCommonAvailableSlots.evening}
                        onClick={() => setSelectedSlot("EVENING")}
                        className={`px-4 py-3 rounded-xl font-medium transition-all border text-sm
                        ${
                          selectedSlot === "EVENING"
                            ? "bg-black text-white border-black"
                            : !getCommonAvailableSlots.evening
                            ? "bg-zinc-200 text-zinc-500 border-zinc-200 cursor-not-allowed"
                            : "bg-white/50 backdrop-blur-sm border-zinc-200 hover:bg-white/80"
                        }`}
                      >
                        Evening (6PM - 11PM)
                        {!getCommonAvailableSlots.evening && (
                          <span className="ml-1 text-xs block">(Not Available)</span>
                        )}
                      </button>

                      <button
                        disabled={!getCommonAvailableSlots.fullDay}
                        onClick={() => setSelectedSlot("FULL_DAY")}
                        className={`px-4 py-3 rounded-xl font-medium transition-all border text-sm
                        ${
                          selectedSlot === "FULL_DAY"
                            ? "bg-black text-white border-black"
                            : !getCommonAvailableSlots.fullDay
                            ? "bg-zinc-200 text-zinc-500 border-zinc-200 cursor-not-allowed"
                            : "bg-white/50 backdrop-blur-sm border-zinc-200 hover:bg-white/80"
                        }`}
                      >
                        Full Day (12PM - 11PM)
                        {!getCommonAvailableSlots.fullDay && (
                          <span className="ml-1 text-xs block">(Requires both slots)</span>
                        )}
                      </button>
                    </div>
                    
                    {selectedSlot === "FULL_DAY" && !getCommonAvailableSlots.fullDay && (
                      <p className="text-amber-600 text-sm mt-2">
                        ⚠️ Full day requires both afternoon and evening slots to be available for all spaces
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* PER SPACE CONFIGURATION */}
              {selectedDate && selectedSlot && selectedSpaceIds.size > 0 && (
                <div className="space-y-4">
                  <h2 className="font-serif text-lg text-zinc-900">Details</h2>
                  {Array.from(selectedSpaceIds).map((spaceId) => {
                    const space = spaces.find(s => s.id === spaceId);
                    if (!space) return null;
                    
                    const details = spaceDetails.get(spaceId);
                    const isPerPerson = space.pricing_model === "PER_PERSON";
                    
                    return (
                      <div
                        key={spaceId}
                        className={`relative rounded-[24px] p-[2px] ${goldBorder}`}
                      >
                        <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
                        <div className={`relative rounded-[22px] ${glassCard} p-5`}>
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="font-serif text-lg text-zinc-900">
                              {space.name}
                              {space.capacity && (
                                <span className="ml-2 text-sm font-normal text-zinc-500">
                                  (Capacity: {space.capacity})
                                </span>
                              )}
                            </h3>
                            
                            {/* Space Images Button */}
                            {spaceImages.has(spaceId) && (spaceImages.get(spaceId)?.length || 0) > 0 && (
  <button
    onClick={() => setSelectedSpaceForImages(spaceId)}
    className="px-3 py-1.5 rounded-lg bg-white/50 backdrop-blur-sm border border-zinc-200 hover:bg-white/80 transition-all text-sm flex items-center gap-1"
  >
    📸 View Photos ({spaceImages.get(spaceId)?.length || 0})
  </button>
)}
                          </div>

                          {/* PER PERSON EXTRAS */}
                          {isPerPerson && (
                            <div className="space-y-3">
                              <div>
                                <label className="text-sm text-zinc-600 font-medium block mb-2">
                                  Food Type
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    onClick={() => updateSpaceFoodType(spaceId, "VEG")}
                                    className={`px-4 py-2 rounded-xl font-medium transition-all border text-sm
                                    ${
                                      details?.foodType === "VEG"
                                        ? "bg-black text-white border-black"
                                        : "bg-white/50 backdrop-blur-sm border-zinc-200 hover:bg-white/80"
                                    }`}
                                  >
                                    Veg 🌿
                                  </button>

                                  <button
                                    onClick={() => updateSpaceFoodType(spaceId, "NON_VEG")}
                                    className={`px-4 py-2 rounded-xl font-medium transition-all border text-sm
                                    ${
                                      details?.foodType === "NON_VEG"
                                        ? "bg-black text-white border-black"
                                        : "bg-white/50 backdrop-blur-sm border-zinc-200 hover:bg-white/80"
                                    }`}
                                  >
                                    Non-Veg 🍗
                                  </button>
                                </div>
                              </div>

                              <div>
                                <label className="text-sm text-zinc-600 font-medium block mb-2">
                                  Number of Guests
                                </label>
                                <div className="relative">
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    value={details?.guestCount || ""}
                                    onChange={(e) => {
                                      const value = e.target.value;
                                      if (value === "") {
                                        updateSpaceGuestCount(spaceId, "");
                                      } else {
                                        const num = parseInt(value);
                                        if (!isNaN(num) && num >= 1) {
                                          updateSpaceGuestCount(spaceId, value);
                                        }
                                      }
                                    }}
                                    onBlur={(e) => {
                                      const value = e.target.value;
                                      if (value === "") {
                                        updateSpaceGuestCount(spaceId, "1");
                                      } else {
                                        const num = parseInt(value);
                                        if (num < 1) {
                                          updateSpaceGuestCount(spaceId, "1");
                                        } else if (space.capacity && num > space.capacity) {
                                          updateSpaceGuestCount(spaceId, space.capacity.toString());
                                          setError(`${space.name} cannot exceed ${space.capacity} guests`);
                                          setTimeout(() => setError(""), 3000);
                                        }
                                      }
                                    }}
                                    placeholder="Enter guest count"
                                    min="1"
                                    max={space.capacity || undefined}
                                    className="w-full px-4 py-2 rounded-xl border border-zinc-200 bg-white/50 backdrop-blur-sm outline-none focus:ring-2 focus:ring-[#D4AF37]/50 focus:border-transparent text-sm"
                                  />
                                  
                                  {details?.guestCount && space.capacity && parseInt(details.guestCount) > space.capacity && (
                                    <p className="text-amber-600 text-xs mt-1">
                                      ⚠️ Exceeds capacity ({space.capacity} max)
                                    </p>
                                  )}
                                </div>
                                
                                {space.capacity && (
                                  <p className="text-xs text-zinc-400 mt-2">
                                    Max allowed: {space.capacity} guests
                                  </p>
                                )}
                              </div>
                            </div>
                          )}

                          {/* SPACE PRICE PREVIEW */}
                          <div className="mt-3 pt-3 border-t border-zinc-200">
                            <p className="text-sm text-zinc-600">
                              Price for this area:{' '}
                              <span className="font-semibold text-[#D4AF37]">
                                ₹{(() => {
                                  if (isPerPerson) {
                                    const guestCount = Number(details?.guestCount) || 0;
                                    const perPersonPrice = details?.foodType === "VEG"
                                      ? space.price_per_person_veg
                                      : space.price_per_person_nonveg;
                                    const multiplier = selectedSlot === "FULL_DAY" ? 2 : 1;
                                    return (perPersonPrice && guestCount) 
                                      ? (perPersonPrice * guestCount * multiplier).toLocaleString()
                                      : '0';
                                  } else {
                                    return (selectedSlot === "FULL_DAY"
                                      ? space.price_full_day
                                      : space.price_half_day)?.toLocaleString() || '0';
                                  }
                                })()}
                              </span>
                            </p>
                            
                            {/* Booking Amount */}
                            {space.booking_amount && space.booking_amount > 0 && (
                              <p className="text-xs text-emerald-600 mt-1">
                                Minimum booking amount: ₹{space.booking_amount.toLocaleString()}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {error && <p className="text-red-600 font-medium">{error}</p>}
            </div>

            {/* RIGHT COLUMN - PRICE SUMMARY */}
            <div className="space-y-6">
              <div className={`relative rounded-[24px] p-[2px] ${goldBorder}`}>
                <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
                <div className={`relative rounded-[22px] ${glassCard} p-5`}>
                  <h2 className="font-serif text-lg text-zinc-900">
                    Total Price Summary
                  </h2>

                  <div className="mt-5 rounded-xl bg-zinc-50/50 backdrop-blur-sm border border-zinc-200 p-4">
                    <p className="text-sm text-zinc-500">
                      Total for {selectedSpaceIds.size} area{selectedSpaceIds.size !== 1 ? 's' : ''}
                    </p>
                    <p className="text-3xl font-serif font-bold text-[#D4AF37] mt-1">
                      {totalPreviewPrice !== null
                        ? `₹${totalPreviewPrice.toLocaleString()}`
                        : "—"}
                    </p>
                    
                    {/* BREAKDOWN BY SPACE */}
                    {selectedSpaceIds.size > 0 && selectedSlot && (
                      <div className="mt-3 pt-3 border-t border-zinc-200 space-y-2">
                        {Array.from(selectedSpaceIds).map((spaceId) => {
                          const space = spaces.find(s => s.id === spaceId);
                          if (!space) return null;
                          
                          let price = 0;
                          if (space.pricing_model === "RENT") {
                            price = selectedSlot === "FULL_DAY"
                              ? space.price_full_day || 0
                              : space.price_half_day || 0;
                          } else {
                            const details = spaceDetails.get(spaceId);
                            if (details?.foodType && details?.guestCount) {
                              const perPersonPrice = details.foodType === "VEG"
                                ? space.price_per_person_veg
                                : space.price_per_person_nonveg;
                              const multiplier = selectedSlot === "FULL_DAY" ? 2 : 1;
                              price = (perPersonPrice || 0) * Number(details.guestCount) * multiplier;
                            }
                          }
                          
                          return (
                            <div key={spaceId} className="flex justify-between text-xs">
                              <span className="text-zinc-600">{space.name}:</span>
                              <span className="font-medium text-zinc-900">₹{price.toLocaleString()}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    
                    <div className="mt-4 pt-3 border-t border-zinc-200">
                      <p className="text-sm text-zinc-600">
                        Minimum booking amount:
                      </p>
                      <p className="text-xl font-serif font-bold text-emerald-600">
                        ₹{minBookingAmount.toLocaleString()}
                      </p>
                      <p className="text-xs text-zinc-500 mt-1">
                        {minBookingAmount === Math.ceil((totalPreviewPrice || 0) * 0.2) 
                          ? "20% of total amount (default)" 
                          : "Custom booking amount set by owner"}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      if (validateSelections()) {
                        setUserModalOpen(true);
                      }
                    }}
                    disabled={loading || !isBookingReady}
                    className={`w-full mt-5 px-6 py-3 rounded-xl font-medium transition-all text-black ${goldButton}`}
                  >
                    {loading ? "Processing..." : `Proceed to Book  →`}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* USER DETAILS MODAL - Glassmorphic */}
          {userModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
              <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={() => !loading && setUserModalOpen(false)}
              />

              <div className={`relative w-full max-w-lg rounded-[24px] p-[2px] ${goldBorder}`}>
                <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
                <div className={`relative rounded-[22px] ${glassCard} overflow-hidden`}>
                  <div className="p-5 border-b border-white/30 flex items-center justify-between">
                    <h3 className="font-serif text-lg text-zinc-900">
                      Confirm Your Details
                    </h3>
                    <button
                      onClick={() => !loading && setUserModalOpen(false)}
                      className="px-3 py-1.5 rounded-xl border border-zinc-200 hover:bg-zinc-50 transition"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="p-5 space-y-4">
                    <div>
                      <label className="text-sm font-medium text-zinc-700">
                        Full Name *
                      </label>
                      <input
                        value={userName}
                        onChange={(e) => setUserName(e.target.value)}
                        placeholder="Enter your full name"
                        className="mt-2 w-full px-4 py-3 rounded-xl border border-zinc-200 bg-white/50 backdrop-blur-sm outline-none focus:ring-2 focus:ring-[#D4AF37]/50 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-medium text-zinc-700">
                        Phone Number
                      </label>
                      <input
                        value={userPhone}
                        onChange={(e) => setUserPhone(e.target.value)}
                        placeholder="10 digit mobile number"
                        className="mt-2 w-full px-4 py-3 rounded-xl border border-zinc-200 bg-white/50 backdrop-blur-sm outline-none focus:ring-2 focus:ring-[#D4AF37]/50 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-medium text-zinc-700">
                        Email Address
                      </label>
                      <input
                        value={userEmail}
                        onChange={(e) => setUserEmail(e.target.value)}
                        placeholder="example@email.com"
                        className="mt-2 w-full px-4 py-3 rounded-xl border border-zinc-200 bg-white/50 backdrop-blur-sm outline-none focus:ring-2 focus:ring-[#D4AF37]/50 focus:border-transparent"
                      />
                    </div>

                    {!otpSent && (
                      <button
                        onClick={sendOtp}
                        disabled={userSubmitting}
                        className={`w-full px-6 py-3 rounded-xl font-medium text-black transition-all ${goldButton}`}
                      >
                        {userSubmitting ? "Sending..." : "Send OTP →"}
                      </button>
                    )}

                    {otpSent && !otpVerified && (
                      <div className="space-y-3">
                        <input
                          value={otpValue}
                          onChange={(e) => setOtpValue(e.target.value)}
                          placeholder="Enter OTP (dummy: 123456)"
                          className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-white/50 backdrop-blur-sm outline-none focus:ring-2 focus:ring-[#D4AF37]/50 focus:border-transparent"
                        />

                        <button
                          onClick={verifyOtp}
                          disabled={userSubmitting}
                          className={`w-full px-6 py-3 rounded-xl font-medium text-black transition-all ${goldButton}`}
                        >
                          {userSubmitting ? "Verifying..." : "Verify OTP ✅"}
                        </button>

                        <button
                          onClick={() => {
                            setOtpSent(false);
                            setOtpValue("");
                            setOtpVerified(false);
                          }}
                          className="w-full px-6 py-3 rounded-xl font-medium border border-zinc-200 bg-white/50 backdrop-blur-sm text-zinc-800 hover:bg-white/80 transition"
                        >
                          Resend OTP
                        </button>
                      </div>
                    )}

                    {otpVerified && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 backdrop-blur-sm p-4 text-sm text-emerald-800 font-medium">
                        ✅ OTP Verified! You can now proceed to payment.
                      </div>
                    )}

                    {/* Lock error message */}
                    {lockError && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/50 backdrop-blur-sm p-4">
                        <p className="text-amber-700 text-sm flex items-start gap-2">
                          <span className="text-lg">⏳</span>
                          <span>{lockError}</span>
                        </p>
                      </div>
                    )}

                    {/* Lock timer */}
                    {lockCreated && lockExpiry && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 backdrop-blur-sm p-4">
                        <p className="text-emerald-700 text-sm flex items-center gap-2">
                          <span className="animate-pulse">🔒</span>
                          <span>Slots locked! Complete payment within </span>
                          <span className="font-bold">
                            {Math.max(0, Math.floor((lockExpiry.getTime() - new Date().getTime()) / 60000))}:
                            {String(Math.max(0, Math.floor(((lockExpiry.getTime() - new Date().getTime()) % 60000) / 1000))).padStart(2, '0')}
                          </span>
                        </p>
                      </div>
                    )}

                    {userError && (
                      <p className="text-red-600 font-medium">{userError}</p>
                    )}

                    <button
                      onClick={handleProceedToPayment}
                      disabled={!otpVerified || loading}
                      className={`w-full px-6 py-3 rounded-xl font-medium text-black transition-all ${goldButton}`}
                    >
                      {loading ? "Processing..." : `Proceed to Payment →`}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* IMAGES MODAL - Glassmorphic */}
          {imagesOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
              <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={() => setImagesOpen(false)}
              />

              <div className={`relative w-full max-w-4xl rounded-[24px] p-[2px] ${goldBorder}`}>
                <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
                <div className={`relative rounded-[22px] ${glassCard} overflow-hidden`}>
                  <div className="flex items-center justify-between p-4 border-b border-white/30">
                    <div>
                      <h3 className="font-serif text-lg text-zinc-900">
                        {hall?.name || "Hall Images"}
                      </h3>
                      <p className="text-xs text-zinc-500 mt-1">
                        Uploaded photos from the owner
                      </p>
                    </div>

                    <button
                      onClick={() => setImagesOpen(false)}
                      className="px-3 py-1.5 rounded-xl border border-zinc-200 hover:bg-zinc-50 transition"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="p-4 max-h-[70vh] overflow-y-auto">
                    {imagesLoading ? (
                      <div className="space-y-3">
                        <div className="h-40 bg-zinc-100 animate-pulse rounded-xl" />
                        <div className="h-40 bg-zinc-100 animate-pulse rounded-xl" />
                      </div>
                    ) : hallImages.length === 0 ? (
                      <div className="text-center text-zinc-500 py-10">
                        No images uploaded yet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {hallImages.map((img, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl overflow-hidden border border-zinc-200 aspect-video bg-white/50 backdrop-blur-sm"
                          >
                            <img
                              src={img}
                              alt={`Hall image ${idx + 1}`}
                              className="w-full h-full object-cover hover:scale-105 transition duration-300"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* RULES MODAL */}
          {rulesOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
              <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={() => setRulesOpen(false)}
              />

              <div className={`relative w-full max-w-4xl rounded-[24px] p-[2px] ${goldBorder}`}>
                <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
                <div className={`relative rounded-[22px] ${glassCard} overflow-hidden`}>
                  <div className="flex items-center justify-between p-4 border-b border-white/30">
                    <div>
                      <h3 className="font-serif text-lg text-zinc-900">
                        Rules & Regulations
                      </h3>
                      <p className="text-xs text-zinc-500 mt-1">
                        {hall?.name} - Venue Rules
                      </p>
                    </div>

                    <button
                      onClick={() => setRulesOpen(false)}
                      className="px-3 py-1.5 rounded-xl border border-zinc-200 hover:bg-zinc-50 transition"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="p-4 max-h-[70vh] overflow-y-auto">
                    {rulesMedia.length === 0 ? (
                      <div className="text-center text-zinc-500 py-10">
                        No rules uploaded yet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {rulesMedia.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl overflow-hidden border border-zinc-200 bg-white/50 backdrop-blur-sm"
                          >
                            {item.media_type === 'PDF' ? (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block p-6 text-center hover:bg-zinc-50 transition"
                              >
                                <div className="text-5xl mb-3">📄</div>
                                <p className="text-sm font-medium text-zinc-900">{item.file_name || 'Rules PDF'}</p>
                                <p className="text-xs text-zinc-500 mt-2">Click to view</p>
                              </a>
                            ) : (
                              <img
                                src={item.url}
                                alt={item.file_name || 'Rules'}
                                className="w-full h-auto object-contain"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MENU MODAL */}
          {menuOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
              <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={() => setMenuOpen(false)}
              />

              <div className={`relative w-full max-w-4xl rounded-[24px] p-[2px] ${goldBorder}`}>
                <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
                <div className={`relative rounded-[22px] ${glassCard} overflow-hidden`}>
                  <div className="flex items-center justify-between p-4 border-b border-white/30">
                    <div>
                      <h3 className="font-serif text-lg text-zinc-900">
                        Menu
                      </h3>
                      <p className="text-xs text-zinc-500 mt-1">
                        {hall?.name} - Food Menu
                      </p>
                    </div>

                    <button
                      onClick={() => setMenuOpen(false)}
                      className="px-3 py-1.5 rounded-xl border border-zinc-200 hover:bg-zinc-50 transition"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="p-4 max-h-[70vh] overflow-y-auto">
                    {menuMedia.length === 0 ? (
                      <div className="text-center text-zinc-500 py-10">
                        No menu uploaded yet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {menuMedia.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl overflow-hidden border border-zinc-200 bg-white/50 backdrop-blur-sm"
                          >
                            {item.media_type === 'PDF' ? (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block p-6 text-center hover:bg-zinc-50 transition"
                              >
                                <div className="text-5xl mb-3">📄</div>
                                <p className="text-sm font-medium text-zinc-900">{item.file_name || 'Menu PDF'}</p>
                                <p className="text-xs text-zinc-500 mt-2">Click to view</p>
                              </a>
                            ) : (
                              <img
                                src={item.url}
                                alt={item.file_name || 'Menu'}
                                className="w-full h-auto object-contain"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SPACE IMAGES MODAL */}
          {selectedSpaceForImages && (
            <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
              <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={() => setSelectedSpaceForImages(null)}
              />

              <div className={`relative w-full max-w-4xl rounded-[24px] p-[2px] ${goldBorder}`}>
                <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
                <div className={`relative rounded-[22px] ${glassCard} overflow-hidden`}>
                  <div className="flex items-center justify-between p-4 border-b border-white/30">
                    <div>
                      <h3 className="font-serif text-lg text-zinc-900">
                        {spaces.find(s => s.id === selectedSpaceForImages)?.name || "Space"} Photos
                      </h3>
                      <p className="text-xs text-zinc-500 mt-1">
                        Images of this specific space
                      </p>
                    </div>

                    <button
                      onClick={() => setSelectedSpaceForImages(null)}
                      className="px-3 py-1.5 rounded-xl border border-zinc-200 hover:bg-zinc-50 transition"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="p-4 max-h-[70vh] overflow-y-auto">
                    {!spaceImages.has(selectedSpaceForImages) || spaceImages.get(selectedSpaceForImages)?.length === 0 ? (
                      <div className="text-center text-zinc-500 py-10">
                        No images for this space.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {spaceImages.get(selectedSpaceForImages)?.map((item: MediaItem) => (
                          <div
                            key={item.id}
                            className="rounded-xl overflow-hidden border border-zinc-200 aspect-video bg-white/50 backdrop-blur-sm"
                          >
                            <img
                              src={item.url}
                              alt={item.file_name || 'Space image'}
                              className="w-full h-full object-cover hover:scale-105 transition duration-300"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen w-full bg-gradient-to-br from-zinc-50 via-white to-amber-50/30 flex items-center justify-center`}>
          <div className="text-center">
            <div className="inline-block h-8 w-8 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin"></div>
            <p className="text-zinc-500 text-sm mt-4">Loading booking page...</p>
          </div>
        </div>
      }
    >
      <BookingClient />
    </Suspense>
  );
}