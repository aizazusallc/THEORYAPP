import { Audio } from 'expo-av';
import { api } from './api';
import { storage } from '../utils/storage';

class AudioService {
  private sound: Audio.Sound | null = null;
  private playbackRate: number = 1.0;

  async setPlaybackRate(rate: number) {
    this.playbackRate = rate;
    if (this.sound) {
      await this.sound.setRateAsync(rate, true);
    }
  }

  async getAudioLanguage(): Promise<string> {
    const prefs = await storage.getItem('preferences');
    if (prefs) {
      const parsed = JSON.parse(prefs);
      return parsed.audio_language_code || 'en';
    }
    return 'en';
  }

  async playAudio(entityType: string, entityId: string): Promise<boolean> {
    try {
      await this.stopAudio();
      
      const languageCode = await this.getAudioLanguage();
      
      const response = await api.get(`/audio/${entityType}/${entityId}`, {
        params: { language_code: languageCode }
      });
      
      const { audio_base64 } = response.data;
      
      if (!audio_base64) {
        return false;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });

      const { sound } = await Audio.Sound.createAsync(
        { uri: `data:audio/mp3;base64,${audio_base64}` },
        { shouldPlay: true, rate: this.playbackRate }
      );

      this.sound = sound;

      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          this.stopAudio();
        }
      });

      return true;
    } catch (error) {
      console.log('Audio not available:', error);
      return false;
    }
  }

  async stopAudio() {
    if (this.sound) {
      try {
        await this.sound.stopAsync();
        await this.sound.unloadAsync();
      } catch (e) {
        // Ignore errors during cleanup
      }
      this.sound = null;
    }
  }

  async checkAudioAvailable(entityType: string, entityId: string): Promise<string[]> {
    try {
      const response = await api.get(`/audio/available/${entityType}/${entityId}`);
      return response.data.languages || [];
    } catch (error) {
      return [];
    }
  }

  async isAudioAvailableForCurrentLanguage(entityType: string, entityId: string): Promise<boolean> {
    try {
      const availableLanguages = await this.checkAudioAvailable(entityType, entityId);
      const currentLanguage = await this.getAudioLanguage();
      return availableLanguages.includes(currentLanguage);
    } catch (error) {
      return false;
    }
  }
}

export const audioService = new AudioService();
