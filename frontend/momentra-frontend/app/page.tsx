"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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

type City = {
  id: string;
  name: string;
  state: string;
};

export default function Home() {
  const router = useRouter();
  const [cities, setCities] = useState<City[]>([]);
  const [selectedCity, setSelectedCity] = useState("");
  const [backendWaking, setBackendWaking] = useState(true);
  const [wakeError, setWakeError] = useState("");

  const goldBorder = "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
  const goldGlow = "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
  const goldButton = "bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-black";

  const wakeBackendAndLoadCities = async () => {
    setWakeError("");
    setBackendWaking(true);

    const maxAttempts = 10;
    const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/cities`, {
          cache: "no-store",
        });

        if (!res.ok) throw new Error("Server not ready");

        const data = await res.json();

        if (Array.isArray(data)) {
          setCities(data);
          setBackendWaking(false);
          return;
        } else {
          throw new Error("Invalid response");
        }
      } catch {
        await delay(1500);
      }
    }

    setBackendWaking(false);
    setWakeError("Our server is still waking up. Please try again.");
  };

  useEffect(() => {
    wakeBackendAndLoadCities();
  }, []);

  const handleExplore = () => {
    if (selectedCity) {
      router.push(`/halls?city=${selectedCity}`);
    }
  };

  return (
    <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen bg-gradient-to-b from-zinc-50 via-white to-zinc-100`}>
      {/* Backend Wake Overlay - Simplified */}
      {(backendWaking || wakeError) && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center px-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md">
            <div className={`relative rounded-[24px] p-[2px] ${goldBorder} shadow-xl`}>
              <div className={`absolute inset-0 rounded-[24px] opacity-[0.10] blur-md ${goldGlow}`} />
              <div className="relative rounded-[22px] bg-white backdrop-blur-xl border border-white/40 p-8 text-center">
                <div className="mb-4">
                  <span className="text-4xl">✨</span>
                </div>

                <h3 className="text-xl font-medium text-zinc-900 mb-2">
                  {backendWaking ? "Starting Momentra" : "Hold On..."}
                </h3>

                <p className="text-sm text-zinc-500">
                  {backendWaking 
                    ? "Loading cities and venues..."
                    : wakeError}
                </p>

                {backendWaking && (
                  <div className="mt-6">
                    <div className="flex justify-center gap-1.5">
                      {[1,2,3].map((i) => (
                        <div
                          key={i}
                          className="h-1.5 w-1.5 rounded-full bg-[#D4AF37] opacity-60"
                        />
                      ))}
                    </div>
                  </div>
                )}

                {wakeError && (
                  <button
                    onClick={wakeBackendAndLoadCities}
                    className={`mt-6 px-6 py-2.5 rounded-xl font-medium text-sm text-black transition-colors ${goldButton}`}
                  >
                    Try Again
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="max-w-7xl mx-auto space-y-16 sm:space-y-24">
          
          {/* Hero Section - Elegant & Professional */}
          <section className="relative min-h-[500px] sm:min-h-[600px] rounded-[24px] overflow-hidden">
            {/* Background Image */}
            <div className="absolute inset-0">
              <img
                src="https://images.unsplash.com/photo-1519167758481-83f550bb49b3?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80"
                alt="Elegant venue"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/50 to-black/30" />
            </div>

            {/* Content */}
            <div className="relative h-full flex items-center px-6 sm:px-8 lg:px-12 py-16">
              <div className="max-w-2xl">
                <span className="inline-block px-4 py-2 mb-6 text-xs tracking-wider text-white/90 border border-white/20 rounded-full bg-white/5 backdrop-blur-sm">
                  PREMIUM VENUE DISCOVERY
                </span>
                
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-white leading-tight mb-4">
                  Every celebration{' '}
                  <span className="text-[#D4AF37]">begins here</span>
                </h1>
                
                <p className="text-base sm:text-lg text-white/80 mb-8 leading-relaxed max-w-xl">
                  Discover handpicked venues for weddings, parties, and meaningful events — curated for moments that matter.
                </p>

                {/* City Selector - Refined */}
                <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 sm:p-5 max-w-lg">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1 relative">
                      <select
                        value={selectedCity}
                        onChange={(e) => setSelectedCity(e.target.value)}
                        className="w-full px-4 py-3 bg-white rounded-xl border border-zinc-200 text-zinc-900 text-sm focus:outline-none focus:ring-1 focus:ring-[#D4AF37] appearance-none"
                      >
                        <option value="">Select your city</option>
                        {cities.map((city) => (
                          <option key={city.id} value={city.id}>
                            {city.name}, {city.state}
                          </option>
                        ))}
                      </select>
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none text-xs">
                        ▼
                      </div>
                    </div>

                    <button
                      onClick={handleExplore}
                      disabled={!selectedCity}
                      className={`px-6 py-3 rounded-xl font-medium text-sm transition-colors ${
                        selectedCity 
                          ? 'bg-[#D4AF37] text-black hover:bg-[#B8860B]' 
                          : 'bg-zinc-300 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      Explore Venues
                    </button>
                  </div>
                </div>

                {/* Event Types - Subtle */}
                <div className="mt-6 flex flex-wrap gap-2">
                  {['Weddings', 'Receptions', 'Birthdays', 'Corporate Events', 'Engagements'].map((type) => (
                    <span
                      key={type}
                      className="px-3 py-1.5 text-xs text-white/80 border border-white/20 rounded-full bg-white/5"
                    >
                      {type}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Features Section - Clean & Professional */}
          <section className="px-4 sm:px-0">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="font-serif text-3xl sm:text-4xl text-zinc-900 mb-3">
                Designed for refined celebrations
              </h2>
              <p className="text-zinc-600 text-sm sm:text-base">
                Everything you need to find and book the perfect venue
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  icon: "📋",
                  title: "Clear Availability",
                  desc: "Real-time calendar with color-coded availability for easy planning."
                },
                {
                  icon: "🏛️",
                  title: "Curated Venues",
                  desc: "Handpicked selection of premium venues for every occasion."
                },
                {
                  icon: "✓",
                  title: "Simple Booking",
                  desc: "Book your space in minutes with our streamlined process."
                }
              ].map((feature, i) => (
                <div
                  key={i}
                  className="bg-white border border-zinc-100 rounded-2xl p-6 hover:shadow-md transition-shadow"
                >
                  <span className="text-2xl mb-4 block text-[#D4AF37]">{feature.icon}</span>
                  <h3 className="font-medium text-lg text-zinc-900 mb-2">{feature.title}</h3>
                  <p className="text-sm text-zinc-500 leading-relaxed">{feature.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Premium Features - Sophisticated */}
          <section className="bg-zinc-900 rounded-3xl overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-2">
              {/* Left Content */}
              <div className="p-8 sm:p-12 lg:p-16">
                <span className="text-xs tracking-wider text-[#D4AF37] mb-4 block">
                  WHY CHOOSE US
                </span>
                
                <h2 className="font-serif text-3xl sm:text-4xl text-white mb-6">
                  A premium experience,<br />every step of the way
                </h2>
                
                <p className="text-white/60 text-sm sm:text-base mb-8 leading-relaxed">
                  From discovery to booking, we ensure every detail is handled with care and precision.
                </p>

                <div className="space-y-4">
                  {[
                    "Secure OTP verification",
                    "Best price guarantee",
                    "24/7 customer support",
                    "Instant booking confirmation"
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-3 text-white/80">
                      <span className="text-[#D4AF37] text-lg">•</span>
                      <span className="text-sm">{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Image */}
              <div className="h-64 lg:h-auto bg-[url('https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80')] bg-cover bg-center">
                <div className="w-full h-full bg-gradient-to-r from-zinc-900/50 to-transparent" />
              </div>
            </div>
          </section>

          {/* CTA Section - Elegant */}
          <section className="text-center px-4">
            <h2 className="font-serif text-3xl sm:text-4xl text-zinc-900 mb-3">
              Ready to find your venue?
            </h2>
            
            <p className="text-zinc-600 text-sm sm:text-base mb-8 max-w-xl mx-auto">
              Join thousands of satisfied customers who found their perfect venue with Momentra.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={() => {
                  if (cities.length > 0) {
                    router.push(`/halls?city=${cities[0]?.id}`);
                  }
                }}
                className="px-8 py-3 bg-[#D4AF37] text-black rounded-xl font-medium text-sm hover:bg-[#B8860B] transition-colors"
              >
                Start Exploring
              </button>

              <a
                href="/my-bookings"
                className="px-8 py-3 border border-zinc-200 text-zinc-700 rounded-xl font-medium text-sm hover:bg-zinc-50 transition-colors"
              >
                My Bookings
              </a>
            </div>
          </section>

          {/* Footer - Minimal */}
          <footer className="text-center pt-8 border-t border-zinc-100">
            <p className="text-xs text-zinc-400">
              © {new Date().getFullYear()} Momentra. All rights reserved.
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}