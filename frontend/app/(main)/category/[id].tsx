import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../../src/services/api';
import { useAuth } from '../../../src/contexts/AuthContext';

interface Question {
  question_id: string;
  text: string;
  description?: string;
  image_base64?: string;
}

interface Category {
  category_id: string;
  name: string;
  description: string;
  question_count: number;
}

interface Progress {
  completed_questions: number;
  correct_answers: number;
  total_attempts: number;
  answered_questions?: string[];
}

export default function CategoryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [category, setCategory] = useState<Category | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [catResponse, questionsResponse, progressResponse] = await Promise.all([
        api.get(`/categories/${id}`),
        api.get(`/questions/category/${id}`),
        api.get(`/progress/${id}`).catch(() => ({ data: null })),
      ]);

      setCategory(catResponse.data);
      setQuestions(questionsResponse.data);
      setProgress(progressResponse.data);
    } catch (error: any) {
      if (error.response?.status === 403) {
        Alert.alert(
          'Premium Required',
          'This category requires a premium subscription.',
          [
            { text: 'OK', onPress: () => router.back() },
          ]
        );
      } else {
        console.error('Failed to fetch data:', error);
        Alert.alert('Error', 'Failed to load category data');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartTest = () => {
    if (questions.length === 0) {
      Alert.alert('No Questions', 'This category has no questions yet.');
      return;
    }
    router.push(`/(main)/question/${questions[0].question_id}?categoryId=${id}&index=0&total=${questions.length}`);
  };

  const handleQuestionPress = (questionId: string, index: number) => {
    router.push(`/(main)/question/${questionId}?categoryId=${id}&index=${index}&total=${questions.length}`);
  };

  const isQuestionAnswered = (questionId: string) => {
    return progress?.answered_questions?.includes(questionId) || false;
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

  const completionPercentage = category?.question_count
    ? Math.round(((progress?.completed_questions || 0) / category.question_count) * 100)
    : 0;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{category?.name}</Text>
        <View style={styles.placeholder} />
      </View>

      <View style={styles.statsCard}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{questions.length}</Text>
          <Text style={styles.statLabel}>Questions</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{progress?.completed_questions || 0}</Text>
          <Text style={styles.statLabel}>Completed</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{completionPercentage}%</Text>
          <Text style={styles.statLabel}>Progress</Text>
        </View>
      </View>

      <View style={styles.progressBarContainer}>
        <View style={[styles.progressBar, { width: `${completionPercentage}%` }]} />
      </View>

      <TouchableOpacity style={styles.startButton} onPress={handleStartTest}>
        <Ionicons name="play" size={20} color="#FFFFFF" />
        <Text style={styles.startButtonText}>
          {progress?.completed_questions ? 'Continue Test' : 'Start Test'}
        </Text>
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>Questions</Text>

      <FlatList
        data={questions}
        keyExtractor={(item) => item.question_id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item, index }) => (
          <TouchableOpacity
            style={styles.questionItem}
            onPress={() => handleQuestionPress(item.question_id, index)}
          >
            <View style={[
              styles.questionNumber,
              isQuestionAnswered(item.question_id) && styles.questionAnswered,
            ]}>
              {isQuestionAnswered(item.question_id) ? (
                <Ionicons name="checkmark" size={16} color="#10B981" />
              ) : (
                <Text style={styles.questionNumberText}>{index + 1}</Text>
              )}
            </View>
            <View style={styles.questionContent}>
              <Text style={styles.questionText} numberOfLines={2}>
                {item.text}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#6B7280" />
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="document-text-outline" size={48} color="#6B7280" />
            <Text style={styles.emptyText}>No questions available</Text>
          </View>
        }
      />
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  placeholder: {
    width: 40,
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: '#1F2937',
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 16,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  statLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    backgroundColor: '#374151',
    marginVertical: 4,
  },
  progressBarContainer: {
    height: 4,
    backgroundColor: '#374151',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 2,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#4F46E5',
    borderRadius: 2,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4F46E5',
    marginHorizontal: 16,
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 12,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 24,
    marginBottom: 12,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  questionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  questionNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#374151',
    justifyContent: 'center',
    alignItems: 'center',
  },
  questionAnswered: {
    backgroundColor: '#065F46',
  },
  questionNumberText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  questionContent: {
    flex: 1,
    marginLeft: 12,
  },
  questionText: {
    fontSize: 14,
    color: '#FFFFFF',
    lineHeight: 20,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 12,
  },
});
