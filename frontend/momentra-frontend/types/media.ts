// types/media.ts
export type MediaType = 'IMAGE' | 'PDF';
export type MediaCategory = 'VENUE_GENERAL' | 'SPACE' | 'MENU' | 'RULES';

export interface MediaItem {
  id: string;
  url: string;
  file_name?: string;
  media_type: MediaType;
  category: MediaCategory;
  is_cover: boolean;
  display_order: number;
  space_id?: string;
  created_at?: string;
}

export interface SpaceMedia {
  space_id: string;
  space_name: string;
  images: MediaItem[];
}

export interface HallMediaResponse {
  venue_general: MediaItem[];
  spaces: Record<string, SpaceMedia>;
  menus: MediaItem[];
  rules: MediaItem[];
}

export interface UploadLimits {
  venue_general: {
    max_files: number;
    max_size_mb: number;
    formats: string[];
  };
  space: {
    max_files_per_space: number;
    max_size_mb: number;
    formats: string[];
  };
  menu: {
    max_files: number;
    max_size_mb: number;
    formats: string[];
  };
  rules: {
    max_files: number;
    max_size_mb: number;
    formats: string[];
  };
}