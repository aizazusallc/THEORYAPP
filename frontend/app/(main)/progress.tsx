import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/services/api';
import { useAuth } from '../../src/contexts/AuthContext';

interface Progress {
  user_id: string;
  category_id: string;
  completed_questions: number;
  correct_answers: number;
  total_attempts: number;
}

interface Category {
  category_id: string;
  name: string;
  question_count: number;
}

export default function ProgressScreen() {
  const { user } = useAuth();
  const [progressData, setProgressData] = useState<Progress[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [progressRes, categoriesRes] = await Promise.all([
        api.get('/progress'),
        api.get('/categories'),
      ]);
      setProgressData(progressRes.data);
      setCategories(categoriesRes.data);
    } catch (error) {
      console.error('Failed to fetch progress:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const getProgressForCategory = (categoryId: string) => {
    return progressData.find((p) => p.category_id === categoryId);
  };

  const getTotalStats = () => {
    const totalQuestions = categories.reduce((sum, cat) => sum + cat.question_count, 0);
    const completedQuestions = progressData.reduce((sum, p) => sum + p.completed_questions, 0);
    const correctAnswers = progressData.reduce((sum, p) => sum + p.correct_answers, 0);
    const totalAttempts = progressData.reduce((sum, p) => sum + p.total_attempts, 0);
    
    return {
      totalQuestions,
      completedQuestions,
      correctAnswers,
      totalAttempts,
      accuracy: totalAttempts > 0 ? Math.round((correctAnswers / totalAttempts) * 100) : 0,
    };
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

  const stats = getTotalStats();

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
        <Text style={styles.title}>Your Progress</Text>

        <View style={styles.overviewCard}>
          <View style={styles.overviewRow}>
            <View style={styles.overviewItem}>
              <Ionicons name="checkmark-circle" size={32} color="#10B981" />
              <Text style={styles.overviewValue}>{stats.completedQuestions}</Text>
              <Text style={styles.overviewLabel}>Completed</Text>
            </View>
            <View style={styles.overviewItem}>
              <Ionicons name="trophy" size={32} color="#FCD34D" />
              <Text style={styles.overviewValue}>{stats.correctAnswers}</Text>
              <Text style={styles.overviewLabel}>Correct</Text>
            </View>
            <View style={styles.overviewItem}>
              <Ionicons name="analytics" size={32} color="#4F46E5" />
              <Text style={styles.overviewValue}>{stats.accuracy}%</Text>
              <Text style={styles.overviewLabel}>Accuracy</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>By Category</Text>

        {categories.map((category) => {
          const progress = getProgressForCategory(category.category_id);
          const completion = category.question_count > 0
            ? Math.round(((progress?.completed_questions || 0) / category.question_count) * 100)
            : 0;
          const accuracy = (progress?.total_attempts || 0) > 0
            ? Math.round(((progress?.correct_answers || 0) / (progress?.total_attempts || 1)) * 100)
            : 0;

          return (
            <View key={category.category_id} style={styles.categoryCard}>
              <View style={styles.categoryHeader}>
                <Text style={styles.categoryName}>{category.name}</Text>
                <Text style={styles.categoryCompletion}>{completion}%</Text>
              </View>
              
              <View style={styles.progressBarContainer}>
                <View style={[styles.progressBar, { width: `${completion}%` }]} />
              </View>
              
              <View style={styles.categoryStats}>
                <View style={styles.categoryStat}>
                  <Text style={styles.categoryStatValue}>
                    {progress?.completed_questions || 0}/{category.question_count}
                  </Text>
                  <Text style={styles.categoryStatLabel}>Questions</Text>
                </View>
                <View style={styles.categoryStat}>
                  <Text style={styles.categoryStatValue}>{progress?.correct_answers || 0}</Text>
                  <Text style={styles.categoryStatLabel}>Correct</Text>
                </View>
                <View style={styles.categoryStat}>
                  <Text style={styles.categoryStatValue}>{accuracy}%</Text>
                  <Text style={styles.categoryStatLabel}>Accuracy</Text>
                </View>
              </View>
            </View>
          );
        })}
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
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 20,
  },
  overviewCard: {
    backgroundColor: '#1F2937',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  overviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  overviewItem: {
    alignItems: 'center',
  },
  overviewValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 8,
  },
  overviewLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  categoryCard: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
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
    color: '#FFFFFF',
  },
  categoryCompletion: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4F46E5',
  },
  progressBarContainer: {
    height: 6,
    backgroundColor: '#374151',
    borderRadius: 3,
    marginBottom: 12,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#4F46E5',
    borderRadius: 3,
  },
  categoryStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  categoryStat: {
    alignItems: 'center',
  },
  categoryStatValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  categoryStatLabel: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },
});
