import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { usePreferencesStore } from '../../src/store/preferencesStore';

const SPEED_OPTIONS = [
  { value: 0.75, label: '0.75x', description: 'Slower' },
  { value: 1.0, label: '1x', description: 'Normal' },
  { value: 1.25, label: '1.25x', description: 'Faster' },
  { value: 1.5, label: '1.5x', description: 'Fast' },
];

export default function AudioSpeedScreen() {
  const router = useRouter();
  const { preferences, updatePreferences } = usePreferencesStore();

  const handleSelectSpeed = async (speed: number) => {
    await updatePreferences({ audio_speed: speed });
    router.back();
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Audio Speed',
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
              <Ionicons name="arrow-back" size={24} color="#007AFF" />
            </TouchableOpacity>
          ),
        }}
      />

      <View style={styles.content}>
        <Text style={styles.description}>
          Adjust the playback speed of audio narration
        </Text>

        <View style={styles.optionsContainer}>
          {SPEED_OPTIONS.map((option) => {
            const isSelected = preferences?.audio_speed === option.value;
            return (
              <TouchableOpacity
                key={option.value}
                style={[styles.option, isSelected && styles.optionSelected]}
                onPress={() => handleSelectSpeed(option.value)}
              >
                <View style={[styles.speedBadge, isSelected && styles.speedBadgeSelected]}>
                  <Text style={[styles.speedLabel, isSelected && styles.speedLabelSelected]}>
                    {option.label}
                  </Text>
                </View>
                <Text style={styles.speedDescription}>{option.description}</Text>
                {isSelected && (
                  <View style={styles.checkmark}>
                    <Ionicons name="checkmark" size={20} color="#FFF" />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  headerBtn: {
    padding: 8,
  },
  content: {
    padding: 16,
  },
  description: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
  },
  optionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  option: {
    width: '48%',
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionSelected: {
    borderColor: '#007AFF',
    backgroundColor: '#E3F2FD',
  },
  speedBadge: {
    backgroundColor: '#F2F2F7',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  speedBadgeSelected: {
    backgroundColor: '#007AFF',
  },
  speedLabel: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  speedLabelSelected: {
    color: '#FFF',
  },
  speedDescription: {
    fontSize: 14,
    color: '#666',
  },
  checkmark: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
