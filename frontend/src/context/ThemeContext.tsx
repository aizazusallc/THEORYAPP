import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface ThemeContextType {
  isDarkMode: boolean;
  isLargeText: boolean;
  toggleDarkMode: () => void;
  toggleLargeText: () => void;
  setDarkMode: (value: boolean) => void;
  setLargeText: (value: boolean) => void;
  colors: typeof lightColors;
  fontSize: typeof normalFontSize;
}

const lightColors = {
  background: '#F8F9FA',
  card: '#FFFFFF',
  text: '#1C1C1E',
  textSecondary: '#666666',
  primary: '#007AFF',
  border: '#E5E5EA',
  success: '#34C759',
  warning: '#FF9500',
  error: '#FF3B30',
};

const darkColors = {
  background: '#000000',
  card: '#1C1C1E',
  text: '#FFFFFF',
  textSecondary: '#8E8E93',
  primary: '#0A84FF',
  border: '#38383A',
  success: '#32D74B',
  warning: '#FF9F0A',
  error: '#FF453A',
};

const normalFontSize = {
  xs: 11,
  sm: 13,
  base: 15,
  lg: 17,
  xl: 20,
  '2xl': 24,
  '3xl': 28,
};

const largeFontSize = {
  xs: 14,
  sm: 16,
  base: 18,
  lg: 20,
  xl: 24,
  '2xl': 28,
  '3xl': 34,
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemColorScheme = useColorScheme();
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isLargeText, setIsLargeText] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      const darkMode = await AsyncStorage.getItem('darkMode');
      const largeText = await AsyncStorage.getItem('largeText');
      
      if (darkMode !== null) {
        setIsDarkMode(darkMode === 'true');
      }
      if (largeText !== null) {
        setIsLargeText(largeText === 'true');
      }
    } catch (error) {
      console.error('Failed to load theme preferences:', error);
    } finally {
      setIsLoaded(true);
    }
  };

  const toggleDarkMode = async () => {
    const newValue = !isDarkMode;
    setIsDarkMode(newValue);
    await AsyncStorage.setItem('darkMode', String(newValue));
  };

  const toggleLargeText = async () => {
    const newValue = !isLargeText;
    setIsLargeText(newValue);
    await AsyncStorage.setItem('largeText', String(newValue));
  };

  const setDarkModeValue = async (value: boolean) => {
    setIsDarkMode(value);
    await AsyncStorage.setItem('darkMode', String(value));
  };

  const setLargeTextValue = async (value: boolean) => {
    setIsLargeText(value);
    await AsyncStorage.setItem('largeText', String(value));
  };

  const colors = isDarkMode ? darkColors : lightColors;
  const fontSize = isLargeText ? largeFontSize : normalFontSize;

  return (
    <ThemeContext.Provider
      value={{
        isDarkMode,
        isLargeText,
        toggleDarkMode,
        toggleLargeText,
        setDarkMode: setDarkModeValue,
        setLargeText: setLargeTextValue,
        colors,
        fontSize,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

export { lightColors, darkColors, normalFontSize, largeFontSize };
