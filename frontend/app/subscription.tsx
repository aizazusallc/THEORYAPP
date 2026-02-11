import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../src/store/authStore';
import { api } from '../src/services/api';

interface PlanFeature {
  text: string;
  included: boolean;
}

interface Plan {
  id: string;
  name: string;
  price: string;
  period: string;
  description: string;
  features: PlanFeature[];
  popular?: boolean;
  savings?: string;
}

const PLANS: Plan[] = [
  {
    id: 'monthly',
    name: 'Monthly',
    price: '€9.99',
    period: '/month',
    description: 'Perfect for short-term preparation',
    features: [
      { text: 'Access to all categories', included: true },
      { text: 'Unlimited practice tests', included: true },
      { text: 'Official mock exams', included: true },
      { text: 'Progress tracking', included: true },
      { text: 'Audio in all languages', included: true },
      { text: 'Priority support', included: false },
    ],
  },
  {
    id: 'yearly',
    name: 'Yearly',
    price: '€49.99',
    period: '/year',
    description: 'Best value for serious learners',
    popular: true,
    savings: 'Save 58%',
    features: [
      { text: 'Access to all categories', included: true },
      { text: 'Unlimited practice tests', included: true },
      { text: 'Official mock exams', included: true },
      { text: 'Progress tracking', included: true },
      { text: 'Audio in all languages', included: true },
      { text: 'Priority support', included: true },
    ],
  },
  {
    id: 'lifetime',
    name: 'Lifetime',
    price: '€99.99',
    period: 'one-time',
    description: 'Pay once, access forever',
    features: [
      { text: 'Access to all categories', included: true },
      { text: 'Unlimited practice tests', included: true },
      { text: 'Official mock exams', included: true },
      { text: 'Progress tracking', included: true },
      { text: 'Audio in all languages', included: true },
      { text: 'Priority support', included: true },
      { text: 'Future updates included', included: true },
    ],
  },
];

export default function SubscriptionScreen() {
  const router = useRouter();
  const { user, setUser } = useAuthStore();
  const [selectedPlan, setSelectedPlan] = useState<string>('yearly');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubscribe = async () => {
    const plan = PLANS.find(p => p.id === selectedPlan);
    if (!plan) return;

    setIsLoading(true);
    try {
      // Call backend to initiate subscription
      // This will be connected to Stripe/PayPal later
      const response = await api.post('/subscription/create', {
        plan_id: selectedPlan,
        // Payment details will be added when payment gateway is integrated
      });

      if (response.data.success) {
        // Update user subscription status
        setUser({
          ...user!,
          subscription_status: selectedPlan,
        });
        
        Alert.alert(
          'Success!',
          `You are now subscribed to the ${plan.name} plan!`,
          [{ text: 'OK', onPress: () => router.back() }]
        );
      }
    } catch (error: any) {
      // For now, show a message that payment integration is pending
      Alert.alert(
        'Payment Integration Required',
        'Payment gateway (Stripe/PayPal) integration is pending. Please add the required API keys to enable payments.\n\nFor testing, you can manually upgrade users via the admin panel.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleRestorePurchase = async () => {
    setIsLoading(true);
    try {
      const response = await api.post('/subscription/restore');
      if (response.data.subscription_status !== 'free') {
        setUser({
          ...user!,
          subscription_status: response.data.subscription_status,
        });
        Alert.alert('Success', 'Your purchase has been restored!');
      } else {
        Alert.alert('No Purchase Found', 'We could not find any previous purchases.');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to restore purchase. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Upgrade to Premium',
          headerShown: true,
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name="close" size={24} color="#333" />
            </TouchableOpacity>
          ),
        }}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconContainer}>
            <Ionicons name="star" size={40} color="#FFD700" />
          </View>
          <Text style={styles.title}>Unlock Premium</Text>
          <Text style={styles.subtitle}>
            Get unlimited access to all categories, tests, and features
          </Text>
        </View>

        {/* Plans */}
        <View style={styles.plansContainer}>
          {PLANS.map((plan) => (
            <TouchableOpacity
              key={plan.id}
              style={[
                styles.planCard,
                selectedPlan === plan.id && styles.planCardSelected,
                plan.popular && styles.planCardPopular,
              ]}
              onPress={() => setSelectedPlan(plan.id)}
            >
              {plan.popular && (
                <View style={styles.popularBadge}>
                  <Text style={styles.popularText}>MOST POPULAR</Text>
                </View>
              )}
              
              {plan.savings && (
                <View style={styles.savingsBadge}>
                  <Text style={styles.savingsText}>{plan.savings}</Text>
                </View>
              )}

              <View style={styles.planHeader}>
                <View style={styles.radioContainer}>
                  <View style={[
                    styles.radio,
                    selectedPlan === plan.id && styles.radioSelected
                  ]}>
                    {selectedPlan === plan.id && (
                      <View style={styles.radioInner} />
                    )}
                  </View>
                </View>
                <View style={styles.planInfo}>
                  <Text style={styles.planName}>{plan.name}</Text>
                  <View style={styles.priceRow}>
                    <Text style={styles.planPrice}>{plan.price}</Text>
                    <Text style={styles.planPeriod}>{plan.period}</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Features */}
        <View style={styles.featuresContainer}>
          <Text style={styles.featuresTitle}>What's included:</Text>
          {PLANS.find(p => p.id === selectedPlan)?.features.map((feature, index) => (
            <View key={index} style={styles.featureRow}>
              <Ionicons
                name={feature.included ? 'checkmark-circle' : 'close-circle'}
                size={20}
                color={feature.included ? '#34C759' : '#CCC'}
              />
              <Text style={[
                styles.featureText,
                !feature.included && styles.featureTextDisabled
              ]}>
                {feature.text}
              </Text>
            </View>
          ))}
        </View>

        {/* Payment Methods Info */}
        <View style={styles.paymentInfo}>
          <Text style={styles.paymentTitle}>Accepted Payment Methods</Text>
          <View style={styles.paymentIcons}>
            <View style={styles.paymentIcon}>
              <Ionicons name="card" size={24} color="#1A1F71" />
              <Text style={styles.paymentLabel}>Credit Card</Text>
            </View>
            <View style={styles.paymentIcon}>
              <Ionicons name="logo-paypal" size={24} color="#003087" />
              <Text style={styles.paymentLabel}>PayPal</Text>
            </View>
            <View style={styles.paymentIcon}>
              <Ionicons name="logo-apple" size={24} color="#000" />
              <Text style={styles.paymentLabel}>Apple Pay</Text>
            </View>
          </View>
        </View>

        {/* Terms */}
        <Text style={styles.terms}>
          By subscribing, you agree to our Terms of Service and Privacy Policy.
          Subscriptions auto-renew unless cancelled at least 24 hours before the end of the current period.
        </Text>
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.subscribeButton, isLoading && styles.buttonDisabled]}
          onPress={handleSubscribe}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <>
              <Ionicons name="lock-closed" size={20} color="#FFF" />
              <Text style={styles.subscribeButtonText}>
                Subscribe - {PLANS.find(p => p.id === selectedPlan)?.price}
              </Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.restoreButton}
          onPress={handleRestorePurchase}
          disabled={isLoading}
        >
          <Text style={styles.restoreButtonText}>Restore Purchase</Text>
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
  backButton: {
    padding: 8,
    marginLeft: 8,
  },
  content: {
    padding: 16,
    paddingBottom: 160,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FFF9E6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1A1A1A',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
  plansContainer: {
    marginBottom: 24,
  },
  planCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#E0E0E0',
  },
  planCardSelected: {
    borderColor: '#007AFF',
    backgroundColor: '#F0F7FF',
  },
  planCardPopular: {
    borderColor: '#FFD700',
  },
  popularBadge: {
    position: 'absolute',
    top: -10,
    left: 16,
    backgroundColor: '#FFD700',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  popularText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#1A1A1A',
  },
  savingsBadge: {
    position: 'absolute',
    top: -10,
    right: 16,
    backgroundColor: '#34C759',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  savingsText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#FFF',
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  radioContainer: {
    marginRight: 12,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#CCC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioSelected: {
    borderColor: '#007AFF',
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#007AFF',
  },
  planInfo: {
    flex: 1,
  },
  planName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  planPrice: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#007AFF',
  },
  planPeriod: {
    fontSize: 14,
    color: '#666',
    marginLeft: 4,
  },
  featuresContainer: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  featuresTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 16,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  featureText: {
    fontSize: 14,
    color: '#333',
    marginLeft: 12,
  },
  featureTextDisabled: {
    color: '#999',
  },
  paymentInfo: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  paymentTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 12,
    textAlign: 'center',
  },
  paymentIcons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  paymentIcon: {
    alignItems: 'center',
  },
  paymentLabel: {
    fontSize: 10,
    color: '#666',
    marginTop: 4,
  },
  terms: {
    fontSize: 11,
    color: '#999',
    textAlign: 'center',
    lineHeight: 16,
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
  subscribeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
    marginBottom: 12,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  subscribeButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFF',
  },
  restoreButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  restoreButtonText: {
    fontSize: 14,
    color: '#007AFF',
  },
});
