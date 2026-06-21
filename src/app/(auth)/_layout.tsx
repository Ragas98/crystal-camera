import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="splash" />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen
        name="forgot-password"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="reset-password"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
          gestureEnabled: false, // must complete or cancel explicitly
        }}
      />
    </Stack>
  );
}
