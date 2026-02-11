import { Stack } from 'expo-router';
import { useTheme } from '../../src/context/ThemeContext';

export default function SettingsLayout() {
  const { colors, isDarkMode } = useTheme();
  
  return (
    <Stack 
      screenOptions={{ 
        headerShown: true,
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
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
