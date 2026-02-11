import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/context/ThemeContext';

export default function AppearanceScreen() {
  const router = useRouter();
  const { isDarkMode, isLargeText, setDarkMode, setLargeText, colors, fontSize } = useTheme();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
      <View style={styles.content}>
        {/* Dark Mode */}
        <View style={[styles.settingItem, { backgroundColor: colors.card }]}>
          <View style={styles.settingInfo}>
            <View style={[styles.iconBox, { backgroundColor: '#5856D615' }]}>
              <Ionicons name="moon" size={22} color="#5856D6" />
            </View>
            <View style={styles.textContainer}>
              <Text style={[styles.settingTitle, { color: colors.text, fontSize: fontSize.lg }]}>
                Dark Mode
              </Text>
              <Text style={[styles.settingSubtitle, { color: colors.textSecondary, fontSize: fontSize.sm }]}>
                {isDarkMode ? 'Currently enabled' : 'Reduce eye strain in low light'}
              </Text>
            </View>
          </View>
          <Switch
            value={isDarkMode}
            onValueChange={setDarkMode}
            trackColor={{ false: '#E5E5EA', true: '#5856D6' }}
            thumbColor="#FFF"
          />
        </View>

        {/* Large Text */}
        <View style={[styles.settingItem, { backgroundColor: colors.card }]}>
          <View style={styles.settingInfo}>
            <View style={[styles.iconBox, { backgroundColor: '#FF950015' }]}>
              <Ionicons name="text" size={22} color="#FF9500" />
            </View>
            <View style={styles.textContainer}>
              <Text style={[styles.settingTitle, { color: colors.text, fontSize: fontSize.lg }]}>
                Large Text
              </Text>
              <Text style={[styles.settingSubtitle, { color: colors.textSecondary, fontSize: fontSize.sm }]}>
                {isLargeText ? 'Currently enabled' : 'Increase text size for better readability'}
              </Text>
            </View>
          </View>
          <Switch
            value={isLargeText}
            onValueChange={setLargeText}
            trackColor={{ false: '#E5E5EA', true: '#FF9500' }}
            thumbColor="#FFF"
          />
        </View>

        {/* Info Box */}
        <View style={[styles.infoBox, { backgroundColor: isDarkMode ? '#1E3A5F' : '#E3F2FD' }]}>
          <Ionicons name="information-circle" size={20} color={isDarkMode ? '#64B5F6' : '#007AFF'} />
          <Text style={[styles.infoText, { color: isDarkMode ? '#64B5F6' : '#1565C0', fontSize: fontSize.sm }]}>
            Settings are saved locally and apply immediately.
          </Text>
        </View>

        {/* Preview */}
        <View style={[styles.previewContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.previewTitle, { color: colors.text, fontSize: fontSize.lg }]}>
            Preview
          </Text>
          <View style={[styles.previewBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={[styles.previewText, { color: colors.text, fontSize: fontSize.base }]}>
              This is how your text will look with the current settings.
            </Text>
            <Text style={[styles.previewTextSmall, { color: colors.textSecondary, fontSize: fontSize.sm }]}>
              Questions and answers will be displayed in this style.
            </Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  textContainer: {
    flex: 1,
  },
  settingTitle: {
    fontWeight: '600',
    marginBottom: 2,
  },
  settingSubtitle: {
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 12,
    gap: 12,
    marginTop: 8,
    marginBottom: 24,
  },
  infoText: {
    flex: 1,
    lineHeight: 18,
  },
  previewContainer: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  previewTitle: {
    fontWeight: '600',
    marginBottom: 12,
  },
  previewBox: {
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  previewText: {
    marginBottom: 8,
    lineHeight: 22,
  },
  previewTextSmall: {
    lineHeight: 18,
  },
});
