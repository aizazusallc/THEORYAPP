import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { api } from '../src/services/api';
import { storage } from '../src/utils/storage';

export default function DebugLoginScreen() {
  const [email, setEmail] = useState('test@test.com');
  const [password, setPassword] = useState('test123');
  const [response, setResponse] = useState('');
  const [tokenInfo, setTokenInfo] = useState('');

  const testLogin = async () => {
    setResponse('Testing login...');
    try {
      // Direct API call
      const result = await api.post('/auth/login', { email, password });
      setResponse(JSON.stringify(result.data, null, 2));
      
      // Check storage
      const storedToken = await storage.getItem('token');
      setTokenInfo(`Token stored: ${storedToken ? 'YES' : 'NO'}\n${storedToken?.substring(0, 50)}...`);
    } catch (error: any) {
      setResponse(`ERROR: ${error.message}\n${JSON.stringify(error.response?.data, null, 2)}`);
    }
  };

  const checkStorage = async () => {
    const token = await storage.getItem('token');
    const user = await storage.getItem('user');
    setTokenInfo(`Token: ${token ? 'EXISTS' : 'NONE'}\nUser: ${user ? 'EXISTS' : 'NONE'}`);
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Debug Login Page</Text>
      
      <TextInput
        style={styles.input}
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
      />
      
      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      
      <TouchableOpacity style={styles.button} onPress={testLogin}>
        <Text style={styles.buttonText}>Test Login</Text>
      </TouchableOpacity>
      
      <TouchableOpacity style={styles.button} onPress={checkStorage}>
        <Text style={styles.buttonText}>Check Storage</Text>
      </TouchableOpacity>
      
      <View style={styles.responseBox}>
        <Text style={styles.label}>Response:</Text>
        <Text style={styles.response}>{response}</Text>
      </View>
      
      <View style={styles.responseBox}>
        <Text style={styles.label}>Storage Info:</Text>
        <Text style={styles.response}>{tokenInfo}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    marginTop: 40,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 12,
    marginBottom: 12,
    borderRadius: 8,
    fontSize: 16,
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
  },
  buttonText: {
    color: '#fff',
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
  },
  responseBox: {
    marginTop: 20,
    padding: 12,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  label: {
    fontWeight: 'bold',
    marginBottom: 8,
  },
  response: {
    fontFamily: 'monospace',
    fontSize: 12,
  },
});
