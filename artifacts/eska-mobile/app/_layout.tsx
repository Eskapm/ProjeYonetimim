import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router, Stack, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { ProjectProvider } from "@/context/ProjectContext";
import { SessionExpiredError, triggerSessionExpired } from "@/lib/api";

SplashScreen.preventAutoHideAsync();

function isSessionExpiredError(error: unknown): boolean {
  return error instanceof SessionExpiredError;
}

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError(error) {
      if (isSessionExpiredError(error)) {
        triggerSessionExpired();
      }
    },
  }),
  mutationCache: new MutationCache({
    onError(error) {
      if (isSessionExpiredError(error)) {
        triggerSessionExpired();
      }
    },
  }),
});

function RootLayoutNav() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (isLoading) return;
    const onLoginScreen = segments[0] === "login";
    if (!user && !onLoginScreen) {
      router.replace("/login");
    } else if (user && onLoginScreen) {
      router.replace("/(tabs)");
    }
  }, [user, isLoading, segments]);

  const headerStyle = { backgroundColor: "#0d6dc5" } as const;
  const headerTintColor = "#ffffff";
  const headerTitleStyle = { fontWeight: "600" as const, fontSize: 17 };

  return (
    <Stack
      screenOptions={{
        headerBackTitle: "Geri",
        headerStyle,
        headerTintColor,
        headerTitleStyle,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />

      {/* Finance module screens */}
      <Stack.Screen name="transaction-list" options={{ title: "İşlemler" }} />
      <Stack.Screen name="invoices" options={{ title: "Faturalar" }} />
      <Stack.Screen name="budget" options={{ title: "Bütçe" }} />
      <Stack.Screen name="contracts" options={{ title: "Sözleşmeler" }} />
      <Stack.Screen name="hakedis" options={{ title: "Hakediş" }} />
      <Stack.Screen name="payment-plans" options={{ title: "Ödeme Planları" }} />
      <Stack.Screen name="reports" options={{ title: "Raporlar" }} />

      {/* Field module screens */}
      <Stack.Screen name="site-diary" options={{ title: "Şantiye Defteri" }} />
      <Stack.Screen name="timesheet" options={{ title: "Puantaj" }} />
      <Stack.Screen name="work-schedule" options={{ title: "İş Programı" }} />

      {/* People / Other */}
      <Stack.Screen name="customers" options={{ title: "Müşteriler" }} />
      <Stack.Screen name="subcontractors" options={{ title: "Taşeronlar" }} />
      <Stack.Screen name="documents" options={{ title: "Dokümanlar" }} />
      <Stack.Screen name="team" options={{ title: "Takım" }} />
      <Stack.Screen name="subscription" options={{ title: "Abonelik" }} />
      <Stack.Screen name="admin" options={{ title: "Admin Paneli" }} />

      {/* Project detail */}
      <Stack.Screen name="project/[id]" options={{ title: "Proje Detayı" }} />

      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <ProjectProvider>
              <GestureHandlerRootView>
                <KeyboardProvider>
                  <RootLayoutNav />
                </KeyboardProvider>
              </GestureHandlerRootView>
            </ProjectProvider>
          </AuthProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
