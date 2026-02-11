import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/services/api';

interface FAQ {
  id: string;
  question: string;
  answer: string;
  category: string;
}

const DEFAULT_FAQS: FAQ[] = [
  {
    id: '1',
    question: 'How do I use the practice mode?',
    answer: 'In practice mode, you can answer questions at your own pace. After selecting an answer, you\'ll see if it\'s correct and can view the explanation. You can bookmark questions for later review.',
    category: 'Getting Started',
  },
  {
    id: '2',
    question: 'What\'s the difference between Test and Official Mock Exam?',
    answer: 'Test mode simulates exam conditions with a timer but allows you to review questions. Official Mock Exam replicates the real test experience with the exact number of questions and time limit.',
    category: 'Exam Modes',
  },
  {
    id: '3',
    question: 'How do audio languages work?',
    answer: 'You can select your preferred audio language in Settings > Audio Language. When audio is available in your selected language, it will play automatically. If not available, it falls back to English.',
    category: 'Audio',
  },
  {
    id: '4',
    question: 'What does Premium include?',
    answer: 'Premium gives you access to all 1000+ questions, official mock exams, detailed explanations, audio in 25+ languages, progress tracking, and an ad-free experience.',
    category: 'Subscription',
  },
  {
    id: '5',
    question: 'How do I cancel my subscription?',
    answer: 'To cancel your subscription, go to your device\'s App Store (iOS) or Google Play Store (Android) settings and manage your subscriptions from there.',
    category: 'Subscription',
  },
  {
    id: '6',
    question: 'Can I use the app offline?',
    answer: 'Yes! Once questions are loaded, you can practice offline. However, your progress will sync when you\'re back online.',
    category: 'General',
  },
];

export default function HelpScreen() {
  const router = useRouter();
  const [faqs, setFaqs] = useState<FAQ[]>(DEFAULT_FAQS);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    loadFAQs();
  }, []);

  const loadFAQs = async () => {
    try {
      const response = await api.get('/content/faqs');
      if (response.data && response.data.length > 0) {
        setFaqs(response.data);
      }
    } catch (error) {
      // Use default FAQs if API fails
      console.log('Using default FAQs');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const categories = [...new Set(faqs.map(f => f.category))];

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen
          options={{
            title: 'Help Center',
            headerLeft: () => (
              <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
                <Ionicons name="arrow-back" size={24} color="#007AFF" />
              </TouchableOpacity>
            ),
          }}
        />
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
          title: 'Help Center',
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
              <Ionicons name="arrow-back" size={24} color="#007AFF" />
            </TouchableOpacity>
          ),
        }}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconBox}>
            <Ionicons name="help-buoy" size={40} color="#007AFF" />
          </View>
          <Text style={styles.title}>How can we help?</Text>
          <Text style={styles.subtitle}>Find answers to common questions below</Text>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.quickAction}
            onPress={() => router.push('/settings/contact')}
          >
            <View style={[styles.quickIcon, { backgroundColor: '#34C75915' }]}>
              <Ionicons name="chatbubble" size={24} color="#34C759" />
            </View>
            <Text style={styles.quickText}>Contact Support</Text>
          </TouchableOpacity>
        </View>

        {/* FAQs */}
        {categories.map((category) => (
          <View key={category} style={styles.categorySection}>
            <Text style={styles.categoryTitle}>{category}</Text>
            {faqs
              .filter((f) => f.category === category)
              .map((faq) => (
                <TouchableOpacity
                  key={faq.id}
                  style={styles.faqItem}
                  onPress={() => toggleExpand(faq.id)}
                  activeOpacity={0.7}
                >
                  <View style={styles.faqHeader}>
                    <Text style={styles.faqQuestion}>{faq.question}</Text>
                    <Ionicons
                      name={expandedId === faq.id ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color="#666"
                    />
                  </View>
                  {expandedId === faq.id && (
                    <Text style={styles.faqAnswer}>{faq.answer}</Text>
                  )}
                </TouchableOpacity>
              ))}
          </View>
        ))}

        {/* Contact CTA */}
        <View style={styles.contactCTA}>
          <Text style={styles.ctaText}>Still need help?</Text>
          <TouchableOpacity
            style={styles.ctaButton}
            onPress={() => router.push('/settings/contact')}
          >
            <Ionicons name="mail" size={20} color="#FFF" />
            <Text style={styles.ctaButtonText}>Contact Us</Text>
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
  headerBtn: {
    padding: 8,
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
    alignItems: 'center',
    marginBottom: 24,
  },
  iconBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E3F2FD',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: '#666',
  },
  quickActions: {
    flexDirection: 'row',
    marginBottom: 24,
  },
  quickAction: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  quickIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1C1C1E',
  },
  categorySection: {
    marginBottom: 24,
  },
  categoryTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  faqItem: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  faqQuestion: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#1C1C1E',
    marginRight: 8,
  },
  faqAnswer: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
  },
  contactCTA: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginTop: 8,
  },
  ctaText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#666',
    marginBottom: 16,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  ctaButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
