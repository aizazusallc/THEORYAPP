import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/services/api';
import { ProgressSummary } from '../../src/types';

export default function ProgressScreen() {
  const [summary, setSummary] = useState<ProgressSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadProgress();
  }, []);

  const loadProgress = async () => {
    try {
      const response = await api.get('/progress/summary');
      setSummary(response.data);
    } catch (error) {
      console.error('Failed to load progress:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadProgress();
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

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
          <Text style={styles.title}>Your Progress</Text>
          <Text style={styles.subtitle}>Track your learning journey</Text>
        </View>

        {/* Main Stats */}
        <View style={styles.mainStatsContainer}>
          <View style={styles.accuracyCircle}>
            <Text style={styles.accuracyValue}>
              {summary?.accuracy_percentage?.toFixed(0) || 0}%
            </Text>
            <Text style={styles.accuracyLabel}>Accuracy</Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Ionicons name="flame" size={24} color="#FF9500" />
              <Text style={styles.statValue}>{summary?.streak_days || 0}</Text>
              <Text style={styles.statLabel}>Day Streak</Text>
            </View>
            <View style={styles.statItem}>
              <Ionicons name="checkmark-done" size={24} color="#34C759" />
              <Text style={styles.statValue}>{summary?.total_questions_answered || 0}</Text>
              <Text style={styles.statLabel}>Questions</Text>
            </View>
            <View style={styles.statItem}>
              <Ionicons name="time" size={24} color="#007AFF" />
              <Text style={styles.statValue}>{formatTime(summary?.total_time_seconds || 0)}</Text>
              <Text style={styles.statLabel}>Study Time</Text>
            </View>
          </View>
        </View>

        {/* Results Overview */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Results Overview</Text>
          <View style={styles.resultsCard}>
            <View style={styles.resultItem}>
              <View style={[styles.resultDot, { backgroundColor: '#34C759' }]} />
              <Text style={styles.resultLabel}>Correct</Text>
              <Text style={[styles.resultValue, { color: '#34C759' }]}>
                {summary?.total_correct || 0}
              </Text>
            </View>
            <View style={styles.resultDivider} />
            <View style={styles.resultItem}>
              <View style={[styles.resultDot, { backgroundColor: '#FF3B30' }]} />
              <Text style={styles.resultLabel}>Incorrect</Text>
              <Text style={[styles.resultValue, { color: '#FF3B30' }]}>
                {Math.max((summary?.total_questions_answered || 0) - (summary?.total_correct || 0), 0)}
              </Text>
            </View>
            <View style={styles.resultDivider} />
            <View style={styles.resultItem}>
              <View style={[styles.resultDot, { backgroundColor: '#007AFF' }]} />
              <Text style={styles.resultLabel}>Tests Taken</Text>
              <Text style={[styles.resultValue, { color: '#007AFF' }]}>
                {summary?.total_attempts || 0}
              </Text>
            </View>
          </View>
        </View>

        {/* Weak Topics */}
        {summary?.weak_topics && summary.weak_topics.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Areas to Improve</Text>
            {summary.weak_topics.slice(0, 5).map((topic, index) => (
              <View key={index} style={styles.weakTopicItem}>
                <View style={styles.weakTopicIcon}>
                  <Ionicons name="warning" size={20} color="#FF9500" />
                </View>
                <View style={styles.weakTopicContent}>
                  <Text style={styles.weakTopicName}>{topic.subcategory_name}</Text>
                  <View style={styles.weakTopicBar}>
                    <View
                      style={[
                        styles.weakTopicFill,
                        { width: `${topic.mastery_level * 100}%` },
                      ]}
                    />
                  </View>
                </View>
                <Text style={styles.weakTopicPercent}>
                  {(topic.mastery_level * 100).toFixed(0)}%
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Achievements */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Achievements</Text>
          <View style={styles.achievementsGrid}>
            <View style={styles.achievementItem}>
              <View style={[styles.achievementIcon, { backgroundColor: '#E3F2FD' }]}>
                <Ionicons name="star" size={28} color="#007AFF" />
              </View>
              <Text style={styles.achievementName}>First Steps</Text>
              <Text style={styles.achievementDesc}>Complete 1 test</Text>
            </View>
            <View style={styles.achievementItem}>
              <View style={[styles.achievementIcon, { backgroundColor: '#FFF3E0' }]}>
                <Ionicons name="flame" size={28} color="#FF9500" />
              </View>
              <Text style={styles.achievementName}>On Fire</Text>
              <Text style={styles.achievementDesc}>7 day streak</Text>
            </View>
            <View style={styles.achievementItem}>
              <View style={[styles.achievementIcon, { backgroundColor: '#E8F5E9' }]}>
                <Ionicons name="ribbon" size={28} color="#34C759" />
              </View>
              <Text style={styles.achievementName}>Champion</Text>
              <Text style={styles.achievementDesc}>90% accuracy</Text>
            </View>
          </View>
        </View>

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
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    color: '#666',
  },
  mainStatsContainer: {
    backgroundColor: '#FFF',
    marginHorizontal: 16,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    marginBottom: 24,
  },
  accuracyCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 8,
    borderColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  accuracyValue: {
    fontSize: 36,
    fontWeight: '700',
    color: '#007AFF',
  },
  accuracyLabel: {
    fontSize: 14,
    color: '#666',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1C1C1E',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 13,
    color: '#666',
    marginTop: 4,
  },
  section: {
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 16,
  },
  resultsCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  resultItem: {
    alignItems: 'center',
  },
  resultDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginBottom: 8,
  },
  resultLabel: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  resultValue: {
    fontSize: 24,
    fontWeight: '700',
  },
  resultDivider: {
    width: 1,
    backgroundColor: '#E5E5EA',
  },
  weakTopicItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  weakTopicIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFF3E0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  weakTopicContent: {
    flex: 1,
  },
  weakTopicName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 6,
  },
  weakTopicBar: {
    height: 6,
    backgroundColor: '#E5E5EA',
    borderRadius: 3,
    overflow: 'hidden',
  },
  weakTopicFill: {
    height: '100%',
    backgroundColor: '#FF9500',
    borderRadius: 3,
  },
  weakTopicPercent: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FF9500',
    marginLeft: 12,
  },
  achievementsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  achievementItem: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    marginHorizontal: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  achievementIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  achievementName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 4,
  },
  achievementDesc: {
    fontSize: 11,
    color: '#999',
    textAlign: 'center',
  },
  bottomSpacer: {
    height: 100,
  },
});
