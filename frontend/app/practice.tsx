import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  SafeAreaView,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../src/services/api';
import { Question } from '../src/types';
import { QuestionCard } from '../src/components/QuestionCard';

export default function PracticeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const categoryId = params.categoryId as string;
  const subcategoryId = params.subcategoryId as string;
  const categoryName = params.categoryName as string;
  const subcategoryName = params.subcategoryName as string;
  const mode = params.mode as string; // 'wrong', 'bookmarked', or undefined for normal
  const title = params.title as string;

  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());
  const [attemptId, setAttemptId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, [categoryId, subcategoryId, mode]);

  const loadData = async () => {
    try {
      let questionsData: Question[] = [];
      
      if (mode === 'wrong') {
        // Load wrong questions from user's history
        const res = await api.get('/questions/wrong');
        questionsData = res.data;
      } else if (mode === 'bookmarked') {
        // Load bookmarked questions
        const res = await api.get('/questions/bookmarked');
        questionsData = res.data;
      } else {
        // Normal mode - load by category/subcategory
        const queryParams: any = {};
        if (subcategoryId) {
          queryParams.subcategory_id = subcategoryId;
        } else if (categoryId) {
          queryParams.category_id = categoryId;
        }
        
        const res = await api.get('/questions', { params: queryParams });
        questionsData = res.data;
      }
      
      // Shuffle questions
      const shuffled = questionsData.sort(() => Math.random() - 0.5);
      setQuestions(shuffled);

      // Load bookmarks
      const bookmarksRes = await api.get('/bookmarks');
      const bookmarkIds = new Set(bookmarksRes.data.map((b: any) => b.question_id));
      setBookmarks(bookmarkIds);

      // Start attempt only for normal mode
      if (!mode && (categoryId || subcategoryId)) {
        const attemptRes = await api.post('/attempts', {
          category_id: categoryId,
          mode: 'practice'
        });
        setAttemptId(attemptRes.data.id);
      }
    } catch (error) {
      console.error('Failed to load data:', error);
      Alert.alert('Error', 'Failed to load questions');
    } finally {
      setIsLoading(false);
    }
  };

  const currentQuestion = questions[currentIndex];

  const handleSelectOption = async (optionId: string) => {
    if (showResult) {
      // In practice mode, allow changing answer after seeing result
      setSelectedOptionId(optionId);
      return;
    }

    setSelectedOptionId(optionId);
    setShowResult(true);

    // Submit answer
    if (attemptId && currentQuestion) {
      try {
        await api.post(`/attempts/${attemptId}/answer`, {
          attempt_id: attemptId,
          question_id: currentQuestion.id,
          selected_option_id: optionId,
          time_spent_seconds: 0
        });
      } catch (error) {
        console.error('Failed to submit answer:', error);
      }
    }
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setSelectedOptionId(null);
      setShowResult(false);
    } else {
      // Complete attempt and show results
      handleFinish();
    }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setSelectedOptionId(null);
      setShowResult(false);
    }
  };

  const handleFinish = async () => {
    if (attemptId) {
      try {
        const result = await api.post(`/attempts/${attemptId}/complete`);
        router.replace({
          pathname: '/results',
          params: { attemptId: attemptId }
        });
      } catch (error) {
        console.error('Failed to complete attempt:', error);
      }
    }
  };

  const handleToggleBookmark = async () => {
    if (!currentQuestion) return;

    try {
      if (bookmarks.has(currentQuestion.id)) {
        await api.delete(`/bookmarks/${currentQuestion.id}`);
        setBookmarks(prev => {
          const newSet = new Set(prev);
          newSet.delete(currentQuestion.id);
          return newSet;
        });
      } else {
        await api.post('/bookmarks', { question_id: currentQuestion.id });
        setBookmarks(prev => new Set([...prev, currentQuestion.id]));
      }
    } catch (error) {
      console.error('Failed to toggle bookmark:', error);
    }
  };

  const handleReport = () => {
    Alert.alert(
      'Report Question',
      'What issue did you find?',
      [
        { text: 'Wrong Answer', onPress: () => submitReport('wrong_answer') },
        { text: 'Unclear Question', onPress: () => submitReport('unclear') },
        { text: 'Typo', onPress: () => submitReport('typo') },
        { text: 'Other', onPress: () => submitReport('other') },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const submitReport = async (reason: string) => {
    if (!currentQuestion) return;
    try {
      await api.post('/reports', {
        question_id: currentQuestion.id,
        reason: reason
      });
      Alert.alert('Thank you', 'Your report has been submitted');
    } catch (error) {
      console.error('Failed to submit report:', error);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading questions...</Text>
      </View>
    );
  }

  if (questions.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="alert-circle" size={64} color="#999" />
        <Text style={styles.emptyText}>No questions available</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen
        options={{
          title: subcategoryName || categoryName || 'Practice',
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} style={styles.headerButton}>
              <Ionicons name="arrow-back" size={24} color="#007AFF" />
            </TouchableOpacity>
          ),
          headerRight: () => (
            <TouchableOpacity onPress={handleFinish} style={styles.headerButton}>
              <Text style={styles.finishText}>Finish</Text>
            </TouchableOpacity>
          ),
        }}
      />

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${((currentIndex + 1) / questions.length) * 100}%` }
            ]}
          />
        </View>
        <Text style={styles.progressText}>
          {currentIndex + 1} / {questions.length}
        </Text>
      </View>

      {/* Question */}
      {currentQuestion && (
        <QuestionCard
          question={currentQuestion}
          questionNumber={currentIndex + 1}
          totalQuestions={questions.length}
          selectedOptionId={selectedOptionId}
          onSelectOption={handleSelectOption}
          showResult={showResult}
          showExplanation={showResult}
          isBookmarked={bookmarks.has(currentQuestion.id)}
          onToggleBookmark={handleToggleBookmark}
          onReport={handleReport}
          mode="practice"
        />
      )}

      {/* Navigation */}
      <View style={styles.navigation}>
        <TouchableOpacity
          style={[styles.navButton, currentIndex === 0 && styles.navButtonDisabled]}
          onPress={handlePrevious}
          disabled={currentIndex === 0}
        >
          <Ionicons name="chevron-back" size={24} color={currentIndex === 0 ? '#C7C7CC' : '#007AFF'} />
          <Text style={[styles.navButtonText, currentIndex === 0 && styles.navButtonTextDisabled]}>
            Previous
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.nextButton, !showResult && styles.nextButtonDisabled]}
          onPress={handleNext}
          disabled={!showResult}
        >
          <Text style={styles.nextButtonText}>
            {currentIndex === questions.length - 1 ? 'Finish' : 'Next'}
          </Text>
          <Ionicons name="chevron-forward" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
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
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    padding: 24,
  },
  emptyText: {
    fontSize: 18,
    color: '#666',
    marginTop: 16,
    marginBottom: 24,
  },
  backButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  backButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  headerButton: {
    padding: 8,
  },
  finishText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: '#E5E5EA',
    borderRadius: 3,
    marginRight: 12,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  navigation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
  },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  navButtonDisabled: {
    opacity: 0.5,
  },
  navButtonText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '500',
  },
  navButtonTextDisabled: {
    color: '#C7C7CC',
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  nextButtonDisabled: {
    backgroundColor: '#C7C7CC',
  },
  nextButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
    marginRight: 4,
  },
});
