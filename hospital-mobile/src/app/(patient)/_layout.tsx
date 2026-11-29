import React, { useEffect } from 'react';
import { ActivityIndicator, BackHandler, Platform, StyleSheet, View } from 'react-native';
import { Redirect, Slot, usePathname, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { SafeAreaView, Edge } from 'react-native-safe-area-context';
import { useAuth } from '@/features/auth/use-auth';
import { resolveSafeNotificationRoute } from '@/features/notifications/push-registration';
import { tokens } from '@/theme/tokens';
import { PatientBottomNav } from '@/components/navigation/PatientBottomNav';

const MAIN_TAB_EDGES: readonly Edge[] = ['top'];
const SUB_SCREEN_EDGES: readonly Edge[] = ['top', 'bottom'];

export default function PatientProtectedLayout() {
  const { status, user } = useAuth();
  const router = useRouter();
  const rawPathname = usePathname();
  const pathname = rawPathname || '';

  // Determine if this is one of the 4 primary tabs
  const cleanPath = pathname.replace(/^\/\(patient\)/, '').toLowerCase();
  const isMainTab =
    cleanPath === '' ||
    cleanPath === '/' ||
    cleanPath === '/appointments' ||
    cleanPath === '/records' ||
    cleanPath === '/account';

  useEffect(() => {
    if (Platform.OS === 'web' || status !== 'signedIn') {
      return;
    }

    try {
      const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response?.notification?.request?.content?.data;
        const targetRoute = resolveSafeNotificationRoute(data);
        router.push(targetRoute as any);
      });

      return () => {
        subscription.remove();
      };
    } catch {
      // Safe no-op on platforms without notification listener support
    }
  }, [status, router]);

  // Android Back Handler: Return to home tab when pressing back from secondary main tabs
  useEffect(() => {
    if (Platform.OS !== 'android' || status !== 'signedIn') return;

    const onBackPress = () => {
      if (cleanPath !== '' && cleanPath !== '/' && isMainTab) {
        router.replace('/(patient)' as never);
        return true;
      }
      return false;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => {
      subscription.remove();
    };
  }, [cleanPath, isMainTab, router, status]);

  if (status === 'loading') {
    return (
      <View style={styles.loading} testID="patient-layout-loading">
        <ActivityIndicator size="large" color={tokens.colors.primary} />
      </View>
    );
  }

  if (status !== 'signedIn' || !user || user.role !== 'ROLE_PATIENT') {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <SafeAreaView
      style={styles.container}
      edges={isMainTab ? MAIN_TAB_EDGES : SUB_SCREEN_EDGES}
    >
      <View style={styles.content}>
        <Slot />
      </View>
      {isMainTab ? <PatientBottomNav currentPath={pathname} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tokens.colors.background,
  },
  content: {
    flex: 1,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.colors.background,
  },
});
