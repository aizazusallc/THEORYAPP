import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/contexts/AuthContext';
import { api } from '../../src/services/api';

interface Category {
  category_id: string;
  name: string;
  description: string;
  icon?: string;
  is_free: boolean;
  question_count: number;
}

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  cat_traffic: 'traffic-light',
  cat_rules: 'document-text',
  cat_safety: 'shield-checkmark',
  cat_parking: 'car',
  cat_emergency: 'warning',
};

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchCategories = async () => {
    try {
      const response = await api.get('/categories');
      setCategories(response.data);
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchCategories();
  };

  const handleCategoryPress = (category: Category) => {
    if (!category.is_free && user?.subscription_status !== 'premium') {
      router.push('/(main)/profile');
      return;
    }
    router.push(`/(main)/category/${category.category_id}`);
  };

  const getIconName = (categoryId: string): keyof typeof Ionicons.glyphMap => {
    return CATEGORY_ICONS[categoryId] || 'book';
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#4F46E5"
          />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello, {user?.name?.split(' ')[0] || 'Learner'}!</Text>
            <Text style={styles.subtitle}>Ready to test your knowledge?</Text>
          </View>
          {user?.subscription_status === 'premium' ? (
            <View style={styles.premiumBadge}>
              <Ionicons name="star" size={14} color="#FCD34D" />
              <Text style={styles.premiumText}>Premium</Text>
            </View>
          ) : (
            <View style={styles.freeBadge}>
              <Text style={styles.freeText}>Free</Text>
            </View>
          )}
        </View>

        <Text style={styles.sectionTitle}>Categories</Text>

        <View style={styles.categoriesGrid}>
          {categories.map((category) => (
            <TouchableOpacity
              key={category.category_id}
              style={[
                styles.categoryCard,
                !category.is_free && user?.subscription_status !== 'premium' && styles.lockedCard,
              ]}
              onPress={() => handleCategoryPress(category)}
              activeOpacity={0.7}
            >
              <View style={styles.categoryIconContainer}>
                <Ionicons
                  name={getIconName(category.category_id)}
                  size={32}
                  color={category.is_free || user?.subscription_status === 'premium' ? '#4F46E5' : '#6B7280'}
                />
              </View>
              <Text style={styles.categoryName}>{category.name}</Text>
              <Text style={styles.categoryDescription} numberOfLines={2}>
                {category.description}
              </Text>
              <View style={styles.categoryFooter}>
                <Text style={styles.questionCount}>
                  {category.question_count} Questions
                </Text>
                {!category.is_free && user?.subscription_status !== 'premium' && (
                  <Ionicons name="lock-closed" size={16} color="#EF4444" />
                )}
                {category.is_free && (
                  <View style={styles.freeLabel}>
                    <Text style={styles.freeLabelText}>FREE</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {user?.subscription_status !== 'premium' && (
          <TouchableOpacity
            style={styles.upgradeCard}
            onPress={() => router.push('/(main)/profile')}
          >
            <Ionicons name="rocket" size={24} color="#FCD34D" />
            <View style={styles.upgradeContent}>
              <Text style={styles.upgradeTitle}>Upgrade to Premium</Text>
              <Text style={styles.upgradeDescription}>
                Unlock all categories and features
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#FCD34D" />
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  greeting: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 4,
  },
  premiumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#422006',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  premiumText: {
    color: '#FCD34D',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  freeBadge: {
    backgroundColor: '#1F2937',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  freeText: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  categoryCard: {
    width: '48%',
    backgroundColor: '#1F2937',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  lockedCard: {
    opacity: 0.7,
  },
  categoryIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#374151',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  categoryDescription: {
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 12,
    lineHeight: 16,
  },
  categoryFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  questionCount: {
    fontSize: 12,
    color: '#6B7280',
  },
  freeLabel: {
    backgroundColor: '#065F46',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  freeLabelText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#10B981',
  },
  upgradeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#422006',
    borderRadius: 16,
    padding: 16,
    marginTop: 8,
  },
  upgradeContent: {
    flex: 1,
    marginLeft: 12,
  },
  upgradeTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FCD34D',
  },
  upgradeDescription: {
    fontSize: 12,
    color: '#FDE68A',
    marginTop: 2,
  },
});
