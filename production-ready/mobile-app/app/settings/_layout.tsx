import { Stack } from 'expo-router';

export default function SettingsLayout() {
  return (
    <Stack screenOptions={{ headerShown: true }}>
      <Stack.Screen name="audio-language" options={{ title: 'Audio Language' }} />
      <Stack.Screen name="audio-speed" options={{ title: 'Audio Speed' }} />
      <Stack.Screen name="appearance" options={{ title: 'Appearance' }} />
      <Stack.Screen name="premium" options={{ title: 'Premium' }} />
      <Stack.Screen name="help" options={{ title: 'Help Center' }} />
      <Stack.Screen name="contact" options={{ title: 'Contact Us' }} />
      <Stack.Screen name="terms" options={{ title: 'Terms & Privacy' }} />
    </Stack>
  );
}
