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

interface LegalContent {
  privacy_policy: string;
  terms_of_service: string;
  last_updated: string;
}

const DEFAULT_PRIVACY = `
Privacy Policy

Last updated: January 2025

1. Information We Collect

We collect information you provide directly to us, such as when you create an account, use our services, or contact us for support.

• Account Information: Email address, name, and password.
• Usage Data: Your practice history, test scores, and learning progress.
• Device Information: Device type, operating system, and app version.

2. How We Use Your Information

We use the information we collect to:
• Provide, maintain, and improve our services
• Track your learning progress and personalize your experience
• Send you technical notices and support messages
• Respond to your comments and questions

3. Data Security

We implement appropriate security measures to protect your personal information. Your data is encrypted in transit and at rest.

4. Data Retention

We retain your account information for as long as your account is active. You can request deletion of your account at any time.

5. Your Rights

You have the right to:
• Access your personal data
• Correct inaccurate data
• Request deletion of your data
• Export your data

6. Contact Us

If you have questions about this Privacy Policy, please contact us at:
support@theorytest.ie
`;

const DEFAULT_TERMS = `
Terms of Service

Last updated: January 2025

1. Acceptance of Terms

By using Theory Test Ireland, you agree to these Terms of Service and our Privacy Policy.

2. Description of Service

Theory Test Ireland provides study materials and practice tests to help users prepare for the Irish driving theory test. Our service is for educational purposes only.

3. User Accounts

You are responsible for:
• Maintaining the security of your account
• All activities that occur under your account
• Providing accurate account information

4. Subscriptions and Payments

• Subscriptions are billed through the App Store or Google Play
• Subscriptions auto-renew unless cancelled 24 hours before the end of the current period
• Refunds are handled according to store policies

5. Intellectual Property

All content in the app is owned by or licensed to Theory Test Ireland. You may not copy, modify, or distribute our content without permission.

6. Disclaimer

Our practice materials are designed to help you prepare for the theory test but do not guarantee passing. Always refer to official RSA materials.

7. Limitation of Liability

Theory Test Ireland is provided "as is" without warranties of any kind. We are not liable for any damages arising from your use of the app.

8. Changes to Terms

We may update these terms from time to time. Continued use of the app after changes constitutes acceptance of the new terms.

9. Contact

For questions about these terms, contact us at:
support@theorytest.ie
`;

export default function TermsScreen() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'privacy' | 'terms'>('privacy');
  const [content, setContent] = useState<LegalContent | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadContent();
  }, []);

  const loadContent = async () => {
    try {
      const response = await api.get('/content/legal');
      setContent(response.data);
    } catch (error) {
      // Use defaults
      setContent({
        privacy_policy: DEFAULT_PRIVACY,
        terms_of_service: DEFAULT_TERMS,
        last_updated: 'January 2025',
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <Stack.Screen
          options={{
            title: 'Terms & Privacy',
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
          title: 'Terms & Privacy',
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
              <Ionicons name="arrow-back" size={24} color="#007AFF" />
            </TouchableOpacity>
          ),
        }}
      />

      {/* Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'privacy' && styles.tabActive]}
          onPress={() => setActiveTab('privacy')}
        >
          <Ionicons
            name="shield-checkmark"
            size={20}
            color={activeTab === 'privacy' ? '#007AFF' : '#666'}
          />
          <Text style={[styles.tabText, activeTab === 'privacy' && styles.tabTextActive]}>
            Privacy Policy
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'terms' && styles.tabActive]}
          onPress={() => setActiveTab('terms')}
        >
          <Ionicons
            name="document-text"
            size={20}
            color={activeTab === 'terms' ? '#007AFF' : '#666'}
          />
          <Text style={[styles.tabText, activeTab === 'terms' && styles.tabTextActive]}>
            Terms of Service
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.contentCard}>
          <Text style={styles.lastUpdated}>
            Last updated: {content?.last_updated || 'January 2025'}
          </Text>
          <Text style={styles.contentText}>
            {activeTab === 'privacy'
              ? content?.privacy_policy || DEFAULT_PRIVACY
              : content?.terms_of_service || DEFAULT_TERMS}
          </Text>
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
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#F8F9FA',
    gap: 8,
  },
  tabActive: {
    backgroundColor: '#E3F2FD',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  tabTextActive: {
    color: '#007AFF',
  },
  scrollContent: {
    padding: 16,
  },
  contentCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 20,
  },
  lastUpdated: {
    fontSize: 13,
    color: '#999',
    marginBottom: 16,
  },
  contentText: {
    fontSize: 15,
    color: '#1C1C1E',
    lineHeight: 24,
  },
});
