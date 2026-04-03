"use client";

import { useEffect, useState } from "react";
import { MediaService } from "@/services/media";
import { HallMediaResponse, UploadLimits } from "@/types/media";

interface MediaModalProps {
  hallId: string;
  hallName: string;
  onClose: () => void;
}

// Premium theme
const goldBorder = "bg-gradient-to-r from-amber-100 via-[#D4AF37] to-amber-200";
const goldGlow = "bg-gradient-to-r from-amber-200 via-[#D4AF37] to-amber-300";
const goldButton = "bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-black";

export default function MediaModal({ hallId, hallName, onClose }: MediaModalProps) {
  const [media, setMedia] = useState<HallMediaResponse | null>(null);
  const [spaces, setSpaces] = useState<Array<{ id: string; name: string }>>([]);
  const [uploadLimits, setUploadLimits] = useState<UploadLimits | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('VENUE_GENERAL');
  const [selectedSpaceForUpload, setSelectedSpaceForUpload] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [settingCover, setSettingCover] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const API = process.env.NEXT_PUBLIC_API_BASE_URL;

  // Auth headers
  const getAuthHeaders = () => {
    const token = localStorage.getItem("owner_token");
    return {
      'Authorization': `Bearer ${token}`,
    };
  };

  // Fetch spaces for the hall
  const fetchSpaces = async () => {
    try {
      const res = await fetch(`${API}/spaces/hall/${hallId}`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      setSpaces(Array.isArray(data) ? data : data?.spaces || []);
    } catch (error) {
      console.error("Error fetching spaces:", error);
    }
  };

  // Fetch media data
  const fetchMedia = async () => {
    try {
      const res = await fetch(`${API}/media/hall/${hallId}`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setMedia(data);
      }
    } catch (error) {
      console.error("Error fetching media:", error);
    }
  };

  // Fetch upload limits
  const fetchUploadLimits = async () => {
    try {
      const res = await fetch(`${API}/media/limits`);
      if (res.ok) {
        const data = await res.json();
        setUploadLimits(data);
      }
    } catch (error) {
      console.error("Error fetching upload limits:", error);
    }
  };

  // Load all data
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        await Promise.all([
          fetchMedia(),
          fetchSpaces(),
          fetchUploadLimits(),
        ]);
      } catch (error) {
        console.error("Error loading data:", error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [hallId]);

  // Handle file selection
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    // Validate based on category
    const maxFiles = activeCategory === 'VENUE_GENERAL' ? 8 : 
                     activeCategory === 'SPACE' ? 5 : 3;
    
    if (files.length > maxFiles) {
      setError(`Maximum ${maxFiles} files allowed`);
      return;
    }

    const maxSize = (activeCategory === 'MENU' || activeCategory === 'RULES') ? 10 : 5;
    const oversized = files.filter(f => f.size > maxSize * 1024 * 1024);
    if (oversized.length > 0) {
      setError(`Files must be less than ${maxSize}MB`);
      return;
    }

    setSelectedFiles(files);
    setError("");
  };

  // Upload files
  // Fix the uploadFiles function in MediaModal.tsx
const uploadFiles = async () => {
  if (selectedFiles.length === 0) return;
  if (activeCategory === 'SPACE' && !selectedSpaceForUpload) {
    setError("Please select a space");
    return;
  }

  setUploading(true);
  setError("");

  try {
    for (const file of selectedFiles) {
      const formData = new FormData();
      formData.append('hall_id', hallId);
      formData.append('category', activeCategory);
      formData.append('file', file);
      if (activeCategory === 'SPACE') {
        formData.append('space_id', selectedSpaceForUpload);
      }

      // Log the form data for debugging
      console.log("Uploading file:", file.name);
      console.log("Category:", activeCategory);
      console.log("Hall ID:", hallId);
      if (activeCategory === 'SPACE') console.log("Space ID:", selectedSpaceForUpload);

      const res = await fetch(`${API}/media/upload`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${localStorage.getItem('owner_token')}` 
          // DON'T set Content-Type here - let browser set it with boundary
        },
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json();
        console.error("Upload error response:", errorData);
        throw new Error(errorData.detail || "Upload failed");
      }

      const result = await res.json();
      console.log("Upload successful:", result);
    }

    // Refresh media
    await fetchMedia();
    setSelectedFiles([]);
    setSelectedSpaceForUpload("");
  } catch (error: any) {
    console.error("Upload error:", error);
    setError(error.message);
  } finally {
    setUploading(false);
  }
};

  // Set cover image
  const setCover = async (mediaId: string) => {
    setSettingCover(true);
    try {
      const res = await fetch(`${API}/media/set-cover/${mediaId}`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      
      if (res.ok) {
        await fetchMedia();
      }
    } catch (error) {
      console.error("Error setting cover:", error);
    } finally {
      setSettingCover(false);
    }
  };

  // Delete media
  const deleteMedia = async (mediaId: string) => {
    if (!confirm("Delete this item?")) return;
    try {
      const res = await fetch(`${API}/media/${mediaId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      
      if (res.ok) {
        await fetchMedia();
      }
    } catch (error) {
      console.error("Error deleting media:", error);
    }
  };

  // Get file icon
  const getFileIcon = (mediaType: string, fileName?: string) => {
    if (mediaType === 'PDF') return '📄';
    return '🖼️';
  };

  const categories = [
    { id: 'VENUE_GENERAL', label: '🏛️ Venue Photos', icon: '🏛️' },
    { id: 'SPACE', label: '📍 Space Photos', icon: '📍' },
    { id: 'MENU', label: '🍽️ Menu', icon: '🍽️' },
    { id: 'RULES', label: '📋 Rules', icon: '📋' },
  ];

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
        <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
        <div className="relative bg-white rounded-2xl p-8">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-[#D4AF37] border-t-transparent"></div>
            <p className="text-zinc-600 mt-4">Loading media...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-6xl animate-in fade-in zoom-in duration-300">
        <div className={`relative rounded-[34px] p-[2px] ${goldBorder} shadow-2xl`}>
          <div className={`absolute inset-0 rounded-[34px] opacity-[0.08] blur-md ${goldGlow}`} />
          <div className="relative rounded-[32px] bg-white/95 backdrop-blur-xl border border-white/40 overflow-hidden max-h-[90vh] overflow-y-auto">
            
            {/* Header */}
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-zinc-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-zinc-500 uppercase tracking-wider">Media Manager</p>
                  <h2 className="text-xl font-semibold text-zinc-900 mt-1">{hallName}</h2>
                </div>
                <button
                  onClick={onClose}
                  className="w-10 h-10 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 transition flex items-center justify-center text-xl"
                >
                  ✕
                </button>
              </div>

              {/* Category Tabs */}
              <div className="flex gap-2 mt-4 overflow-x-auto pb-2">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => {
                      setActiveCategory(cat.id);
                      setSelectedFiles([]);
                      setError("");
                    }}
                    className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                      activeCategory === cat.id
                        ? 'bg-[#D4AF37] text-white'
                        : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                    }`}
                  >
                    {cat.icon} {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Body */}
            <div className="p-6 space-y-8">
              {error && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200">
                  <p className="text-rose-600 text-sm">{error}</p>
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
                      Upload {categories.find(c => c.id === activeCategory)?.label}
                    </p>
                    {uploadLimits && (
                      <p className="text-xs text-zinc-500 mt-1">
                        Max {activeCategory === 'VENUE_GENERAL' ? '8' :
                              activeCategory === 'SPACE' ? '5 per space' : '3'} files • 
                        Max {activeCategory === 'MENU' || activeCategory === 'RULES' ? '10MB' : '5MB'} each
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  {/* Space selector for SPACE category */}
                  {activeCategory === 'SPACE' && spaces.length > 0 && (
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
                        accept={activeCategory === 'MENU' || activeCategory === 'RULES' ? 'image/*,.pdf' : 'image/*'}
                        className="hidden"
                        onChange={handleFileSelect}
                      />
                    </label>
                    
                    {selectedFiles.length > 0 && (
                      <button
                        onClick={uploadFiles}
                        disabled={uploading || (activeCategory === 'SPACE' && !selectedSpaceForUpload)}
                        className={`px-6 py-3 rounded-xl font-medium text-black transition-all hover:shadow-lg disabled:opacity-50 ${goldButton}`}
                      >
                        {uploading ? '⏳ Uploading...' : '⬆️ Upload'}
                      </button>
                    )}
                  </div>

                  {/* Selected files preview */}
                  {selectedFiles.length > 0 && (
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 mt-4">
                      {selectedFiles.map((file, idx) => (
                        <div key={idx} className="text-xs text-zinc-600 truncate p-2 bg-white rounded-lg border">
                          {file.name.slice(0, 15)}...
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Media Display */}
              <div className="space-y-6">
                
                {/* Venue General */}
                {activeCategory === 'VENUE_GENERAL' && media?.venue_general && (
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900 mb-3">Venue Photos</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      {media.venue_general.map((item) => (
                        <div key={item.id} className="relative group">
                          <div className={`relative rounded-xl border-2 overflow-hidden ${
                            item.is_cover ? 'border-[#D4AF37]' : 'border-transparent'
                          }`}>
                            <img src={item.url} alt="" className="w-full h-32 object-cover" />
                            {item.is_cover && (
                              <div className="absolute top-2 left-2 px-2 py-1 bg-[#D4AF37] text-white text-xs rounded-full">
                                ★ Cover
                              </div>
                            )}
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                              {!item.is_cover && (
                                <button
                                  onClick={() => setCover(item.id)}
                                  disabled={settingCover}
                                  className="w-8 h-8 bg-white rounded-full hover:bg-[#D4AF37] hover:text-white"
                                >
                                  ★
                                </button>
                              )}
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
                )}

                {/* Space Photos */}
                {activeCategory === 'SPACE' && media?.spaces && Object.keys(media.spaces).length > 0 && (
                  <div>
                    {Object.values(media.spaces).map((spaceMedia) => (
                      <div key={spaceMedia.space_id} className="mb-6">
                        <h4 className="text-sm font-medium text-zinc-700 mb-2">{spaceMedia.space_name}</h4>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                          {spaceMedia.images.map((item) => (
                            <div key={item.id} className="relative group">
                              <div className="rounded-xl border-2 border-transparent overflow-hidden">
                                <img src={item.url} alt="" className="w-full h-32 object-cover" />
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
                    ))}
                  </div>
                )}

                {/* Menu & Rules */}
                {(activeCategory === 'MENU' || activeCategory === 'RULES') && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {media?.[activeCategory === 'MENU' ? 'menus' : 'rules']?.map((item) => (
                      <div key={item.id} className="relative group">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block p-4 bg-zinc-50 rounded-xl border border-zinc-200 hover:border-[#D4AF37] transition-all"
                        >
                          <div className="text-3xl mb-2">{getFileIcon(item.media_type, item.file_name)}</div>
                          <p className="text-xs text-zinc-600 truncate">{item.file_name || activeCategory}</p>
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

                {/* Empty states */}
                {activeCategory === 'VENUE_GENERAL' && (!media?.venue_general?.length) && (
                  <p className="text-center text-zinc-500 py-8">No venue photos yet</p>
                )}
                {activeCategory === 'SPACE' && (!media?.spaces || Object.keys(media.spaces).length === 0) && (
                  <p className="text-center text-zinc-500 py-8">No space photos yet</p>
                )}
                {activeCategory === 'MENU' && (!media?.menus?.length) && (
                  <p className="text-center text-zinc-500 py-8">No menu uploaded yet</p>
                )}
                {activeCategory === 'RULES' && (!media?.rules?.length) && (
                  <p className="text-center text-zinc-500 py-8">No rules uploaded yet</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}