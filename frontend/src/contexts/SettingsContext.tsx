import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../services/api';

interface Settings {
  tts_enabled: boolean;
  uploaded_audio_enabled: boolean;
  selected_language: string;
  auto_play_audio: boolean;
}

interface SettingsContextType {
  settings: Settings;
  updateSettings: (newSettings: Partial<Settings>) => Promise<void>;
  isLoading: boolean;
}

const defaultSettings: Settings = {
  tts_enabled: true,
  uploaded_audio_enabled: true,
  selected_language: 'en',
  auto_play_audio: false,
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      // First try to load from local storage
      const localSettings = await AsyncStorage.getItem('user_settings');
      if (localSettings) {
        setSettings(JSON.parse(localSettings));
      }
      
      // Then try to fetch from API
      try {
        const response = await api.get('/settings');
        const apiSettings = response.data;
        setSettings(apiSettings);
        await AsyncStorage.setItem('user_settings', JSON.stringify(apiSettings));
      } catch (error) {
        // If API fails, use local settings
        console.log('Using local settings');
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const updateSettings = async (newSettings: Partial<Settings>) => {
    const updatedSettings = { ...settings, ...newSettings };
    setSettings(updatedSettings);
    
    // Save to local storage immediately
    await AsyncStorage.setItem('user_settings', JSON.stringify(updatedSettings));
    
    // Try to sync with API
    try {
      await api.put('/settings', updatedSettings);
    } catch (error) {
      console.log('Failed to sync settings with server');
    }
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, isLoading }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};
