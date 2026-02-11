import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../src/services/api';
import { TestAttempt, Question } from '../src/types';

export default function ResultsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const attemptId = params.attemptId as string;

  const [attempt, setAttempt] = useState<TestAttempt | null>(null);
  const [questions, setQuestions] = useState<Map<string, Question>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [showReview, setShowReview] = useState(false);

  useEffect(() => {
    loadResults();
  }, [attemptId]);

  const loadResults = async () => {
    try {
      const attemptRes = await api.get(`/attempts/${attemptId}`);
      setAttempt(attemptRes.data);

      // Load questions for review
      const questionIds = attemptRes.data.answers.map((a: any) => a.question_id);
      const questionMap = new Map<string, Question>();
      
      for (const qId of questionIds) {
        try {
          const qRes = await api.get(`/questions/${qId}`);
          questionMap.set(qId, qRes.data);
        } catch (e) {
          console.error('Failed to load question:', qId);
        }
      }
      setQuestions(questionMap);
    } catch (error) {
      console.error('Failed to load results:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getScoreColor = () => {
    if (!attempt) return '#007AFF';
    if (attempt.score_percentage >= 87) return '#34C759';
    if (attempt.score_percentage >= 70) return '#FF9500';
    return '#FF3B30';
  };

  const getResultMessage = () => {
    if (!attempt) return '';
    if (attempt.mode === 'practice') {
      return 'Practice Complete!';
    }
    if (attempt.passed) {
      return 'Congratulations! You Passed!';
    }
    return 'Keep Practicing!';
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!attempt) {
    return (
      <View style={styles.emptyContainer}>
        <Text>Results not found</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Results',
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={styles.headerBtn}>
              <Ionicons name="close" size={24} color="#007AFF" />
            </TouchableOpacity>
          ),
        }}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Score Card */}
        <View style={styles.scoreCard}>
          {attempt.passed !== null && (
            <View style={[styles.badge, { backgroundColor: attempt.passed ? '#34C759' : '#FF3B30' }]}>
              <Ionicons
                name={attempt.passed ? 'checkmark-circle' : 'close-circle'}
                size={20}
                color="#FFF"
              />
              <Text style={styles.badgeText}>
                {attempt.passed ? 'PASSED' : 'NOT PASSED'}
              </Text>
            </View>
          )}

          <Text style={styles.resultMessage}>{getResultMessage()}</Text>

          <View style={[styles.scoreCircle, { borderColor: getScoreColor() }]}>
            <Text style={[styles.scoreValue, { color: getScoreColor() }]}>
              {attempt.score_percentage.toFixed(0)}%
            </Text>
            <Text style={styles.scoreLabel}>Score</Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Ionicons name="checkmark-circle" size={28} color="#34C759" />
              <Text style={styles.statValue}>{attempt.correct_count}</Text>
              <Text style={styles.statLabel}>Correct</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Ionicons name="close-circle" size={28} color="#FF3B30" />
              <Text style={styles.statValue}>{attempt.incorrect_count}</Text>
              <Text style={styles.statLabel}>Incorrect</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Ionicons name="help-circle" size={28} color="#C7C7CC" />
              <Text style={styles.statValue}>
                {attempt.total_questions - attempt.correct_count - attempt.incorrect_count}
              </Text>
              <Text style={styles.statLabel}>Skipped</Text>
            </View>
          </View>
        </View>

        {/* Review Toggle */}
        <TouchableOpacity
          style={styles.reviewToggle}
          onPress={() => setShowReview(!showReview)}
        >
          <Ionicons name="list" size={24} color="#007AFF" />
          <Text style={styles.reviewToggleText}>
            {showReview ? 'Hide Review' : 'Review Answers'}
          </Text>
          <Ionicons
            name={showReview ? 'chevron-up' : 'chevron-down'}
            size={24}
            color="#007AFF"
          />
        </TouchableOpacity>

        {/* Review List */}
        {showReview && (
          <View style={styles.reviewList}>
            {attempt.answers.map((answer, index) => {
              const question = questions.get(answer.question_id);
              if (!question) return null;

              const selectedOption = question.options.find(
                (o) => o.id === answer.selected_option_id
              );
              const correctOption = question.options.find((o) => o.is_correct);

              return (
                <View key={index} style={styles.reviewItem}>
                  <View style={styles.reviewHeader}>
                    <Text style={styles.reviewNumber}>Q{index + 1}</Text>
                    <Ionicons
                      name={answer.is_correct ? 'checkmark-circle' : 'close-circle'}
                      size={24}
                      color={answer.is_correct ? '#34C759' : '#FF3B30'}
                    />
                  </View>
                  <Text style={styles.reviewQuestion} numberOfLines={2}>
                    {question.text}
                  </Text>
                  <View style={styles.reviewAnswers}>
                    <View style={styles.reviewAnswer}>
                      <Text style={styles.reviewAnswerLabel}>Your answer:</Text>
                      <Text
                        style={[
                          styles.reviewAnswerText,
                          { color: answer.is_correct ? '#34C759' : '#FF3B30' },
                        ]}
                        numberOfLines={1}
                      >
                        {selectedOption?.text || 'No answer'}
                      </Text>
                    </View>
                    {!answer.is_correct && (
                      <View style={styles.reviewAnswer}>
                        <Text style={styles.reviewAnswerLabel}>Correct:</Text>
                        <Text style={[styles.reviewAnswerText, { color: '#34C759' }]} numberOfLines={1}>
                          {correctOption?.text}
                        </Text>
                      </View>
                    )}
                  </View>
                  {question.explanation_text && (
                    <View style={styles.reviewExplanation}>
                      <Ionicons name="bulb" size={16} color="#FF9500" />
                      <Text style={styles.reviewExplanationText} numberOfLines={2}>
                        {question.explanation_text}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.replace('/(tabs)')}
          >
            <Ionicons name="home" size={24} color="#FFF" />
            <Text style={styles.primaryButtonText}>Back to Home</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => router.back()}
          >
            <Ionicons name="refresh" size={24} color="#007AFF" />
            <Text style={styles.secondaryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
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
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerBtn: {
    padding: 8,
  },
  scrollContent: {
    padding: 16,
  },
  scoreCard: {
    backgroundColor: '#FFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    marginBottom: 16,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 8,
    marginBottom: 16,
  },
  badgeText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  resultMessage: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 24,
    textAlign: 'center',
  },
  scoreCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  scoreValue: {
    fontSize: 48,
    fontWeight: '700',
  },
  scoreLabel: {
    fontSize: 16,
    color: '#666',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#E5E5EA',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1C1C1E',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 13,
    color: '#666',
    marginTop: 4,
  },
  reviewToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    gap: 12,
  },
  reviewToggleText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  reviewList: {
    gap: 12,
    marginBottom: 24,
  },
  reviewItem: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  reviewNumber: {
    fontSize: 14,
    fontWeight: '700',
    color: '#007AFF',
  },
  reviewQuestion: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 12,
    lineHeight: 20,
  },
  reviewAnswers: {
    gap: 8,
  },
  reviewAnswer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewAnswerLabel: {
    fontSize: 13,
    color: '#666',
    width: 90,
  },
  reviewAnswerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  reviewExplanation: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFF9E6',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
  },
  reviewExplanationText: {
    flex: 1,
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
  },
  actions: {
    gap: 12,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 16,
    gap: 12,
  },
  primaryButtonText: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '600',
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 16,
    gap: 12,
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  secondaryButtonText: {
    color: '#007AFF',
    fontSize: 17,
    fontWeight: '600',
  },
});
