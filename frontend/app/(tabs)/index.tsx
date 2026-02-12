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
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/services/api';
import { useAuthStore } from '../../src/store/authStore';
import { usePreferencesStore } from '../../src/store/preferencesStore';
import { Category, Subcategory } from '../../src/types';

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { preferences } = usePreferencesStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategoriesMap, setSubcategoriesMap] = useState<Record<string, Subcategory[]>>({});
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingSubcategories, setLoadingSubcategories] = useState<string | null>(null);

  useEffect(() => {
    loadCategories();
  }, [preferences?.audio_language_code]); // Reload when language changes

  const loadCategories = async () => {
    try {
      const language = preferences?.audio_language_code || 'en';
      const response = await api.get(`/categories?language=${language}`);
      setCategories(response.data);
    } catch (error) {
      console.error('Failed to load categories:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const loadSubcategories = async (categoryId: string) => {
    if (subcategoriesMap[categoryId]) {
      return; // Already loaded
    }
    
    setLoadingSubcategories(categoryId);
    try {
      const language = preferences?.audio_language_code || 'en';
      const response = await api.get(`/categories/${categoryId}/subcategories?language=${language}`);
      setSubcategoriesMap(prev => ({
        ...prev,
        [categoryId]: response.data
      }));
    } catch (error) {
      console.error('Failed to load subcategories:', error);
    } finally {
      setLoadingSubcategories(null);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    setSubcategoriesMap({});
    loadCategories();
  };

  const handleCategoryPress = async (category: Category) => {
    if (expandedCategory === category.id) {
      setExpandedCategory(null);
    } else {
      setExpandedCategory(category.id);
      await loadSubcategories(category.id);
    }
  };

  const handleSubcategoryPress = (category: Category, subcategory: Subcategory) => {
    if (category.mode === 'practice') {
      router.push(`/practice?subcategoryId=${subcategory.id}&subcategoryName=${encodeURIComponent(subcategory.name)}&categoryMode=${category.mode}`);
    } else if (category.mode === 'test') {
      router.push(`/test?subcategoryId=${subcategory.id}&subcategoryName=${encodeURIComponent(subcategory.name)}&timeLimit=${category.time_limit_minutes || 30}&categoryId=${category.id}`);
    } else if (category.mode === 'official') {
      router.push(`/test?subcategoryId=${subcategory.id}&subcategoryName=${encodeURIComponent(subcategory.name)}&timeLimit=${category.time_limit_minutes || 45}&isOfficial=true&categoryId=${category.id}`);
    }
  };

  const handleStartFullCategory = (category: Category) => {
    if (category.mode === 'practice') {
      router.push(`/practice?categoryId=${category.id}&categoryName=${encodeURIComponent(category.name)}&categoryMode=${category.mode}`);
    } else if (category.mode === 'test') {
      router.push(`/test?categoryId=${category.id}&categoryName=${encodeURIComponent(category.name)}&timeLimit=${category.time_limit_minutes || 30}`);
    } else if (category.mode === 'official') {
      router.push(`/test?categoryId=${category.id}&categoryName=${encodeURIComponent(category.name)}&timeLimit=${category.time_limit_minutes || 45}&isOfficial=true`);
    }
  };

  const getModeConfig = (mode: string) => {
    switch (mode) {
      case 'practice':
        return { label: 'Practice', color: '#34C759', icon: 'book-outline' as const };
      case 'test':
        return { label: 'Test', color: '#FF9500', icon: 'timer-outline' as const };
      case 'official':
        return { label: 'Official', color: '#FF3B30', icon: 'ribbon-outline' as const };
      default:
        return { label: 'Practice', color: '#34C759', icon: 'book-outline' as const };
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

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello, {user?.name || 'Student'}</Text>
            <Text style={styles.subtitle}>
              {user?.subscription_status === 'premium'
                ? 'Premium Member'
                : 'Free Demo Access'}
            </Text>
          </View>
          {user?.subscription_status !== 'premium' && user?.subscription_status !== 'yearly' && user?.subscription_status !== 'lifetime' && (
            <TouchableOpacity 
              style={styles.upgradeButton}
              onPress={() => router.push('/subscription')}
            >
              <Ionicons name="star" size={16} color="#FFF" />
              <Text style={styles.upgradeText}>Upgrade</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity 
            style={styles.quickAction}
            onPress={() => router.push('/practice?mode=wrong&title=Wrong%20Questions')}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: '#FFEBEE' }]}>
              <Ionicons name="close-circle" size={24} color="#FF3B30" />
            </View>
            <Text style={styles.quickActionText}>Wrong{"\n"}Questions</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.quickAction}
            onPress={() => router.push('/practice?mode=bookmarked&title=Bookmarked')}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: '#FFF3E0' }]}>
              <Ionicons name="bookmark" size={24} color="#FF9500" />
            </View>
            <Text style={styles.quickActionText}>Book-{"\n"}marked</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.quickAction}
            onPress={() => router.push('/test?mode=daily&title=Daily%20Mini%20Test&timeLimit=5')}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: '#E8F5E9' }]}>
              <Ionicons name="flash" size={24} color="#34C759" />
            </View>
            <Text style={styles.quickActionText}>Daily{"\n"}Mini Test</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.quickAction}
            onPress={() => router.push('/custom-test')}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: '#E3F2FD' }]}>
              <Ionicons name="construct" size={24} color="#007AFF" />
            </View>
            <Text style={styles.quickActionText}>Custom{"\n"}Test</Text>
          </TouchableOpacity>
        </View>

        {/* Categories */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Categories</Text>
          <Text style={styles.sectionSubtitle}>{categories.length} topics available</Text>
        </View>

        {categories.map((category) => {
          const modeConfig = getModeConfig(category.mode);
          const isExpanded = expandedCategory === category.id;
          const subcategories = subcategoriesMap[category.id] || [];
          const isLoadingSubs = loadingSubcategories === category.id;

          return (
            <View key={category.id} style={styles.categoryContainer}>
              {/* Category Header */}
              <TouchableOpacity 
                style={styles.categoryCard} 
                onPress={() => handleCategoryPress(category)}
                activeOpacity={0.7}
              >
                <View style={[styles.iconContainer, { backgroundColor: `${modeConfig.color}15` }]}>
                  <Ionicons
                    name={getIconName(category.icon)}
                    size={28}
                    color={modeConfig.color}
                  />
                </View>

                <View style={styles.categoryContent}>
                  <View style={styles.categoryHeader}>
                    <Text style={styles.categoryTitle} numberOfLines={1}>
                      {category.name}
                    </Text>
                    <View style={[styles.modeBadge, { backgroundColor: modeConfig.color }]}>
                      <Text style={styles.modeText}>{modeConfig.label}</Text>
                    </View>
                  </View>

                  {category.description && (
                    <Text style={styles.categoryDescription} numberOfLines={1}>
                      {category.description}
                    </Text>
                  )}

                  <View style={styles.categoryFooter}>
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
                </View>

                <Ionicons 
                  name={isExpanded ? 'chevron-up' : 'chevron-down'} 
                  size={24} 
                  color="#C7C7CC" 
                />
              </TouchableOpacity>

              {/* Subcategories (Expandable) */}
              {isExpanded && (
                <View style={styles.subcategoriesContainer}>
                  {isLoadingSubs ? (
                    <View style={styles.loadingSubcategories}>
                      <ActivityIndicator size="small" color="#007AFF" />
                      <Text style={styles.loadingText}>Loading topics...</Text>
                    </View>
                  ) : subcategories.length > 0 ? (
                    <>
                      {/* Start All Button */}
                      <TouchableOpacity 
                        style={styles.startAllButton}
                        onPress={() => handleStartFullCategory(category)}
                      >
                        <Ionicons name="play-circle" size={20} color="#FFF" />
                        <Text style={styles.startAllText}>
                          Start All ({category.mode === 'practice' ? 'Practice' : 'Test'})
                        </Text>
                      </TouchableOpacity>

                      {/* Subcategory List */}
                      {subcategories.map((subcategory, index) => (
                        <TouchableOpacity
                          key={subcategory.id}
                          style={[
                            styles.subcategoryItem,
                            index === subcategories.length - 1 && styles.subcategoryItemLast
                          ]}
                          onPress={() => handleSubcategoryPress(category, subcategory)}
                        >
                          <View style={styles.subcategoryLeft}>
                            <View style={styles.subcategoryDot} />
                            <View>
                              <Text style={styles.subcategoryName}>{subcategory.name}</Text>
                              {subcategory.description && (
                                <Text style={styles.subcategoryDesc} numberOfLines={1}>
                                  {subcategory.description}
                                </Text>
                              )}
                            </View>
                          </View>
                          <Ionicons name="chevron-forward" size={20} color="#C7C7CC" />
                        </TouchableOpacity>
                      ))}
                    </>
                  ) : (
                    <View style={styles.emptySubcategories}>
                      <Text style={styles.emptyText}>No topics available</Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          );
        })}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
  },
  scrollContent: {
    paddingTop: 60,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    color: '#666',
  },
  upgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF9500',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
  },
  upgradeText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 14,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 16,
    marginBottom: 32,
  },
  quickAction: {
    alignItems: 'center',
    width: 72,
  },
  quickActionIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickActionText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    lineHeight: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1C1C1E',
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  categoryContainer: {
    marginHorizontal: 16,
    marginBottom: 12,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 16,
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
  categoryContent: {
    flex: 1,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  categoryTitle: {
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
  categoryDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  categoryFooter: {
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
  subcategoriesContainer: {
    backgroundColor: '#FFF',
    marginTop: 2,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginLeft: 20,
    borderLeftWidth: 3,
    borderLeftColor: '#007AFF',
  },
  loadingSubcategories: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    color: '#666',
  },
  startAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginBottom: 12,
    gap: 8,
  },
  startAllText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
  },
  subcategoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F7',
  },
  subcategoryItemLast: {
    borderBottomWidth: 0,
  },
  subcategoryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  subcategoryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#007AFF',
    marginRight: 12,
  },
  subcategoryName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#1C1C1E',
  },
  subcategoryDesc: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  emptySubcategories: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
  },
  bottomSpacer: {
    height: 100,
  },
});
