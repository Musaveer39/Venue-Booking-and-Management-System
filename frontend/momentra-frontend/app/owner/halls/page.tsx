"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Inter, Cormorant_Garamond } from "next/font/google";

// Fonts
const inter = Inter({ subsets: ["latin"], variable: '--font-inter' });
const cormorant = Cormorant_Garamond({ 
  weight: ['300', '400', '500', '600', '700'],
  subsets: ["latin"],
  variable: '--font-cormorant',
});

// Types
type Hall = {
  id: string;
  name: string;
  address: string;
  capacity?: number;
  pricing_model?: string;
  is_approved?: boolean;
};

type Space = {
  id: string;
  name: string;
  capacity: number;
  pricing_model: string;
};

type MediaItem = {
  id: string;
  url: string;
  file_name?: string;
  media_type: 'IMAGE' | 'PDF';
  category: 'VENUE_GENERAL' | 'SPACE' | 'MENU' | 'RULES';
  is_cover: boolean;
  display_order: number;
  space_id?: string;
  created_at?: string;
};

type SpaceMedia = {
  space_id: string;
  space_name: string;
  images: MediaItem[];
};

type HallMediaResponse = {
  venue_general: MediaItem[];
  spaces: Record<string, SpaceMedia>;
  menus: MediaItem[];
  rules: MediaItem[];
};

// Theme
const goldBorder = "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
const goldGlow = "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
const goldButton = "bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-black";

export default function OwnerHallsPage() {
  const router = useRouter();
  const API = process.env.NEXT_PUBLIC_API_BASE_URL;

  // Halls state
  const [halls, setHalls] = useState<Hall[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Search + pagination
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  // Media modal state
  const [showMediaModal, setShowMediaModal] = useState(false);
  const [activeHallId, setActiveHallId] = useState<string | null>(null);
  const [activeHallName, setActiveHallName] = useState<string>("");
  const [activeHallSpaces, setActiveHallSpaces] = useState<Space[]>([]);
  
  // Media state
  const [media, setMedia] = useState<HallMediaResponse | null>(null);
  const [uploading, setUploading] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [activeMediaTab, setActiveMediaTab] = useState<'VENUE_GENERAL' | 'SPACE'>('VENUE_GENERAL');
  const [selectedSpaceForUpload, setSelectedSpaceForUpload] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isLoadingMedia, setIsLoadingMedia] = useState(false);

  // Auth
  const getToken = useCallback(() => {
  const token = localStorage.getItem("owner_token");
  console.log("Token from localStorage:", token ? `${token.substring(0, 20)}...` : 'None');
  return token;
}, []);

  const protectOwner = useCallback(() => {
    const token = getToken();
    const ownerId = localStorage.getItem("owner_id");

    if (!token || !ownerId) {
      router.push("/owner");
      return false;
    }
    return true;
  }, [router, getToken]);

  // Fetch halls
  const loadHalls = useCallback(async () => {
    if (!protectOwner()) return;

    try {
      setLoading(true);
      setError("");

      const token = getToken();
      const ownerId = localStorage.getItem("owner_id");

      const res = await fetch(
        `${API}/owner/halls?owner_id=${encodeURIComponent(ownerId || '')}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (res.status === 401) {
        localStorage.removeItem("owner_token");
        localStorage.removeItem("owner_id");
        router.push("/owner");
        return;
      }

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.detail || "Failed to load halls");
        setHalls([]);
        return;
      }

      const data = await res.json();
      
      if (data?.halls && Array.isArray(data.halls)) {
        setHalls(data.halls);
      } else if (Array.isArray(data)) {
        setHalls(data);
      } else {
        setHalls([]);
      }
    } catch (err) {
      setError("Server error while loading halls");
      setHalls([]);
    } finally {
      setLoading(false);
    }
  }, [API, protectOwner, getToken, router]);

  useEffect(() => {
    loadHalls();
  }, [loadHalls]);

  // Filter halls
  const filteredHalls = (() => {
    const q = search.toLowerCase().trim();
    if (!q) return halls;
    return halls.filter(h => 
      (h.name || "").toLowerCase().includes(q) ||
      (h.address || "").toLowerCase().includes(q) ||
      (h.pricing_model || "").toLowerCase().includes(q) ||
      (h.is_approved ? "approved" : "pending").includes(q)
    );
  })();

  const totalPages = Math.max(1, Math.ceil(filteredHalls.length / PAGE_SIZE));
  const pageHalls = filteredHalls.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Fetch spaces
  const fetchSpaces = useCallback(async (hallId: string) => {
    try {
      const token = getToken();
      const res = await fetch(`${API}/spaces/hall/${hallId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      return Array.isArray(data) ? data : data?.spaces || [];
    } catch (error) {
      console.error("Error fetching spaces:", error);
      return [];
    }
  }, [API, getToken]);

  // Fetch media
  // Fetch media for a hall
const fetchMedia = useCallback(async (hallId: string) => {
  setIsLoadingMedia(true);
  setMediaError("");
  try {
    const token = getToken();
    console.log("Fetching media for hall:", hallId);
    
    const res = await fetch(`${API}/media/hall/${hallId}`, {
      headers: { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
    });
    
    console.log("Media response status:", res.status);
    
    if (!res.ok) {
      if (res.status === 422) {
        const errorData = await res.json();
        console.error("Validation error:", errorData);
        setMediaError(`Validation error: ${JSON.stringify(errorData)}`);
      } else {
        const errorText = await res.text();
        console.error("Failed to fetch media:", res.status, errorText);
        setMediaError(`Failed to load media: ${res.status}`);
      }
      return;
    }
    
    const data = await res.json();
    console.log("Media data received:", data);
    setMedia(data);
  } catch (error) {
    console.error("Error fetching media:", error);
    setMediaError(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
  } finally {
    setIsLoadingMedia(false);
  }
}, [API, getToken]);

  // Open media modal
  const openMediaManager = useCallback(async (hallId: string, hallName: string) => {
    const spaces = await fetchSpaces(hallId);
    setActiveHallSpaces(spaces);
    setActiveHallId(hallId);
    setActiveHallName(hallName);
    setActiveMediaTab('VENUE_GENERAL');
    setSelectedFiles([]);
    setSelectedSpaceForUpload("");
    setMediaError("");
    await fetchMedia(hallId);
    setShowMediaModal(true);
  }, [fetchSpaces, fetchMedia]);

  // Handle file selection
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    const maxFiles = activeMediaTab === 'VENUE_GENERAL' ? 8 : 5;
    
    if (files.length > maxFiles) {
      setMediaError(`Maximum ${maxFiles} files allowed`);
      return;
    }

    const oversized = files.filter(f => f.size > 10 * 1024 * 1024);
    if (oversized.length > 0) {
      setMediaError(`Files must be less than 10MB`);
      return;
    }

    setSelectedFiles(files);
    setMediaError("");
  }, [activeMediaTab]);

  // Upload files
  const uploadFiles = useCallback(async () => {
    if (!activeHallId || selectedFiles.length === 0) return;
    if (activeMediaTab === 'SPACE' && !selectedSpaceForUpload) {
      setMediaError("Please select a space");
      return;
    }

    setUploading(true);
    setMediaError("");

    try {
      for (const file of selectedFiles) {
        const formData = new FormData();
        formData.append('hall_id', activeHallId);
        formData.append('category', activeMediaTab);
        formData.append('file', file);
        if (activeMediaTab === 'SPACE') {
          formData.append('space_id', selectedSpaceForUpload);
        }

        const token = getToken();
        const res = await fetch(`${API}/media/upload`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: formData,
        });

        if (!res.ok) {
          const errorData = await res.json();
          throw new Error(errorData.detail || "Upload failed");
        }
      }

      if (activeHallId) {
        await fetchMedia(activeHallId);
      }
      setSelectedFiles([]);
      setSelectedSpaceForUpload("");
    } catch (error: any) {
      setMediaError(error.message);
    } finally {
      setUploading(false);
    }
  }, [activeHallId, activeMediaTab, selectedFiles, selectedSpaceForUpload, API, fetchMedia, getToken]);

  // Set cover
  const setCover = useCallback(async (mediaId: string) => {
    try {
      const token = getToken();
      const res = await fetch(`${API}/media/set-cover/${mediaId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (res.ok && activeHallId) {
        await fetchMedia(activeHallId);
      }
    } catch (error) {
      console.error("Error setting cover:", error);
    }
  }, [API, getToken, activeHallId, fetchMedia]);

  // Delete media
  const deleteMedia = useCallback(async (mediaId: string) => {
    if (!confirm("Delete this item?")) return;
    try {
      const token = getToken();
      const res = await fetch(`${API}/media/${mediaId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (res.ok && activeHallId) {
        await fetchMedia(activeHallId);
      }
    } catch (error) {
      console.error("Error deleting media:", error);
    }
  }, [API, getToken, activeHallId, fetchMedia]);

  // Logout
  const logout = useCallback(() => {
    localStorage.removeItem("owner_token");
    localStorage.removeItem("owner_id");
    router.push("/owner");
  }, [router]);

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-zinc-50 via-white to-zinc-100 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-[#D4AF37] border-t-transparent"></div>
          <p className="text-zinc-600 mt-4">Loading halls...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${inter.variable} ${cormorant.variable} font-sans min-h-screen bg-gradient-to-b from-zinc-50 via-white to-zinc-100`}>
      <div className="w-full px-4 sm:px-8 py-10">
        <div className="max-w-7xl mx-auto space-y-8">
          
          {/* Header */}
          <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}>
            <div className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`} />
            <div className="relative rounded-[32px] bg-white/75 backdrop-blur-xl border border-white/40 px-6 py-6 sm:px-8 sm:py-7">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                  <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900">
                    My Halls
                  </h1>
                  <p className="text-zinc-600 mt-2">
                    Manage your venues and gallery images 🏛️
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => router.push("/owner/dashboard")}
                    className={`px-4 py-2.5 rounded-xl font-medium text-black transition-all whitespace-nowrap
                    hover:shadow-lg hover:-translate-y-0.5 ${goldButton}`}
                  >
                    ← Dashboard
                  </button>
                  <button
                    onClick={loadHalls}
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

          {/* Search */}
          <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}>
            <div className={`absolute inset-0 rounded-[34px] opacity-[0.05] blur-md ${goldGlow}`} />
            <div className="relative rounded-[32px] bg-white/80 backdrop-blur-xl border border-white/40 p-5">
              <div className="flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between">
                <div className="flex-1 relative">
                  <input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search halls by name, address..."
                    className="w-full px-5 py-3 rounded-xl border border-zinc-200 bg-white outline-none
                    focus:ring-2 focus:ring-[#D4AF37] focus:border-[#D4AF37] pl-10"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 text-lg">
                    🔍
                  </span>
                </div>
                <div className="text-sm text-zinc-600 whitespace-nowrap">
                  <span className="font-semibold text-[#D4AF37]">{filteredHalls.length}</span> halls found
                </div>
              </div>
            </div>
          </div>

          {/* Error */}
          {!loading && error && (
            <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6">
              <p className="text-rose-700 font-medium flex items-center gap-2">
                <span>⚠️</span> {error}
              </p>
            </div>
          )}

          {/* Empty state */}
          {!loading && !error && filteredHalls.length === 0 && (
            <div className="text-center py-20">
              <div className="text-7xl mb-4">🏛️</div>
              <p className="text-zinc-500 text-lg">No halls found</p>
              <p className="text-zinc-400 text-sm mt-2">Try adjusting your search</p>
            </div>
          )}

          {/* Halls grid */}
          {!loading && !error && filteredHalls.length > 0 && (
            <div className="space-y-6">
              {/* Pagination */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-sm text-zinc-600">
                  Page <span className="font-semibold text-zinc-900">{page}</span> of{" "}
                  <span className="font-semibold text-zinc-900">{totalPages}</span>
                </p>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-4 py-2 rounded-xl border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 transition disabled:opacity-50"
                  >
                    ← Previous
                  </button>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                    className={`px-4 py-2 rounded-xl font-medium text-black transition-all
                    hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-50 ${goldButton}`}
                  >
                    Next →
                  </button>
                </div>
              </div>

              {/* Hall cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {pageHalls.map((h) => (
                  <div key={h.id} className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1`}>
                    <div className={`absolute inset-0 rounded-[34px] opacity-[0.06] blur-md ${goldGlow}`} />
                    <div className="relative rounded-[32px] bg-white/90 backdrop-blur-xl border border-white/40 p-6 h-full flex flex-col">
                      
                      {/* Status badges */}
                      <div className="flex items-start justify-between mb-4">
                        <span
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                            h.is_approved
                              ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                              : "bg-amber-100 text-amber-700 border-amber-200"
                          }`}
                        >
                          {h.is_approved ? "✅ Approved" : "⏳ Pending"}
                        </span>
                        {h.pricing_model && (
                          <span className="px-3 py-1.5 rounded-full text-xs font-semibold border bg-zinc-100 text-zinc-700 border-zinc-200">
                            {h.pricing_model === "RENT" ? "💰 Fixed Rent" : "👥 Per Person"}
                          </span>
                        )}
                      </div>

                      {/* Hall info */}
                      <h2 className="text-xl font-semibold text-zinc-900 mb-2 line-clamp-1">{h.name}</h2>
                      <p className="text-sm text-zinc-600 mb-4 line-clamp-2">{h.address || "—"}</p>
                      
                      {/* Hall ID */}
                      <div className="mt-auto pt-4 border-t border-zinc-100">
                        <p className="text-xs text-zinc-400 font-mono break-all">
                          ID: {h.id.slice(0, 8)}...{h.id.slice(-4)}
                        </p>
                      </div>

                      {/* Action buttons */}
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          onClick={() => router.push(`/owner/hall-edit?hallId=${h.id}`)}
                          className={`flex-1 px-4 py-2.5 rounded-xl font-medium text-black text-sm transition-all
                          hover:shadow-lg hover:-translate-y-0.5 ${goldButton}`}
                        >
                          ✏️ Edit
                        </button>
                        <button
                          onClick={() => openMediaManager(h.id, h.name)}
                          className="flex-1 px-4 py-2.5 rounded-xl font-medium border border-zinc-200 bg-white text-zinc-800 text-sm
                          hover:bg-zinc-50 transition hover:-translate-y-0.5"
                        >
                          🖼️ Images
                        </button>
                        <button
                          onClick={() => router.push(`/owner/block-slot?hallId=${h.id}`)}
                          className="flex-1 px-4 py-2.5 rounded-xl font-medium border border-zinc-200 bg-white text-zinc-800 text-sm
                          hover:bg-zinc-50 transition hover:-translate-y-0.5"
                        >
                          ⛔ Block
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer */}
          <p className="text-center text-xs text-zinc-500 pt-4">
            Owner Panel • Powered by <span className="font-semibold text-[#D4AF37]">Momentra</span>
          </p>
        </div>
      </div>

      {/* Media Modal */}
      {showMediaModal && activeHallId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShowMediaModal(false)} />
          <div className="relative w-full max-w-5xl animate-in fade-in zoom-in duration-300">
            <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-2xl`}>
              <div className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`} />
              <div className="relative rounded-[32px] bg-white/95 backdrop-blur-xl border border-white/40 overflow-hidden max-h-[90vh] overflow-y-auto">
                
                {/* Modal Header */}
                <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-zinc-200 p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-zinc-500 uppercase tracking-wider">Image Manager</p>
                      <h2 className="text-xl font-semibold text-zinc-900 mt-1">{activeHallName}</h2>
                    </div>
                    <button
                      onClick={() => setShowMediaModal(false)}
                      className="w-10 h-10 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 transition flex items-center justify-center text-xl"
                    >
                      ✕
                    </button>
                  </div>

                  {/* Tabs */}
                  <div className="flex gap-2 mt-4">
                    <button
                      onClick={() => setActiveMediaTab('VENUE_GENERAL')}
                      className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                        activeMediaTab === 'VENUE_GENERAL'
                          ? 'bg-[#D4AF37] text-white'
                          : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                      }`}
                    >
                      🏛️ Venue Photos
                    </button>
                    <button
                      onClick={() => setActiveMediaTab('SPACE')}
                      className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                        activeMediaTab === 'SPACE'
                          ? 'bg-[#D4AF37] text-white'
                          : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                      }`}
                    >
                      📍 Space Photos
                    </button>
                  </div>
                </div>

                {/* Modal Body */}
                <div className="p-6 space-y-8">
                  {mediaError && (
                    <div className="p-4 rounded-xl bg-rose-50 border border-rose-200">
                      <p className="text-rose-600 text-sm">{mediaError}</p>
                    </div>
                  )}

                  {/* Upload Section */}
                  <div className="border border-zinc-200 rounded-xl p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                        📤
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-zinc-900">
                          Upload {activeMediaTab === 'VENUE_GENERAL' ? 'Venue Photos' : 'Space Photos'}
                        </p>
                        <p className="text-xs text-zinc-500 mt-1">
                          Max {activeMediaTab === 'VENUE_GENERAL' ? '8' : '5 per space'} files • Max 10MB each
                        </p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      {/* Space selector */}
                      {activeMediaTab === 'SPACE' && activeHallSpaces.length > 0 && (
                        <select
                          value={selectedSpaceForUpload}
                          onChange={(e) => setSelectedSpaceForUpload(e.target.value)}
                          className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-white"
                        >
                          <option value="">Select a space...</option>
                          {activeHallSpaces.map((space) => (
                            <option key={space.id} value={space.id}>{space.name}</option>
                          ))}
                        </select>
                      )}

                      {/* File input */}
                      <div className="flex flex-col sm:flex-row gap-4">
                        <label className="flex-1 cursor-pointer">
                          <span className={`block text-center px-6 py-3 rounded-xl font-medium text-black transition-all hover:shadow-lg ${goldButton}`}>
                            + Choose Files
                          </span>
                          <input
                            type="file"
                            multiple
                            accept="image/*"
                            className="hidden"
                            onChange={handleFileSelect}
                          />
                        </label>
                        
                        {selectedFiles.length > 0 && (
                          <button
                            onClick={uploadFiles}
                            disabled={uploading || (activeMediaTab === 'SPACE' && !selectedSpaceForUpload)}
                            className={`px-6 py-3 rounded-xl font-medium text-black transition-all hover:shadow-lg disabled:opacity-50 ${goldButton}`}
                          >
                            {uploading ? '⏳ Uploading...' : '⬆️ Upload'}
                          </button>
                        )}
                      </div>

                      {/* Selected files preview */}
                      {selectedFiles.length > 0 && (
                        <div className="grid grid-cols-4 gap-2 mt-2">
                          {selectedFiles.map((file, idx) => (
                            <div key={idx} className="text-xs text-zinc-600 truncate p-2 bg-white rounded-lg border">
                              📷 {file.name.slice(0, 15)}...
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Media Display */}
                  <div className="space-y-6">
                    {isLoadingMedia ? (
                      <div className="text-center py-8">
                        <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-[#D4AF37] border-t-transparent"></div>
                        <p className="text-zinc-500 text-sm mt-2">Loading media...</p>
                      </div>
                    ) : (
                      <>
                        {/* Venue General Photos */}
                        {activeMediaTab === 'VENUE_GENERAL' && media?.venue_general && (
                          <div>
                            <h3 className="text-sm font-semibold text-zinc-900 mb-3">Venue Photos</h3>
                            {media.venue_general.length === 0 ? (
                              <p className="text-center text-zinc-500 py-8">No venue photos yet</p>
                            ) : (
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                                {media.venue_general.map((item) => (
                                  <div key={item.id} className="relative group">
                                    <div className={`relative rounded-xl border-2 overflow-hidden ${
                                      item.is_cover ? 'border-[#D4AF37]' : 'border-transparent'
                                    }`}>
                                      <img 
                                        src={item.url} 
                                        alt="" 
                                        className="w-full h-32 object-cover"
                                        onError={(e) => {
                                          (e.target as HTMLImageElement).src = 'https://via.placeholder.com/150?text=Error';
                                        }}
                                      />
                                      {item.is_cover && (
                                        <div className="absolute top-2 left-2 px-2 py-1 bg-[#D4AF37] text-white text-xs rounded-full">
                                          ★ Cover
                                        </div>
                                      )}
                                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                                        {!item.is_cover && (
                                          <button
                                            onClick={() => setCover(item.id)}
                                            className="w-8 h-8 bg-white rounded-full hover:bg-[#D4AF37] hover:text-white"
                                            title="Set as cover"
                                          >
                                            ★
                                          </button>
                                        )}
                                        <button
                                          onClick={() => deleteMedia(item.id)}
                                          className="w-8 h-8 bg-white rounded-full hover:bg-rose-500 hover:text-white"
                                          title="Delete"
                                        >
                                          ✕
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Space Photos */}
                        {activeMediaTab === 'SPACE' && media?.spaces && (
                          <div>
                            {Object.keys(media.spaces).length === 0 ? (
                              <p className="text-center text-zinc-500 py-8">No space photos yet</p>
                            ) : (
                              Object.values(media.spaces).map((spaceMedia) => (
                                <div key={spaceMedia.space_id} className="mb-6">
                                  <h4 className="text-sm font-medium text-zinc-700 mb-2">{spaceMedia.space_name}</h4>
                                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                                    {spaceMedia.images.map((item) => (
                                      <div key={item.id} className="relative group">
                                        <div className="rounded-xl border-2 border-transparent overflow-hidden">
                                          <img 
                                            src={item.url} 
                                            alt="" 
                                            className="w-full h-32 object-cover"
                                            onError={(e) => {
                                              (e.target as HTMLImageElement).src = 'https://via.placeholder.com/150?text=Error';
                                            }}
                                          />
                                          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                                            <button
                                              onClick={() => deleteMedia(item.id)}
                                              className="w-8 h-8 bg-white rounded-full hover:bg-rose-500 hover:text-white"
                                            >
                                              ✕
                                            </button>
                                          </div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </>
                    )}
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