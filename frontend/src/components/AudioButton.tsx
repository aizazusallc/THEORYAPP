import React, { useState, useEffect } from 'react';
import { TouchableOpacity, StyleSheet, ActivityIndicator, View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { audioService } from '../services/audioService';
import { usePreferencesStore } from '../store/preferencesStore';

interface AudioButtonProps {
  entityType: 'question' | 'option' | 'explanation';
  entityId: string;
  size?: number;
  color?: string;
  showAlways?: boolean; // Show button even if no audio (disabled state)
}

export const AudioButton: React.FC<AudioButtonProps> = ({
  entityType,
  entityId,
  size = 24,
  color = '#007AFF',
  showAlways = true,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  
  // Get current language from preferences store to trigger re-check when it changes
  const { preferences } = usePreferencesStore();

  useEffect(() => {
    checkAvailability();
  }, [entityType, entityId, preferences?.audio_language_code]);

  const checkAvailability = async () => {
    const available = await audioService.isAudioAvailableForCurrentLanguage(entityType, entityId);
    setIsAvailable(available);
  };

  const handlePress = async () => {
    if (!isAvailable) return;
    
    if (isPlaying) {
      await audioService.stopAudio();
      setIsPlaying(false);
      return;
    }

    setIsLoading(true);
    const success = await audioService.playAudio(entityType, entityId);
    setIsLoading(false);
    
    if (success) {
      setIsPlaying(true);
      // Auto-reset after playback (approximate)
      setTimeout(() => setIsPlaying(false), 10000);
    }
  };

  // Don't render if not available and showAlways is false
  if (isAvailable === false && !showAlways) {
    return null;
  }

  // Show loading while checking availability
  if (isAvailable === null) {
    return (
      <View style={[styles.button, styles.buttonDisabled]}>
        <Ionicons name="volume-high" size={size} color="#C7C7CC" />
      </View>
    );
  }

  const isDisabled = !isAvailable;

  return (
    <TouchableOpacity
      style={[styles.button, isDisabled && styles.buttonDisabled]}
      onPress={handlePress}
      disabled={isLoading || isDisabled}
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <Ionicons
          name={isPlaying ? 'stop-circle' : 'volume-high'}
          size={size}
          color={isDisabled ? '#C7C7CC' : color}
        />
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    backgroundColor: 'rgba(199, 199, 204, 0.2)',
  },
});
