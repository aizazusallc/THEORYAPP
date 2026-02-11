import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  SafeAreaView,
  BackHandler,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../src/services/api';
import { Question } from '../src/types';
import { QuestionCard } from '../src/components/QuestionCard';

export default function TestScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const categoryId = params.categoryId as string;
  const subcategoryId = params.subcategoryId as string;
  const categoryName = params.categoryName as string;
  const subcategoryName = params.subcategoryName as string;
  const timeLimit = parseInt(params.timeLimit as string) || 30;
  const isOfficial = params.isOfficial === 'true';
  const mode = params.mode as string; // 'daily' for daily mini test
  const title = params.title as string;

  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [timeRemaining, setTimeRemaining] = useState(timeLimit * 60);
  const [answers, setAnswers] = useState<Map<string, string>>(new Map());
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Prevent back navigation during test
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      Alert.alert(
        'Exit Test?',
        'Your progress will be lost if you exit now.',
        [
          { text: 'Continue Test', style: 'cancel' },
          { text: 'Exit', style: 'destructive', onPress: () => router.back() },
        ]
      );
      return true;
    });

    return () => backHandler.remove();
  }, []);

  useEffect(() => {
    loadData();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [categoryId, subcategoryId, mode]);

  useEffect(() => {
    if (!isLoading && questions.length > 0) {
      timerRef.current = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            if (timerRef.current) clearInterval(timerRef.current);
            handleTimeUp();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isLoading, questions.length]);

  const loadData = async () => {
    try {
      let questionsData: Question[] = [];
      
      if (mode === 'daily') {
        // Load random questions for daily mini test
        const res = await api.get('/questions/daily', { params: { limit: 10 } });
        questionsData = res.data;
      } else {
        const queryParams: any = {};
        if (subcategoryId) {
          queryParams.subcategory_id = subcategoryId;
        } else if (categoryId) {
          queryParams.category_id = categoryId;
        }
        
        const questionsRes = await api.get('/questions', { params: queryParams });
        questionsData = questionsRes.data;
      }
      
      // Shuffle questions
      const shuffled = questionsData.sort(() => Math.random() - 0.5);
      
      // Shuffle options for each question
      const withShuffledOptions = shuffled.map((q: Question) => ({
        ...q,
        options: [...q.options].sort(() => Math.random() - 0.5)
      }));
      
      setQuestions(withShuffledOptions);

      // Create attempt only if not daily mode or if we have valid IDs
      if (categoryId || mode === 'daily') {
        const attemptRes = await api.post('/attempts', {
          category_id: categoryId || 'daily',
          mode: mode === 'daily' ? 'daily' : (isOfficial ? 'official' : 'test')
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

  const handleTimeUp = () => {
    Alert.alert(
      'Time\'s Up!',
      'Your test will now be submitted.',
      [{ text: 'OK', onPress: handleFinish }]
    );
  };

  const currentQuestion = questions[currentIndex];

  const handleSelectOption = (optionId: string) => {
    setSelectedOptionId(optionId);
    if (currentQuestion) {
      setAnswers(prev => new Map(prev).set(currentQuestion.id, optionId));
    }
  };

  const handleNext = async () => {
    // Submit answer
    if (attemptId && currentQuestion && selectedOptionId) {
      try {
        await api.post(`/attempts/${attemptId}/answer`, {
          attempt_id: attemptId,
          question_id: currentQuestion.id,
          selected_option_id: selectedOptionId,
          time_spent_seconds: 0
        });
      } catch (error) {
        console.error('Failed to submit answer:', error);
      }
    }

    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      const nextQ = questions[currentIndex + 1];
      setSelectedOptionId(answers.get(nextQ?.id) || null);
    } else {
      handleFinish();
    }
  };

  const handleFinish = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    
    if (attemptId) {
      try {
        await api.post(`/attempts/${attemptId}/complete`);
        router.replace({
          pathname: '/results',
          params: { attemptId: attemptId }
        });
      } catch (error) {
        console.error('Failed to complete attempt:', error);
      }
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getTimeColor = () => {
    if (timeRemaining < 60) return '#FF3B30';
    if (timeRemaining < 300) return '#FF9500';
    return '#34C759';
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Preparing test...</Text>
      </View>
    );
  }

  if (questions.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="alert-circle" size={64} color="#999" />
        <Text style={styles.emptyText}>No questions available</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen
        options={{
          title: isOfficial ? 'Official Mock Exam' : subcategoryName || categoryName || 'Test',
          headerLeft: () => null,
          gestureEnabled: false,
        }}
      />

      {/* Timer & Progress */}
      <View style={styles.headerBar}>
        <View style={styles.timerContainer}>
          <Ionicons name="time" size={20} color={getTimeColor()} />
          <Text style={[styles.timerText, { color: getTimeColor() }]}>
            {formatTime(timeRemaining)}
          </Text>
        </View>
        <Text style={styles.questionCounter}>
          {currentIndex + 1} / {questions.length}
        </Text>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressBar}>
        <View
          style={[
            styles.progressFill,
            { width: `${((currentIndex + 1) / questions.length) * 100}%` }
          ]}
        />
      </View>

      {/* Question - No explanation shown in test mode */}
      {currentQuestion && (
        <QuestionCard
          question={currentQuestion}
          questionNumber={currentIndex + 1}
          totalQuestions={questions.length}
          selectedOptionId={selectedOptionId}
          onSelectOption={handleSelectOption}
          showResult={false}
          showExplanation={false}
          isBookmarked={false}
          onToggleBookmark={() => {}}
          onReport={() => {}}
          mode="test"
        />
      )}

      {/* Submit Button */}
      <View style={styles.navigation}>
        <TouchableOpacity
          style={[styles.submitButton, !selectedOptionId && styles.submitButtonDisabled]}
          onPress={handleNext}
          disabled={!selectedOptionId}
        >
          <Text style={styles.submitButtonText}>
            {currentIndex === questions.length - 1 ? 'Submit Test' : 'Next Question'}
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
  backBtn: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  backBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFF',
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8F9FA',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  timerText: {
    fontSize: 18,
    fontWeight: '700',
  },
  questionCounter: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  progressBar: {
    height: 4,
    backgroundColor: '#E5E5EA',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#007AFF',
  },
  navigation: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    paddingVertical: 16,
    borderRadius: 12,
  },
  submitButtonDisabled: {
    backgroundColor: '#C7C7CC',
  },
  submitButtonText: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '600',
    marginRight: 8,
  },
});
