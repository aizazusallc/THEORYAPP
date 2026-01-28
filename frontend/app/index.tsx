import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/contexts/AuthContext';
import * as Linking from 'expo-linking';

export default function SplashScreen() {
  const router = useRouter();
  const { isLoading, isAuthenticated, processSessionId } = useAuth();

  useEffect(() => {
    const handleUrl = async (url: string | null) => {
      if (url) {
        // Check for session_id in URL (Google OAuth callback)
        const sessionIdMatch = url.match(/[#?]session_id=([^&]+)/);
        if (sessionIdMatch) {
          const sessionId = sessionIdMatch[1];
          await processSessionId(sessionId);
          return;
        }
      }
    };

    // Check initial URL
    Linking.getInitialURL().then(handleUrl);

    // Listen for URL changes
    const subscription = Linking.addEventListener('url', (event) => {
      handleUrl(event.url);
    });

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!isLoading) {
      if (isAuthenticated) {
        router.replace('/(main)/home');
      } else {
        router.replace('/(auth)/login');
      }
    }
  }, [isLoading, isAuthenticated]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Theory Test</Text>
      <Text style={styles.subtitle}>Master Your Knowledge</Text>
      <ActivityIndicator size="large" color="#4F46E5" style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#9CA3AF',
    marginBottom: 40,
  },
  loader: {
    marginTop: 20,
  },
});
