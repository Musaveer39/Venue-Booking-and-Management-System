"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";

type PricingModel = "RENT" | "PER_PERSON";

type VenueType =
  | "CONVENTION_HALL"
  | "FIVE_STAR_HOTEL"
  | "RESORT"
  | "OPEN_GARDEN"
  | "BANQUET";

type Space = {
  id: string;
  name: string;
  capacity: number;
  pricing_model: PricingModel;
  price_half_day?: number | null;
  price_full_day?: number | null;
  price_per_person_veg?: number | null;
  price_per_person_nonveg?: number | null;
  booking_amount?: number | null;  // New field
  description?: string;
  area_sqft?: number;
  is_available?: boolean;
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

function OwnerHallEditClient() {
  const router = useRouter();
  const params = useSearchParams();
  const hallId = params.get("hallId");

  // Hall state
  const [hall, setHall] = useState({
    name: "",
    address: "",
    type: "CONVENTION_HALL" as VenueType,
  });

  // Spaces state
  const [spaces, setSpaces] = useState<Space[]>([]);
  
  // Media state
  const [media, setMedia] = useState<HallMediaResponse | null>(null);
  const [uploading, setUploading] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [isLoadingMedia, setIsLoadingMedia] = useState(false);
  
  // UI state
  const [loading, setLoading] = useState(true);
  const [activeMediaTab, setActiveMediaTab] = useState<'VENUE_GENERAL' | 'SPACE' | 'MENU' | 'RULES'>('VENUE_GENERAL');
  const [selectedSpaceForUpload, setSelectedSpaceForUpload] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  
  // Space modal state
  const [showSpaceModal, setShowSpaceModal] = useState(false);
  const [editingSpace, setEditingSpace] = useState<Space | null>(null);
  const [spaceForm, setSpaceForm] = useState({
    name: "",
    capacity: "",
    pricing_model: "RENT" as PricingModel,
    price_half_day: "",
    price_full_day: "",
    price_per_person_veg: "",
    price_per_person_nonveg: "",
    booking_amount: "",  // New field
    description: "",
    area_sqft: "",
  });

  const goldBorder =
    "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
  const goldGlow =
    "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
  const goldButton = "bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-black";

  const API = process.env.NEXT_PUBLIC_API_BASE_URL;

  // Auth helpers
  const getToken = useCallback(() => {
    return localStorage.getItem("owner_token");
  }, []);

  const getAuthHeaders = useCallback(() => {
    const token = getToken();
    return {
      'Authorization': `Bearer ${token}`,
    };
  }, [getToken]);

  /* ================= LOAD DATA ================= */

  const loadMedia = useCallback(async () => {
    if (!hallId) return;
    setIsLoadingMedia(true);
    try {
      const res = await fetch(`${API}/media/hall/${hallId}`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setMedia(data);
      }
    } catch (error) {
      console.error("Error loading media:", error);
    } finally {
      setIsLoadingMedia(false);
    }
  }, [hallId, API, getAuthHeaders]);

  useEffect(() => {
    const token = getToken();
    if (!token || !hallId) return;

    // Fetch hall details
    fetch(`${API}/owner/halls/${hallId}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((data) => {
        console.log("Loaded hall data:", data);
        setHall(data.hall);
      })
      .catch((error) => console.error("Error loading hall:", error));

    // Fetch spaces
    fetch(`${API}/spaces/hall/${hallId}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((data) => {
        console.log("Loaded spaces data:", data);
        setSpaces(data || []);
      })
      .catch((error) => console.error("Error loading spaces:", error))
      .finally(() => setLoading(false));

    // Load media
    loadMedia();
  }, [hallId, API, getToken, loadMedia]);

  /* ================= SAVE HALL ================= */

  const saveHall = async () => {
    const token = getToken();

    try {
      await fetch(`${API}/owner/halls/${hallId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(hall),
      });

      alert("Hall updated ✅");
    } catch (error) {
      console.error("Error saving hall:", error);
      alert("Failed to update hall");
    }
  };

  /* ================= SPACE MODAL ================= */

  const openAddSpace = () => {
    setEditingSpace(null);
    setSpaceForm({
      name: "",
      capacity: "",
      pricing_model: "RENT",
      price_half_day: "",
      price_full_day: "",
      price_per_person_veg: "",
      price_per_person_nonveg: "",
      booking_amount: "",
      description: "",
      area_sqft: "",
    });
    setShowSpaceModal(true);
  };

  const openEditSpace = (s: Space) => {
    setEditingSpace(s);
    setSpaceForm({
      name: s.name || "",
      capacity: s.capacity?.toString() || "",
      pricing_model: s.pricing_model || "RENT",
      price_half_day: s.price_half_day?.toString() || "",
      price_full_day: s.price_full_day?.toString() || "",
      price_per_person_veg: s.price_per_person_veg?.toString() || "",
      price_per_person_nonveg: s.price_per_person_nonveg?.toString() || "",
      booking_amount: s.booking_amount?.toString() || "",
      description: s.description || "",
      area_sqft: s.area_sqft?.toString() || "",
    });
    setShowSpaceModal(true);
  };

  const saveSpace = async () => {
    const token = getToken();

    const payload: any = {
      name: spaceForm.name,
      capacity: Number(spaceForm.capacity),
      pricing_model: spaceForm.pricing_model,
      description: spaceForm.description || null,
      area_sqft: spaceForm.area_sqft ? Number(spaceForm.area_sqft) : null,
      booking_amount: spaceForm.booking_amount ? Number(spaceForm.booking_amount) : 0,
    };

    if (spaceForm.pricing_model === "RENT") {
      payload.price_half_day = spaceForm.price_half_day ? Number(spaceForm.price_half_day) : null;
      payload.price_full_day = spaceForm.price_full_day ? Number(spaceForm.price_full_day) : null;
    } else {
      payload.price_per_person_veg = spaceForm.price_per_person_veg ? Number(spaceForm.price_per_person_veg) : null;
      payload.price_per_person_nonveg = spaceForm.price_per_person_nonveg ? Number(spaceForm.price_per_person_nonveg) : null;
    }

    const url = editingSpace
      ? `/owner/spaces/${editingSpace.id}`
      : `/owner/halls/${hallId}/spaces`;

    const method = editingSpace ? "PUT" : "POST";

    try {
      const response = await fetch(`${API}${url}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || "Failed to save space");
      }

      // Refresh spaces
      const spacesRes = await fetch(`${API}/spaces/hall/${hallId}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const spacesData = await spacesRes.json();
      setSpaces(spacesData || []);
      
      setShowSpaceModal(false);
    } catch (error) {
      console.error("Error saving space:", error);
      alert("Failed to save space");
    }
  };

  const deleteSpace = async (id: string) => {
    const token = getToken();

    if (!confirm("Are you sure you want to delete this space? This action cannot be undone.")) return;

    try {
      const response = await fetch(`${API}/owner/spaces/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || "Failed to delete space");
      }

      setSpaces((prev) => prev.filter((s) => s.id !== id));
    } catch (error) {
      console.error("Error deleting space:", error);
      alert("Failed to delete space");
    }
  };

  /* ================= MEDIA UPLOAD ================= */

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    // Validate based on category
    const maxFiles = activeMediaTab === 'VENUE_GENERAL' ? 8 : 
                     activeMediaTab === 'SPACE' ? 5 : 3;
    
    if (files.length > maxFiles) {
      setMediaError(`Maximum ${maxFiles} files allowed`);
      return;
    }

    const maxSize = (activeMediaTab === 'MENU' || activeMediaTab === 'RULES') ? 10 : 5;
    const oversized = files.filter(f => f.size > maxSize * 1024 * 1024);
    if (oversized.length > 0) {
      setMediaError(`Files must be less than ${maxSize}MB`);
      return;
    }

    setSelectedFiles(files);
    setMediaError("");
  };

  const uploadFiles = async () => {
    if (!hallId || selectedFiles.length === 0) return;
    if (activeMediaTab === 'SPACE' && !selectedSpaceForUpload) {
      setMediaError("Please select a space");
      return;
    }

    setUploading(true);
    setMediaError("");

    try {
      for (const file of selectedFiles) {
        const formData = new FormData();
        formData.append('hall_id', hallId);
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

      await loadMedia();
      setSelectedFiles([]);
      setSelectedSpaceForUpload("");
    } catch (error: any) {
      setMediaError(error.message);
    } finally {
      setUploading(false);
    }
  };

  const deleteMedia = async (mediaId: string) => {
    if (!confirm("Delete this item?")) return;
    try {
      const token = getToken();
      const res = await fetch(`${API}/media/${mediaId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (res.ok) {
        await loadMedia();
      }
    } catch (error) {
      console.error("Error deleting media:", error);
    }
  };

  const setCover = async (mediaId: string) => {
    try {
      const token = getToken();
      const res = await fetch(`${API}/media/set-cover/${mediaId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (res.ok) {
        await loadMedia();
      }
    } catch (error) {
      console.error("Error setting cover:", error);
    }
  };

  const getFileIcon = (mediaType: string, fileName?: string) => {
    if (mediaType === 'PDF') return '📄';
    return '🖼️';
  };

  const formatVenueType = (type: string) => {
    return type.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-zinc-50 via-white to-zinc-100 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-[#D4AF37] border-t-transparent"></div>
          <p className="text-zinc-600 mt-4">Loading hall details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-50 via-white to-zinc-100">
      <div className="w-full px-4 sm:px-8 py-10">
        <div className="max-w-7xl mx-auto space-y-8">

          {/* HEADER */}
          <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}>
            <div className={`absolute inset-0 rounded-[34px] opacity-10 blur-md ${goldGlow}`} />
            <div className="relative rounded-[32px] bg-white/75 backdrop-blur-xl border border-white/40 px-6 py-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">
                    {hall.name || "Edit Hall"}
                  </h1>
                  <p className="text-zinc-600 mt-2">
                    Manage hall details, spaces, and media ✨
                  </p>
                </div>
                <button
                  onClick={() => router.push("/owner/halls")}
                  className={`px-6 py-3 rounded-xl font-medium text-black transition-all
                  hover:shadow-lg hover:-translate-y-0.5 ${goldButton}`}
                >
                  ← Back to Halls
                </button>
              </div>
            </div>
          </div>

          {/* Two Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Left Column - Hall Details & Spaces */}
            <div className="lg:col-span-1 space-y-6">
              
              {/* Hall Details Card */}
              <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}>
                <div className={`absolute inset-0 rounded-[34px] opacity-10 blur-md ${goldGlow}`} />
                <div className="relative rounded-[32px] bg-white/80 backdrop-blur-xl border border-white/40 p-6">
                  <h2 className="text-xl font-semibold text-zinc-900 mb-4 flex items-center gap-2">
                    <span>🏛️</span> Hall Details
                  </h2>
                  <div className="space-y-4">
                    <input
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-white outline-none focus:ring-2 focus:ring-[#D4AF37]"
                      placeholder="Hall Name"
                      value={hall.name}
                      onChange={(e) => setHall(h => ({ ...h, name: e.target.value }))}
                    />
                    <input
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-white outline-none focus:ring-2 focus:ring-[#D4AF37]"
                      placeholder="Address"
                      value={hall.address}
                      onChange={(e) => setHall(h => ({ ...h, address: e.target.value }))}
                    />
                    <select
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-white outline-none focus:ring-2 focus:ring-[#D4AF37]"
                      value={hall.type}
                      onChange={(e) => setHall(h => ({ ...h, type: e.target.value as VenueType }))}
                    >
                      <option value="CONVENTION_HALL">Convention Hall</option>
                      <option value="FIVE_STAR_HOTEL">5 Star Hotel</option>
                      <option value="RESORT">Resort</option>
                      <option value="OPEN_GARDEN">Open Garden</option>
                      <option value="BANQUET">Banquet</option>
                    </select>
                    <button
                      onClick={saveHall}
                      className={`w-full px-6 py-3 rounded-xl font-medium text-black transition-all hover:shadow-lg hover:-translate-y-0.5 ${goldButton}`}
                    >
                      Save Hall Changes
                    </button>
                  </div>
                </div>
              </div>

              {/* Spaces Card */}
              <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}>
                <div className={`absolute inset-0 rounded-[34px] opacity-10 blur-md ${goldGlow}`} />
                <div className="relative rounded-[32px] bg-white/80 backdrop-blur-xl border border-white/40 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-semibold text-zinc-900 flex items-center gap-2">
                      <span>📍</span> Spaces
                    </h2>
                    <button
                      onClick={openAddSpace}
                      className={`px-4 py-2 rounded-xl font-medium text-black text-sm transition-all hover:shadow-lg ${goldButton}`}
                    >
                      + Add
                    </button>
                  </div>
                  
                  <div className="space-y-3 max-h-[400px] overflow-y-auto">
                    {spaces.map((space) => (
                      <div key={space.id} className="bg-white rounded-xl border border-zinc-200 p-4">
                        <div className="flex justify-between items-start">
                          <div>
                            <h3 className="font-medium text-zinc-900">{space.name}</h3>
                            <p className="text-xs text-zinc-500 mt-1">Capacity: {space.capacity}</p>
                            {space.booking_amount ? (
                              <p className="text-xs text-emerald-600 mt-1">Min. Booking: ₹{space.booking_amount}</p>
                            ) : null}
                            <span className={`inline-block mt-2 px-2 py-1 rounded-full text-xs ${
                              space.pricing_model === "RENT" ? "bg-blue-100 text-blue-700" : "bg-emerald-100 text-emerald-700"
                            }`}>
                              {space.pricing_model === "RENT" ? "Fixed Rent" : "Per Person"}
                            </span>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => openEditSpace(space)}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            >
                              ✎
                            </button>
                            <button
                              onClick={() => deleteSpace(space.id)}
                              className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                            >
                              🗑️
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                    {spaces.length === 0 && (
                      <p className="text-center text-zinc-500 py-8">No spaces added yet</p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column - Media Management */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Media Tabs */}
              <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-sm`}>
                <div className={`absolute inset-0 rounded-[34px] opacity-10 blur-md ${goldGlow}`} />
                <div className="relative rounded-[32px] bg-white/80 backdrop-blur-xl border border-white/40 p-6">
                  
                  {/* Tab Headers */}
                  <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
                    <button
                      onClick={() => setActiveMediaTab('VENUE_GENERAL')}
                      className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                        activeMediaTab === 'VENUE_GENERAL'
                          ? 'bg-[#D4AF37] text-white'
                          : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                      }`}
                    >
                      🏛️ Venue Photos
                    </button>
                    <button
                      onClick={() => setActiveMediaTab('SPACE')}
                      className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                        activeMediaTab === 'SPACE'
                          ? 'bg-[#D4AF37] text-white'
                          : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                      }`}
                    >
                      📍 Space Photos
                    </button>
                    <button
                      onClick={() => setActiveMediaTab('MENU')}
                      className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                        activeMediaTab === 'MENU'
                          ? 'bg-[#D4AF37] text-white'
                          : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                      }`}
                    >
                      🍽️ Menu
                    </button>
                    <button
                      onClick={() => setActiveMediaTab('RULES')}
                      className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                        activeMediaTab === 'RULES'
                          ? 'bg-[#D4AF37] text-white'
                          : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                      }`}
                    >
                      📋 Rules
                    </button>
                  </div>

                  {/* Error Message */}
                  {mediaError && (
                    <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200">
                      <p className="text-rose-600 text-sm">{mediaError}</p>
                    </div>
                  )}

                  {/* Upload Section */}
                  <div className="mb-8 p-4 bg-zinc-50 rounded-xl">
                    <div className="flex flex-col gap-4">
                      
                      {/* Space selector for SPACE tab */}
                      {activeMediaTab === 'SPACE' && (
                        <select
                          value={selectedSpaceForUpload}
                          onChange={(e) => setSelectedSpaceForUpload(e.target.value)}
                          className="w-full px-4 py-2.5 rounded-xl border border-zinc-200 bg-white"
                        >
                          <option value="">Select a space...</option>
                          {spaces.map((space) => (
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
                            accept={activeMediaTab === 'MENU' || activeMediaTab === 'RULES' ? 'image/*,.pdf' : 'image/*'}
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
                              {file.type.includes('pdf') ? '📄' : '🖼️'} {file.name.slice(0, 15)}...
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
                        {activeMediaTab === 'VENUE_GENERAL' && (
                          <div>
                            <h3 className="text-sm font-semibold text-zinc-900 mb-3">Venue Photos</h3>
                            {!media?.venue_general?.length ? (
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
                        {activeMediaTab === 'SPACE' && (
                          <div>
                            {!media?.spaces || Object.keys(media.spaces).length === 0 ? (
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

                        {/* Menu */}
                        {activeMediaTab === 'MENU' && (
                          <div>
                            <h3 className="text-sm font-semibold text-zinc-900 mb-3">Menu</h3>
                            {!media?.menus?.length ? (
                              <p className="text-center text-zinc-500 py-8">No menu uploaded yet</p>
                            ) : (
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                                {media.menus.map((item) => (
                                  <div key={item.id} className="relative group">
                                    <a
                                      href={item.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="block p-4 bg-zinc-50 rounded-xl border border-zinc-200 hover:border-[#D4AF37] transition-all"
                                    >
                                      <div className="text-3xl mb-2">{getFileIcon(item.media_type, item.file_name)}</div>
                                      <p className="text-xs text-zinc-600 truncate">{item.file_name || 'Menu'}</p>
                                    </a>
                                    <button
                                      onClick={() => deleteMedia(item.id)}
                                      className="absolute -top-2 -right-2 w-6 h-6 bg-rose-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Rules */}
                        {activeMediaTab === 'RULES' && (
                          <div>
                            <h3 className="text-sm font-semibold text-zinc-900 mb-3">Rules & Regulations</h3>
                            {!media?.rules?.length ? (
                              <p className="text-center text-zinc-500 py-8">No rules uploaded yet</p>
                            ) : (
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                                {media.rules.map((item) => (
                                  <div key={item.id} className="relative group">
                                    <a
                                      href={item.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="block p-4 bg-zinc-50 rounded-xl border border-zinc-200 hover:border-[#D4AF37] transition-all"
                                    >
                                      <div className="text-3xl mb-2">{getFileIcon(item.media_type, item.file_name)}</div>
                                      <p className="text-xs text-zinc-600 truncate">{item.file_name || 'Rules'}</p>
                                    </a>
                                    <button
                                      onClick={() => deleteMedia(item.id)}
                                      className="absolute -top-2 -right-2 w-6 h-6 bg-rose-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                ))}
                              </div>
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

          {/* FOOTER */}
          <p className="text-center text-xs text-zinc-500 pt-4">
            Owner Panel • Powered by <span className="font-semibold text-[#D4AF37]">Momentra</span>
          </p>
        </div>
      </div>

      {/* SPACE MODAL */}
      {showSpaceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowSpaceModal(false)}
          />

          <div className="relative w-full max-w-lg animate-in fade-in zoom-in duration-300">
            <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-2xl`}>
              <div className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`} />

              <div className="relative rounded-[32px] bg-white/95 backdrop-blur-xl border border-white/40 overflow-hidden p-6">
                <h3 className="text-xl font-semibold text-zinc-900 mb-4">
                  {editingSpace ? "Edit Space" : "Add New Space"}
                </h3>
                <div className="space-y-4">
                  <input
                    placeholder="Space Name *"
                    value={spaceForm.name}
                    onChange={(e) => setSpaceForm(f => ({ ...f, name: e.target.value }))}
                    className="w-full px-4 py-3 rounded-xl border border-zinc-200"
                  />
                  
                  <input
                    type="number"
                    placeholder="Capacity *"
                    value={spaceForm.capacity}
                    onChange={(e) => setSpaceForm(f => ({ ...f, capacity: e.target.value }))}
                    className="w-full px-4 py-3 rounded-xl border border-zinc-200"
                  />
                  
                  <textarea
                    placeholder="Description (optional)"
                    value={spaceForm.description}
                    onChange={(e) => setSpaceForm(f => ({ ...f, description: e.target.value }))}
                    className="w-full px-4 py-3 rounded-xl border border-zinc-200"
                    rows={3}
                  />
                  
                  <input
                    type="number"
                    placeholder="Area (sq ft) - optional"
                    value={spaceForm.area_sqft}
                    onChange={(e) => setSpaceForm(f => ({ ...f, area_sqft: e.target.value }))}
                    className="w-full px-4 py-3 rounded-xl border border-zinc-200"
                  />
                  
                  {/* NEW: Booking Amount Field */}
                  <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">
                      Minimum Booking Amount (₹) *
                    </label>
                    <input
                      type="number"
                      placeholder="e.g., 5000"
                      value={spaceForm.booking_amount}
                      onChange={(e) => setSpaceForm(f => ({ ...f, booking_amount: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-zinc-200"
                    />
                    <p className="text-xs text-zinc-500 mt-1">Minimum advance payment required to confirm booking</p>
                  </div>

                  <select
                    value={spaceForm.pricing_model}
                    onChange={(e) => setSpaceForm(f => ({ ...f, pricing_model: e.target.value as PricingModel }))}
                    className="w-full px-4 py-3 rounded-xl border border-zinc-200"
                  >
                    <option value="RENT">Fixed Rent</option>
                    <option value="PER_PERSON">Per Person</option>
                  </select>

                  {spaceForm.pricing_model === "RENT" ? (
                    <>
                      <input
                        type="number"
                        placeholder="Half Day Price (₹)"
                        value={spaceForm.price_half_day}
                        onChange={(e) => setSpaceForm(f => ({ ...f, price_half_day: e.target.value }))}
                        className="w-full px-4 py-3 rounded-xl border border-zinc-200"
                      />
                      <input
                        type="number"
                        placeholder="Full Day Price (₹)"
                        value={spaceForm.price_full_day}
                        onChange={(e) => setSpaceForm(f => ({ ...f, price_full_day: e.target.value }))}
                        className="w-full px-4 py-3 rounded-xl border border-zinc-200"
                      />
                    </>
                  ) : (
                    <>
                      <input
                        type="number"
                        placeholder="Veg Price per Person (₹)"
                        value={spaceForm.price_per_person_veg}
                        onChange={(e) => setSpaceForm(f => ({ ...f, price_per_person_veg: e.target.value }))}
                        className="w-full px-4 py-3 rounded-xl border border-zinc-200"
                      />
                      <input
                        type="number"
                        placeholder="Non-Veg Price per Person (₹)"
                        value={spaceForm.price_per_person_nonveg}
                        onChange={(e) => setSpaceForm(f => ({ ...f, price_per_person_nonveg: e.target.value }))}
                        className="w-full px-4 py-3 rounded-xl border border-zinc-200"
                      />
                    </>
                  )}

                  <div className="flex gap-3 pt-4">
                    <button
                      onClick={saveSpace}
                      className={`flex-1 px-6 py-3 rounded-xl font-medium text-black transition-all hover:shadow-lg ${goldButton}`}
                    >
                      {editingSpace ? "Update" : "Create"}
                    </button>
                    <button
                      onClick={() => setShowSpaceModal(false)}
                      className="flex-1 px-6 py-3 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50"
                    >
                      Cancel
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

export default function OwnerHallEditPage() {
  return (
    <Suspense 
      fallback={
        <div className="min-h-screen bg-gradient-to-b from-zinc-50 via-white to-zinc-100 flex items-center justify-center">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-[#D4AF37] border-t-transparent"></div>
            <p className="text-zinc-600 mt-4">Loading...</p>
          </div>
        </div>
      }
    >
      <OwnerHallEditClient />
    </Suspense>
  );
}