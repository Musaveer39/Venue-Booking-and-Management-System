// services/media.ts
import { HallMediaResponse, UploadLimits, MediaItem } from '@/types/media';

const API = process.env.NEXT_PUBLIC_API_BASE_URL;

export class MediaService {
  private static getAuthHeaders() {
    const token = localStorage.getItem("owner_token");
    return {
      'Authorization': `Bearer ${token}`,
    };
  }

  static async getUploadLimits(): Promise<UploadLimits> {
    const res = await fetch(`${API}/media/limits`);
    if (!res.ok) throw new Error('Failed to fetch upload limits');
    return res.json();
  }

  static async getHallMedia(hallId: string): Promise<HallMediaResponse> {
    const res = await fetch(`${API}/media/hall/${hallId}`, {
      headers: this.getAuthHeaders(),
    });
    
    if (res.status === 401) {
      localStorage.removeItem("owner_token");
      localStorage.removeItem("owner_id");
      window.location.href = '/owner';
      throw new Error('Unauthorized');
    }
    
    if (!res.ok) throw new Error('Failed to fetch media');
    return res.json();
  }

  static async uploadMedia(
    hallId: string,
    category: string,
    file: File,
    spaceId?: string
  ): Promise<{ media_id: string; url: string }> {
    const formData = new FormData();
    formData.append('hall_id', hallId);
    formData.append('category', category);
    formData.append('file', file);
    if (spaceId) formData.append('space_id', spaceId);

    const res = await fetch(`${API}/media/upload`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: formData,
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.detail || 'Upload failed');
    }

    return res.json();
  }

  static async setCover(mediaId: string): Promise<void> {
    const res = await fetch(`${API}/media/set-cover/${mediaId}`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.detail || 'Failed to set cover');
    }
  }

  static async deleteMedia(mediaId: string): Promise<void> {
    const res = await fetch(`${API}/media/${mediaId}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders(),
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.detail || 'Delete failed');
    }
  }

  static async getSpaceMedia(spaceId: string): Promise<MediaItem[]> {
    const res = await fetch(`${API}/media/space/${spaceId}`, {
      headers: this.getAuthHeaders(),
    });

    if (!res.ok) throw new Error('Failed to fetch space media');
    return res.json();
  }
}