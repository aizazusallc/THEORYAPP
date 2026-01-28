import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSettings } from '../../src/contexts/SettingsContext';
import { Dropdown } from 'react-native-element-dropdown';

const LANGUAGES = [
  // EU Languages
  { label: 'English', value: 'en', region: 'EU' },
  { label: 'German', value: 'de', region: 'EU' },
  { label: 'French', value: 'fr', region: 'EU' },
  { label: 'Spanish', value: 'es', region: 'EU' },
  { label: 'Italian', value: 'it', region: 'EU' },
  { label: 'Portuguese', value: 'pt', region: 'EU' },
  { label: 'Dutch', value: 'nl', region: 'EU' },
  { label: 'Polish', value: 'pl', region: 'EU' },
  { label: 'Romanian', value: 'ro', region: 'EU' },
  { label: 'Greek', value: 'el', region: 'EU' },
  { label: 'Czech', value: 'cs', region: 'EU' },
  { label: 'Hungarian', value: 'hu', region: 'EU' },
  { label: 'Swedish', value: 'sv', region: 'EU' },
  { label: 'Danish', value: 'da', region: 'EU' },
  { label: 'Finnish', value: 'fi', region: 'EU' },
  // Asian Languages
  { label: 'Chinese', value: 'zh', region: 'Asia' },
  { label: 'Japanese', value: 'ja', region: 'Asia' },
  { label: 'Korean', value: 'ko', region: 'Asia' },
  { label: 'Hindi', value: 'hi', region: 'Asia' },
  { label: 'Thai', value: 'th', region: 'Asia' },
  { label: 'Vietnamese', value: 'vi', region: 'Asia' },
  { label: 'Indonesian', value: 'id', region: 'Asia' },
  { label: 'Malay', value: 'ms', region: 'Asia' },
  { label: 'Filipino', value: 'tl', region: 'Asia' },
  { label: 'Bengali', value: 'bn', region: 'Asia' },
  { label: 'Tamil', value: 'ta', region: 'Asia' },
  { label: 'Telugu', value: 'te', region: 'Asia' },
  { label: 'Arabic', value: 'ar', region: 'Asia' },
  { label: 'Turkish', value: 'tr', region: 'Asia' },
];

export default function SettingsScreen() {
  const { settings, updateSettings } = useSettings();

  const handleToggleTTS = () => {
    updateSettings({ tts_enabled: !settings.tts_enabled });
  };

  const handleToggleUploadedAudio = () => {
    updateSettings({ uploaded_audio_enabled: !settings.uploaded_audio_enabled });
  };

  const handleToggleAutoPlay = () => {
    updateSettings({ auto_play_audio: !settings.auto_play_audio });
  };

  const handleLanguageChange = (item: { value: string }) => {
    updateSettings({ selected_language: item.value });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Settings</Text>

        <Text style={styles.sectionTitle}>Audio Settings</Text>
        
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="mic" size={24} color="#4F46E5" />
              <View style={styles.settingTextContainer}>
                <Text style={styles.settingTitle}>Text-to-Speech</Text>
                <Text style={styles.settingDescription}>
                  Read questions aloud using device TTS
                </Text>
              </View>
            </View>
            <Switch
              value={settings.tts_enabled}
              onValueChange={handleToggleTTS}
              trackColor={{ false: '#374151', true: '#4F46E5' }}
              thumbColor={settings.tts_enabled ? '#FFFFFF' : '#9CA3AF'}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="musical-notes" size={24} color="#4F46E5" />
              <View style={styles.settingTextContainer}>
                <Text style={styles.settingTitle}>Uploaded Audio</Text>
                <Text style={styles.settingDescription}>
                  Play pre-recorded audio files
                </Text>
              </View>
            </View>
            <Switch
              value={settings.uploaded_audio_enabled}
              onValueChange={handleToggleUploadedAudio}
              trackColor={{ false: '#374151', true: '#4F46E5' }}
              thumbColor={settings.uploaded_audio_enabled ? '#FFFFFF' : '#9CA3AF'}
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="play-circle" size={24} color="#4F46E5" />
              <View style={styles.settingTextContainer}>
                <Text style={styles.settingTitle}>Auto-Play Audio</Text>
                <Text style={styles.settingDescription}>
                  Automatically play audio on question load
                </Text>
              </View>
            </View>
            <Switch
              value={settings.auto_play_audio}
              onValueChange={handleToggleAutoPlay}
              trackColor={{ false: '#374151', true: '#4F46E5' }}
              thumbColor={settings.auto_play_audio ? '#FFFFFF' : '#9CA3AF'}
            />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Language</Text>
        
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="language" size={24} color="#4F46E5" />
              <View style={styles.settingTextContainer}>
                <Text style={styles.settingTitle}>Audio Language</Text>
                <Text style={styles.settingDescription}>
                  Language for TTS and audio playback
                </Text>
              </View>
            </View>
          </View>
          
          <Dropdown
            style={styles.dropdown}
            placeholderStyle={styles.placeholderStyle}
            selectedTextStyle={styles.selectedTextStyle}
            containerStyle={styles.dropdownContainer}
            itemTextStyle={styles.itemTextStyle}
            activeColor="#374151"
            data={LANGUAGES}
            maxHeight={300}
            labelField="label"
            valueField="value"
            placeholder="Select language"
            value={settings.selected_language}
            onChange={handleLanguageChange}
            renderLeftIcon={() => (
              <Ionicons
                name="globe"
                size={20}
                color="#9CA3AF"
                style={styles.dropdownIcon}
              />
            )}
          />
        </View>

        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={24} color="#4F46E5" />
          <Text style={styles.infoText}>
            Text-to-Speech uses your device's built-in speech synthesis. Audio quality may vary by device and language.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  scrollContent: {
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9CA3AF',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  card: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingTextContainer: {
    marginLeft: 12,
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  settingDescription: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#374151',
    marginVertical: 16,
  },
  dropdown: {
    height: 50,
    backgroundColor: '#374151',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginTop: 12,
  },
  dropdownContainer: {
    backgroundColor: '#1F2937',
    borderColor: '#374151',
    borderRadius: 8,
  },
  placeholderStyle: {
    fontSize: 14,
    color: '#6B7280',
  },
  selectedTextStyle: {
    fontSize: 14,
    color: '#FFFFFF',
  },
  itemTextStyle: {
    fontSize: 14,
    color: '#FFFFFF',
  },
  dropdownIcon: {
    marginRight: 8,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#1E3A5F',
    borderRadius: 12,
    padding: 16,
    alignItems: 'flex-start',
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#93C5FD',
    marginLeft: 12,
    lineHeight: 18,
  },
});
