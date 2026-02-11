import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { usePreferencesStore } from '../../src/store/preferencesStore';

export default function AppearanceScreen() {
  const router = useRouter();
  const { preferences, updatePreferences } = usePreferencesStore();

  const handleDarkModeToggle = async (value: boolean) => {
    await updatePreferences({ dark_mode: value });
  };

  const handleLargeTextToggle = async (value: boolean) => {
    await updatePreferences({ large_text: value });
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Appearance',
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
              <Ionicons name="arrow-back" size={24} color="#007AFF" />
            </TouchableOpacity>
          ),
        }}
      />

      <View style={styles.content}>
        {/* Dark Mode */}
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <View style={[styles.iconBox, { backgroundColor: '#5856D615' }]}>
              <Ionicons name="moon" size={22} color="#5856D6" />
            </View>
            <View>
              <Text style={styles.settingTitle}>Dark Mode</Text>
              <Text style={styles.settingSubtitle}>
                Reduce eye strain in low light
              </Text>
            </View>
          </View>
          <Switch
            value={preferences?.dark_mode || false}
            onValueChange={handleDarkModeToggle}
            trackColor={{ false: '#E5E5EA', true: '#5856D6' }}
            thumbColor="#FFF"
          />
        </View>

        {/* Large Text */}
        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <View style={[styles.iconBox, { backgroundColor: '#FF950015' }]}>
              <Ionicons name="text" size={22} color="#FF9500" />
            </View>
            <View>
              <Text style={styles.settingTitle}>Large Text</Text>
              <Text style={styles.settingSubtitle}>
                Increase text size for better readability
              </Text>
            </View>
          </View>
          <Switch
            value={preferences?.large_text || false}
            onValueChange={handleLargeTextToggle}
            trackColor={{ false: '#E5E5EA', true: '#FF9500' }}
            thumbColor="#FFF"
          />
        </View>

        <View style={styles.infoBox}>
          <Ionicons name="information-circle" size={20} color="#007AFF" />
          <Text style={styles.infoText}>
            Note: These settings are saved to your account and will sync across devices.
          </Text>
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
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 16,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 2,
  },
  settingSubtitle: {
    fontSize: 13,
    color: '#666',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#E3F2FD',
    padding: 12,
    borderRadius: 12,
    gap: 12,
    marginTop: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#1565C0',
    lineHeight: 18,
  },
});
