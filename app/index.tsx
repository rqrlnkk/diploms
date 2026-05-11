/**
 * Корневой экран — перенаправляет на логин или главный экран
 * в зависимости от состояния авторизации.
 */
import { Redirect } from 'expo-router';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useColors } from '../hooks/useColors';

export default function IndexScreen() {
  const { user, isLoading } = useAuth();
  const colors = useColors();

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Перенаправление в зависимости от авторизации
  return user ? <Redirect href="/(tabs)/schedule" /> : <Redirect href="/(auth)/login" />;
}
