import { create } from 'zustand';
import { api } from '../services/api';
import { storage } from '../utils/storage';

export interface UserPreferences {
  user_id: string;
  audio_language_code: string;
  dark_mode: boolean;
  large_text: boolean;
  audio_speed: number;
  updated_at: string;
}

export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'ga', name: 'Irish', native: 'Gaeilge' },
  { code: 'pl', name: 'Polish', native: 'Polski' },
  { code: 'lt', name: 'Lithuanian', native: 'Lietuvių' },
  { code: 'pt', name: 'Portuguese', native: 'Português' },
  { code: 'es', name: 'Spanish', native: 'Español' },
  { code: 'fr', name: 'French', native: 'Français' },
  { code: 'de', name: 'German', native: 'Deutsch' },
  { code: 'it', name: 'Italian', native: 'Italiano' },
  { code: 'ro', name: 'Romanian', native: 'Română' },
  { code: 'ru', name: 'Russian', native: 'Русский' },
  { code: 'uk', name: 'Ukrainian', native: 'Українська' },
  { code: 'ar', name: 'Arabic', native: 'العربية' },
  { code: 'ur', name: 'Urdu', native: 'اردو' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা' },
  { code: 'zh', name: 'Chinese', native: '中文' },
  { code: 'ja', name: 'Japanese', native: '日本語' },
  { code: 'ko', name: 'Korean', native: '한국어' },
  { code: 'vi', name: 'Vietnamese', native: 'Tiếng Việt' },
  { code: 'th', name: 'Thai', native: 'ไทย' },
  { code: 'tl', name: 'Filipino', native: 'Filipino' },
  { code: 'sw', name: 'Swahili', native: 'Kiswahili' },
  { code: 'yo', name: 'Yoruba', native: 'Yorùbá' },
  { code: 'ha', name: 'Hausa', native: 'Hausa' },
];

interface PreferencesState {
  preferences: UserPreferences | null;
  isLoading: boolean;
  loadPreferences: () => Promise<void>;
  updatePreferences: (updates: Partial<UserPreferences>) => Promise<void>;
  setAudioLanguage: (code: string) => Promise<void>;
}

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  preferences: null,
  isLoading: true,

  loadPreferences: async () => {
    try {
      // Try to load from local storage first for instant load
      const stored = await storage.getItem('preferences');
      if (stored) {
        const localPrefs = JSON.parse(stored);
        set({ preferences: localPrefs, isLoading: false });
        
        // Sync with server in background without overwriting local immediately
        try {
          const response = await api.get('/preferences');
          const serverPrefs = response.data;
          
          // Only update if server has newer data (based on updated_at timestamp)
          if (serverPrefs.updated_at && localPrefs.updated_at) {
            const serverDate = new Date(serverPrefs.updated_at);
            const localDate = new Date(localPrefs.updated_at);
            
            if (serverDate > localDate) {
              // Server is newer, use server data
              await storage.setItem('preferences', JSON.stringify(serverPrefs));
              set({ preferences: serverPrefs });
            } else {
              // Local is newer or same, keep local and update server
              await api.patch('/preferences', localPrefs);
            }
          } else {
            // No timestamp comparison possible, keep local
            await api.patch('/preferences', localPrefs);
          }
        } catch (error) {
          console.log('Could not sync with server, using local preferences');
        }
      } else {
        // No local storage, fetch from server
        const response = await api.get('/preferences');
        const prefs = response.data;
        await storage.setItem('preferences', JSON.stringify(prefs));
        set({ preferences: prefs, isLoading: false });
      }
    } catch (error) {
      console.error('Failed to load preferences:', error);
      set({ isLoading: false });
    }
  },

  updatePreferences: async (updates: Partial<UserPreferences>) => {
    try {
      const response = await api.patch('/preferences', updates);
      const prefs = response.data;
      await storage.setItem('preferences', JSON.stringify(prefs));
      set({ preferences: prefs });
    } catch (error) {
      console.error('Failed to update preferences:', error);
    }
  },

  setAudioLanguage: async (code: string) => {
    const { updatePreferences } = get();
    await updatePreferences({ audio_language_code: code });
  },
}));
