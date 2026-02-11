import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../src/services/api';
import { Category, Subcategory } from '../src/types';

export default function CustomTestScreen() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategoriesMap, setSubcategoriesMap] = useState<Record<string, Subcategory[]>>({});
  const [selectedSubcategories, setSelectedSubcategories] = useState<Set<string>>(new Set());
  const [questionCount, setQuestionCount] = useState(20);
  const [timeLimit, setTimeLimit] = useState(20);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const categoriesRes = await api.get('/categories');
      const cats = categoriesRes.data.filter((c: Category) => c.mode !== 'official');
      setCategories(cats);

      // Load all subcategories
      const subcatMap: Record<string, Subcategory[]> = {};
      for (const cat of cats) {
        const subcatsRes = await api.get(`/categories/${cat.id}/subcategories`);
        subcatMap[cat.id] = subcatsRes.data;
      }
      setSubcategoriesMap(subcatMap);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSubcategory = (subcategoryId: string) => {
    setSelectedSubcategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(subcategoryId)) {
        newSet.delete(subcategoryId);
      } else {
        newSet.add(subcategoryId);
      }
      return newSet;
    });
  };

  const selectAll = () => {
    const allIds = new Set<string>();
    Object.values(subcategoriesMap).forEach(subcats => {
      subcats.forEach(sub => allIds.add(sub.id));
    });
    setSelectedSubcategories(allIds);
  };

  const clearAll = () => {
    setSelectedSubcategories(new Set());
  };

  const handleStartTest = () => {
    if (selectedSubcategories.size === 0) {
      return;
    }
    
    const subcategoryIds = Array.from(selectedSubcategories).join(',');
    router.push(`/test?mode=custom&subcategoryIds=${subcategoryIds}&questionCount=${questionCount}&timeLimit=${timeLimit}&title=Custom%20Test`);
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen options={{ title: 'Custom Test', headerShown: true }} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen 
        options={{ 
          title: 'Custom Test',
          headerShown: true,
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} style={{ marginLeft: 8 }}>
              <Ionicons name="arrow-back" size={24} color="#007AFF" />
            </TouchableOpacity>
          ),
        }} 
      />
      
      <ScrollView contentContainerStyle={styles.content}>
        {/* Settings Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Test Settings</Text>
          
          <View style={styles.settingRow}>
            <Text style={styles.settingLabel}>Number of Questions</Text>
            <View style={styles.counterContainer}>
              <TouchableOpacity 
                style={styles.counterButton}
                onPress={() => setQuestionCount(Math.max(5, questionCount - 5))}
              >
                <Ionicons name="remove" size={20} color="#007AFF" />
              </TouchableOpacity>
              <Text style={styles.counterValue}>{questionCount}</Text>
              <TouchableOpacity 
                style={styles.counterButton}
                onPress={() => setQuestionCount(Math.min(100, questionCount + 5))}
              >
                <Ionicons name="add" size={20} color="#007AFF" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.settingRow}>
            <Text style={styles.settingLabel}>Time Limit (minutes)</Text>
            <View style={styles.counterContainer}>
              <TouchableOpacity 
                style={styles.counterButton}
                onPress={() => setTimeLimit(Math.max(5, timeLimit - 5))}
              >
                <Ionicons name="remove" size={20} color="#007AFF" />
              </TouchableOpacity>
              <Text style={styles.counterValue}>{timeLimit}</Text>
              <TouchableOpacity 
                style={styles.counterButton}
                onPress={() => setTimeLimit(Math.min(120, timeLimit + 5))}
              >
                <Ionicons name="add" size={20} color="#007AFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Categories Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Select Topics</Text>
            <View style={styles.selectButtons}>
              <TouchableOpacity onPress={selectAll}>
                <Text style={styles.selectButtonText}>Select All</Text>
              </TouchableOpacity>
              <Text style={styles.divider}>|</Text>
              <TouchableOpacity onPress={clearAll}>
                <Text style={styles.selectButtonText}>Clear</Text>
              </TouchableOpacity>
            </View>
          </View>

          {categories.map(category => {
            const subcategories = subcategoriesMap[category.id] || [];
            const selectedCount = subcategories.filter(s => selectedSubcategories.has(s.id)).length;
            
            return (
              <View key={category.id} style={styles.categoryContainer}>
                <View style={styles.categoryHeader}>
                  <Text style={styles.categoryName}>{category.name}</Text>
                  <Text style={styles.categoryCount}>
                    {selectedCount}/{subcategories.length} selected
                  </Text>
                </View>
                
                <View style={styles.subcategoriesGrid}>
                  {subcategories.map(sub => (
                    <TouchableOpacity
                      key={sub.id}
                      style={[
                        styles.subcategoryChip,
                        selectedSubcategories.has(sub.id) && styles.subcategoryChipSelected
                      ]}
                      onPress={() => toggleSubcategory(sub.id)}
                    >
                      <Text style={[
                        styles.subcategoryChipText,
                        selectedSubcategories.has(sub.id) && styles.subcategoryChipTextSelected
                      ]}>
                        {sub.name}
                      </Text>
                      {selectedSubcategories.has(sub.id) && (
                        <Ionicons name="checkmark" size={16} color="#FFF" />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Start Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.startButton,
            selectedSubcategories.size === 0 && styles.startButtonDisabled
          ]}
          onPress={handleStartTest}
          disabled={selectedSubcategories.size === 0}
        >
          <Ionicons name="play" size={20} color="#FFF" />
          <Text style={styles.startButtonText}>
            Start Custom Test ({selectedSubcategories.size} topics)
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 16,
    paddingBottom: 100,
  },
  section: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 16,
  },
  selectButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectButtonText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  divider: {
    marginHorizontal: 8,
    color: '#CCC',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  settingLabel: {
    fontSize: 16,
    color: '#333',
  },
  counterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: 4,
  },
  counterButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 6,
  },
  counterValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
    minWidth: 50,
    textAlign: 'center',
  },
  categoryContainer: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  categoryCount: {
    fontSize: 12,
    color: '#666',
  },
  subcategoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subcategoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F0F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 4,
  },
  subcategoryChipSelected: {
    backgroundColor: '#007AFF',
  },
  subcategoryChipText: {
    fontSize: 14,
    color: '#333',
  },
  subcategoryChipTextSelected: {
    color: '#FFF',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  startButtonDisabled: {
    backgroundColor: '#CCC',
  },
  startButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
});
