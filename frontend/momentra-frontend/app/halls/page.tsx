"use client";

import { Suspense, useEffect, useMemo, useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Inter, Cormorant_Garamond } from "next/font/google";
import debounce from "lodash/debounce";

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

type Hall = {
  id: string;
  name: string;
  address: string;
  image_url?: string | null;
  type?: string;
  capacity?: number | null;
  price_half_day?: number | null;
  price_full_day?: number | null;
  price_per_person_veg?: number | null;
  price_per_person_nonveg?: number | null;
  starting_price?: number | null;
};

type HallsResponse = {
  halls: Hall[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
};

type AvailabilityResponse = {
  hall_id: string;
  date: string;
  spaces: Array<{
    space_id: string;
    afternoon: boolean;
    evening: boolean;
    full_day: boolean;
  }>;
};

const DEFAULT_IMG =
  "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80";

// Premium gold theme for containers
const goldBorder = "bg-gradient-to-r from-amber-100/50 via-[#D4AF37] to-amber-100/50";
const goldGlow = "bg-gradient-to-r from-amber-200/30 via-[#D4AF37]/50 to-amber-200/30";
const goldButton = "bg-[#D4AF37] hover:bg-[#B8860B] text-black transition-all hover:shadow-lg hover:shadow-[#D4AF37]/20";

// Glass card for hall cards
const glassCard = "backdrop-blur-xl bg-white/80 border border-white/50 shadow-sm";

/* 🔥 Compute starting price */
function getStartingPrice(h: Hall) {
  const rent = [h.price_half_day, h.price_full_day].filter(
    (p) => typeof p === "number"
  ) as number[];

  const perPerson = [h.price_per_person_veg, h.price_per_person_nonveg].filter(
    (p) => typeof p === "number"
  ) as number[];

  if (rent.length)
    return { value: Math.min(...rent), label: "Starting from (Rent)" };

  if (perPerson.length)
    return {
      value: Math.min(...perPerson),
      label: "Starting from (Per Person)",
      perPerson: true,
    };

  return { value: h.starting_price, label: "Starting from" };
}

function HallsClient() {
  const router = useRouter();
  const params = useSearchParams();
  const cityId = params.get("city");
  const initialPage = Number(params.get("page")) || 1;

  const [halls, setHalls] = useState<Hall[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(1);
  const [totalHalls, setTotalHalls] = useState(0);
  const [availabilityCache, setAvailabilityCache] = useState<Map<string, boolean>>(new Map());
  
  // Filter states
  const [query, setQuery] = useState(params.get("search") || "");
  const [venueType, setVenueType] = useState(params.get("type") || "ALL");
  const [maxCapacity, setMaxCapacity] = useState(params.get("capacity") || "ALL");
  const [sortBy, setSortBy] = useState(params.get("sort") || "default");
  const [currentPage, setCurrentPage] = useState(initialPage);
  
  // Availability filter states
  const [showAvailabilityFilter, setShowAvailabilityFilter] = useState(false);
  const [selectedDate, setSelectedDate] = useState(params.get("date") || "");
  const [selectedSlot, setSelectedSlot] = useState(params.get("slot") || "ANY");
  const [checkingAvailability, setCheckingAvailability] = useState(false);

  // Debounced search to avoid too many API calls
  const debouncedSearch = useCallback(
    debounce((value: string) => {
      setQuery(value);
      setCurrentPage(1); // Reset to first page on new search
    }, 500),
    []
  );

  // Check availability for a single hall
  const checkHallAvailability = async (hallId: string): Promise<boolean> => {
    if (!selectedDate) return true;
    
    const cacheKey = `${hallId}_${selectedDate}_${selectedSlot}`;
    if (availabilityCache.has(cacheKey)) {
      return availabilityCache.get(cacheKey) || false;
    }

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/availability/hall/${hallId}?date=${selectedDate}`,
        { cache: "no-store" }
      );
      
      if (!res.ok) return false;
      
      const data: AvailabilityResponse = await res.json();
      
      // Check if any space is available for the selected slot
      let isAvailable = false;
      for (const space of data.spaces) {
        if (selectedSlot === "ANY") {
          if (space.afternoon || space.evening || space.full_day) {
            isAvailable = true;
            break;
          }
        } else if (selectedSlot === "AFTERNOON" && space.afternoon) {
          isAvailable = true;
          break;
        } else if (selectedSlot === "EVENING" && space.evening) {
          isAvailable = true;
          break;
        } else if (selectedSlot === "FULL_DAY" && space.full_day) {
          isAvailable = true;
          break;
        }
      }
      
      setAvailabilityCache(prev => new Map(prev).set(cacheKey, isAvailable));
      return isAvailable;
    } catch (error) {
      console.error("Error checking availability:", error);
      return false;
    }
  };

  // Load halls with all filters
  useEffect(() => {
    if (!cityId) return;

    const loadHalls = async () => {
      setLoading(true);
      
      // Build query params
      const params = new URLSearchParams({
        city_id: cityId,
        page: currentPage.toString(),
        page_size: "12",
      });
      
      if (query) params.append("search", query);
      if (venueType !== "ALL") params.append("venue_type", venueType);
      if (maxCapacity !== "ALL") params.append("max_capacity", maxCapacity);
      if (sortBy !== "default") params.append("sort_by", sortBy);

      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/halls?${params.toString()}`,
          { cache: "no-store" }
        );
        
        const data: HallsResponse = await res.json();
        
        // If date is selected, filter halls by availability
        if (selectedDate) {
          setCheckingAvailability(true);
          const availableHalls: Hall[] = [];
          
          for (const hall of data.halls) {
            const isAvailable = await checkHallAvailability(hall.id);
            if (isAvailable) {
              availableHalls.push(hall);
            }
          }
          
          setHalls(availableHalls);
          setTotalHalls(availableHalls.length);
          setTotalPages(Math.ceil(availableHalls.length / 12));
          setCheckingAvailability(false);
        } else {
          setHalls(data.halls);
          setTotalHalls(data.total);
          setTotalPages(data.total_pages);
        }
        
        // Update URL with current filters for shareability
        const urlParams = new URLSearchParams(window.location.search);
        if (query) urlParams.set("search", query);
        else urlParams.delete("search");
        if (venueType !== "ALL") urlParams.set("type", venueType);
        else urlParams.delete("type");
        if (maxCapacity !== "ALL") urlParams.set("capacity", maxCapacity);
        else urlParams.delete("capacity");
        if (sortBy !== "default") urlParams.set("sort", sortBy);
        else urlParams.delete("sort");
        if (selectedDate) urlParams.set("date", selectedDate);
        else urlParams.delete("date");
        if (selectedSlot !== "ANY") urlParams.set("slot", selectedSlot);
        else urlParams.delete("slot");
        urlParams.set("page", currentPage.toString());
        
        router.replace(`?${urlParams.toString()}`, { scroll: false });
        
      } catch (error) {
        console.error("Error loading halls:", error);
        setHalls([]);
      } finally {
        setLoading(false);
      }
    };

    loadHalls();
  }, [cityId, currentPage, query, venueType, maxCapacity, sortBy, selectedDate, selectedSlot, router]);

  const formatVenueType = (type: string) => {
    return type.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
  };

  const handleReset = () => {
    setQuery("");
    setVenueType("ALL");
    setMaxCapacity("ALL");
    setSortBy("default");
    setSelectedDate("");
    setSelectedSlot("ANY");
    setCurrentPage(1);
    setAvailabilityCache(new Map());
  };

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Get today's date for min attribute
  const today = new Date().toISOString().split('T')[0];

  const isLoading = loading || checkingAvailability;

  return (
    <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen bg-gradient-to-br from-zinc-50 via-white to-amber-50/30`}>
      {/* Decorative Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-[#D4AF37]/5 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-amber-200/20 rounded-full blur-3xl"></div>
      </div>

      <div className="relative w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="max-w-7xl mx-auto space-y-8 sm:space-y-12">

          {/* Header */}
          <div className={`relative rounded-[24px] p-[2px] ${goldBorder}`}>
            <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
            <div className={`relative rounded-[22px] backdrop-blur-xl bg-white/70 border border-white/40 shadow-lg p-6`}>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h1 className="font-serif text-3xl sm:text-4xl text-zinc-900 mb-2">
                    Discover Venues
                  </h1>
                  <p className="text-zinc-500 text-sm">
                    Find the perfect space for your celebration
                  </p>
                </div>
                
                <div className="flex gap-3">
                  <button
                    onClick={() => router.push("/")}
                    className="px-4 py-2 text-sm text-zinc-600 bg-white/50 backdrop-blur-sm border border-zinc-200 rounded-xl hover:bg-white/80 transition-all"
                  >
                    ← Back
                  </button>
                  <Link
                    href="/my-bookings"
                    className="px-4 py-2 text-sm text-white bg-zinc-900/90 backdrop-blur-sm rounded-xl hover:bg-zinc-800 transition-all"
                  >
                    My Bookings
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className={`relative rounded-[24px] p-[2px] ${goldBorder}`}>
            <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
            <div className={`relative rounded-[22px] backdrop-blur-xl bg-white/70 border border-white/40 shadow-lg p-5 sm:p-6`}>
              <div className="space-y-4">
                {/* Search */}
                <div className="relative">
                  <input
                    defaultValue={query}
                    onChange={(e) => debouncedSearch(e.target.value)}
                    placeholder="Search by venue name or location..."
                    className="w-full px-4 py-3 pl-10 bg-white/50 backdrop-blur-sm border border-zinc-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50 focus:border-transparent transition-all"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400">
                    🔍
                  </span>
                </div>

                {/* Filter Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <select
                    value={venueType}
                    onChange={(e) => {
                      setVenueType(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="px-3 py-2.5 bg-white/50 backdrop-blur-sm border border-zinc-200 rounded-xl text-sm text-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50 transition-all"
                  >
                    <option value="ALL">All Types</option>
                    <option value="BANQUET">Banquet</option>
                    <option value="CONVENTION_HALL">Convention</option>
                    <option value="FIVE_STAR_HOTEL">5 Star</option>
                    <option value="RESORT">Resort</option>
                    <option value="OPEN_GARDEN">Garden</option>
                  </select>

                  <select
                    value={maxCapacity}
                    onChange={(e) => {
                      setMaxCapacity(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="px-3 py-2.5 bg-white/50 backdrop-blur-sm border border-zinc-200 rounded-xl text-sm text-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50 transition-all"
                  >
                    <option value="ALL">Any Capacity</option>
                    <option value="500">Up to 500</option>
                    <option value="1000">Up to 1000</option>
                    <option value="1500">Up to 1500</option>
                    <option value="2000">Up to 2000</option>
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => {
                      setSortBy(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="px-3 py-2.5 bg-white/50 backdrop-blur-sm border border-zinc-200 rounded-xl text-sm text-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50 transition-all"
                  >
                    <option value="default">Sort by</option>
                    <option value="price_low">Price: Low to High</option>
                    <option value="price_high">Price: High to Low</option>
                    <option value="capacity_low">Capacity: Low to High</option>
                    <option value="capacity_high">Capacity: High to Low</option>
                    <option value="name_asc">Name: A to Z</option>
                  </select>

                  <button
                    onClick={() => setShowAvailabilityFilter(!showAvailabilityFilter)}
                    className={`px-3 py-2.5 rounded-xl text-sm transition-all ${
                      showAvailabilityFilter || selectedDate
                        ? 'bg-[#D4AF37] text-black font-medium'
                        : 'bg-white/50 backdrop-blur-sm border border-zinc-200 text-zinc-600 hover:bg-white/80'
                    }`}
                  >
                    📅 {selectedDate ? 'Available Filter On' : 'Available on'}
                  </button>
                </div>

                {/* Availability Filter Section */}
                {(showAvailabilityFilter || selectedDate) && (
                  <div className="mt-4 p-4 bg-amber-50/50 backdrop-blur-sm rounded-xl border border-amber-200/50">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-medium text-zinc-700">Find venues available on:</h3>
                      {selectedDate && (
                        <button
                          onClick={() => {
                            setSelectedDate("");
                            setSelectedSlot("ANY");
                            setCurrentPage(1);
                            setAvailabilityCache(new Map());
                          }}
                          className="text-xs text-rose-600 hover:text-rose-700"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs text-zinc-500 mb-1">Select Date</label>
                        <input
                          type="date"
                          min={today}
                          value={selectedDate}
                          onChange={(e) => {
                            setSelectedDate(e.target.value);
                            setCurrentPage(1);
                            setAvailabilityCache(new Map());
                          }}
                          className="w-full px-3 py-2 bg-white/80 backdrop-blur-sm border border-zinc-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-xs text-zinc-500 mb-1">Slot</label>
                        <select
                          value={selectedSlot}
                          onChange={(e) => {
                            setSelectedSlot(e.target.value);
                            setCurrentPage(1);
                            setAvailabilityCache(new Map());
                          }}
                          disabled={!selectedDate}
                          className="w-full px-3 py-2 bg-white/80 backdrop-blur-sm border border-zinc-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50 disabled:opacity-50"
                        >
                          <option value="ANY">Any Slot</option>
                          <option value="AFTERNOON">Afternoon (12PM - 5PM)</option>
                          <option value="EVENING">Evening (6PM - 11PM)</option>
                          <option value="FULL_DAY">Full Day</option>
                        </select>
                      </div>
                      
                      <div className="flex items-end">
                        <p className="text-xs text-zinc-500">
                          {selectedDate ? (
                            <span className="text-emerald-600">
                              ✓ Showing venues available on {new Date(selectedDate).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric'
                              })}
                              {selectedSlot !== 'ANY' && ` for ${selectedSlot.toLowerCase().replace('_', ' ')} slot`}
                            </span>
                          ) : (
                            <span>Select a date to check availability</span>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Results Count & Pagination */}
                <div className="flex items-center justify-between pt-2">
                  <p className="text-xs text-zinc-500">
                    {totalHalls} venue{totalHalls !== 1 ? 's' : ''} found
                    {isLoading && <span className="ml-2 animate-pulse">...</span>}
                    {selectedDate && !isLoading && (
                      <span className="ml-2 text-emerald-600 text-xs">
                        • Available on selected date
                      </span>
                    )}
                  </p>
                  
                  {totalPages > 1 && !selectedDate && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1 || isLoading}
                        className="px-3 py-1.5 text-xs bg-white/50 backdrop-blur-sm border border-zinc-200 rounded-lg disabled:opacity-50 hover:bg-white/80 transition-all"
                      >
                        ← Prev
                      </button>
                      <span className="text-xs text-zinc-600">
                        Page {currentPage} of {totalPages}
                      </span>
                      <button
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage === totalPages || isLoading}
                        className="px-3 py-1.5 text-xs bg-white/50 backdrop-blur-sm border border-zinc-200 rounded-lg disabled:opacity-50 hover:bg-white/80 transition-all"
                      >
                        Next →
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Venue Cards */}
          {isLoading ? (
            <div className="text-center py-20">
              <div className="inline-block h-8 w-8 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin"></div>
              <p className="text-zinc-500 text-sm mt-4">
                {checkingAvailability ? 'Checking availability...' : 'Loading venues...'}
              </p>
            </div>
          ) : halls.length === 0 ? (
            <div className={`relative rounded-[24px] p-[2px] ${goldBorder}`}>
              <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
              <div className={`relative rounded-[22px] backdrop-blur-xl bg-white/70 border border-white/40 shadow-lg p-12 text-center`}>
                <span className="text-5xl mb-4 block opacity-50">🏛️</span>
                <p className="text-zinc-500 text-lg">No venues found</p>
                <p className="text-zinc-400 text-sm mt-1">
                  {selectedDate 
                    ? "No venues available on the selected date. Try another date or clear the availability filter."
                    : "Try adjusting your filters"}
                </p>
                <button
                  onClick={handleReset}
                  className="mt-6 px-6 py-2.5 text-sm bg-[#D4AF37] text-black rounded-xl hover:bg-[#B8860B] transition-all hover:shadow-lg"
                >
                  Clear All Filters
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {halls.map((hall) => {
                  const price = getStartingPrice(hall);

                  return (
                    <div
                      key={hall.id}
                      className={`${glassCard} rounded-2xl overflow-hidden hover:shadow-lg transition-all duration-300 hover:-translate-y-1 group`}
                    >
                      {/* Image with Overlay */}
                      <div className="relative h-56 overflow-hidden">
                        <img
                          src={hall.image_url || DEFAULT_IMG}
                          alt={hall.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
                        
                        {/* Venue Type Badge */}
                        {hall.type && (
                          <span className="absolute top-4 right-4 px-3 py-1.5 bg-white/80 backdrop-blur-sm rounded-full text-xs font-medium text-zinc-700 border border-white/50">
                            {formatVenueType(hall.type)}
                          </span>
                        )}

                        {/* Capacity Badge */}
                        {hall.capacity && (
                          <span className="absolute bottom-4 left-4 px-3 py-1.5 bg-black/40 backdrop-blur-sm rounded-full text-xs font-medium text-white border border-white/20">
                            👥 Up to {hall.capacity}
                          </span>
                        )}
                        
                        {/* Available Badge - Show when date filter is active */}
                        {selectedDate && (
                          <span className="absolute top-4 left-4 px-2 py-1 bg-emerald-500/90 backdrop-blur-sm rounded-full text-xs font-medium text-white">
                            ✅ Available
                          </span>
                        )}
                      </div>

                      {/* Content */}
                      <div className="p-5">
                        <h3 className="font-serif text-xl text-zinc-900 mb-1 line-clamp-1">
                          {hall.name}
                        </h3>
                        
                        <p className="text-sm text-zinc-500 mb-4 line-clamp-2">
                          {hall.address}
                        </p>

                        {/* Price Section */}
                        <div className="flex items-center justify-between mb-4">
                          <div>
                            <p className="text-xs text-zinc-400 mb-1">
                              {price.label}
                            </p>
                            <p className="text-2xl font-serif text-[#D4AF37]">
                              {price.value
                                ? `₹${price.value.toLocaleString()}`
                                : "—"}
                              {price.perPerson && price.value && (
                                <span className="text-sm text-zinc-400 ml-1">
                                  /person
                                </span>
                              )}
                            </p>
                          </div>
                        </div>

                        {/* Book Button */}
                        <Link
                          href={`/booking?hallId=${hall.id}${selectedDate ? `&date=${selectedDate}&slot=${selectedSlot}` : ''}`}
                          className={`block w-full py-3 text-center text-sm font-medium text-black bg-[#D4AF37] rounded-xl hover:bg-[#B8860B] transition-all`}
                        >
                          {selectedDate ? 'Check Availability →' : 'Check Availability'}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Pagination - Only show when not filtering by date */}
              {totalPages > 1 && !selectedDate && (
                <div className="flex justify-center items-center gap-4 mt-8">
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="px-4 py-2 text-sm bg-white/50 backdrop-blur-sm border border-zinc-200 rounded-xl disabled:opacity-50 hover:bg-white/80 transition-all"
                  >
                    ← Previous
                  </button>
                  <span className="text-sm text-zinc-600">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="px-4 py-2 text-sm bg-white/50 backdrop-blur-sm border border-zinc-200 rounded-xl disabled:opacity-50 hover:bg-white/80 transition-all"
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}

          {/* Footer */}
          <footer className={`relative rounded-[24px] p-[2px] ${goldBorder} mt-8`}>
            <div className={`absolute inset-0 rounded-[24px] ${goldGlow} blur-md`} />
            <div className={`relative rounded-[22px] backdrop-blur-xl bg-white/70 border border-white/40 shadow-lg py-6 text-center`}>
              <p className="text-xs text-zinc-500">
                © {new Date().getFullYear()} Momentra. All rights reserved.
              </p>
              <p className="text-xs text-zinc-400 mt-1">
                Premium Venue Discovery Platform
              </p>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}

export default function HallsPage() {
  return (
    <Suspense 
      fallback={
        <div className="min-h-screen w-full bg-gradient-to-br from-zinc-50 via-white to-amber-50/30 flex items-center justify-center">
          <div className="text-center">
            <div className="inline-block h-8 w-8 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin"></div>
            <p className="text-zinc-500 text-sm mt-4">Loading venues...</p>
          </div>
        </div>
      }
    >
      <HallsClient />
    </Suspense>
  );
}