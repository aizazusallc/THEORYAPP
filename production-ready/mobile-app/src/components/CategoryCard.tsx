import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Category } from '../types';

interface CategoryCardProps {
  category: Category;
  onPress: () => void;
  questionCount?: number;
  completedCount?: number;
}

const getModeConfig = (mode: string) => {
  switch (mode) {
    case 'practice':
      return { label: 'Practice', color: '#34C759', icon: 'book-outline' };
    case 'test':
      return { label: 'Test', color: '#FF9500', icon: 'timer-outline' };
    case 'official':
      return { label: 'Official', color: '#FF3B30', icon: 'ribbon-outline' };
    default:
      return { label: 'Practice', color: '#34C759', icon: 'book-outline' };
  }
};

const getIconName = (iconName: string | null): keyof typeof Ionicons.glyphMap => {
  const iconMap: Record<string, keyof typeof Ionicons.glyphMap> = {
    'car': 'car-outline',
    'sign-post': 'navigate-outline',
    'shield-check': 'shield-checkmark-outline',
    'clock': 'time-outline',
    'certificate': 'ribbon-outline',
  };
  return iconMap[iconName || ''] || 'help-circle-outline';
};

export const CategoryCard: React.FC<CategoryCardProps> = ({
  category,
  onPress,
  questionCount = 0,
  completedCount = 0,
}) => {
  const modeConfig = getModeConfig(category.mode);
  const progress = questionCount > 0 ? (completedCount / questionCount) * 100 : 0;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.iconContainer, { backgroundColor: `${modeConfig.color}15` }]}>
        <Ionicons
          name={getIconName(category.icon)}
          size={28}
          color={modeConfig.color}
        />
      </View>

      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={1}>
            {category.name}
          </Text>
          <View style={[styles.modeBadge, { backgroundColor: modeConfig.color }]}>
            <Text style={styles.modeText}>{modeConfig.label}</Text>
          </View>
        </View>

        {category.description && (
          <Text style={styles.description} numberOfLines={2}>
            {category.description}
          </Text>
        )}

        <View style={styles.footer}>
          {category.time_limit_minutes && (
            <View style={styles.infoItem}>
              <Ionicons name="time-outline" size={14} color="#666" />
              <Text style={styles.infoText}>{category.time_limit_minutes} min</Text>
            </View>
          )}
          {category.pass_percentage && (
            <View style={styles.infoItem}>
              <Ionicons name="checkmark-circle-outline" size={14} color="#666" />
              <Text style={styles.infoText}>{category.pass_percentage}% to pass</Text>
            </View>
          )}
        </View>

        {progress > 0 && (
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${progress}%` }]} />
            </View>
            <Text style={styles.progressText}>{Math.round(progress)}%</Text>
          </View>
        )}
      </View>

      <Ionicons name="chevron-forward" size={24} color="#C7C7CC" />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  content: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: '#1C1C1E',
    marginRight: 8,
  },
  modeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  modeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFF',
    textTransform: 'uppercase',
  },
  description: {
    fontSize: 14,
    color: '#666',
    lineHeight: 18,
    marginBottom: 8,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  infoText: {
    fontSize: 12,
    color: '#666',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: '#E5E5EA',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#34C759',
    borderRadius: 2,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#34C759',
  },
});
