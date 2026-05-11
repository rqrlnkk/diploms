/**
 * Экран входа в систему.
 * Слой представления (Presentation Layer) — авторизация.
 */
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useColors } from '../../hooks/useColors';
import { Button, Input } from '../../components/UI';

export default function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!email.trim()) { setError('Введите email'); return; }
    if (!password) { setError('Введите пароль'); return; }
    setError('');
    setLoading(true);
    const result = await login(email.trim(), password);
    setLoading(false);
    if (result.success) {
      router.replace('/(tabs)/schedule');
    } else {
      setError(result.error ?? 'Ошибка входа');
    }
  }

  // Заполнить данные тестового аккаунта
  function fillDemo(role: 'admin' | 'teacher' | 'student') {
    const creds = {
      admin:   { email: 'admin@college.ru',   password: 'admin123' },
      teacher: { email: 'teacher@college.ru', password: 'teacher123' },
      student: { email: 'student@college.ru', password: 'student123' },
    }[role];
    setEmail(creds.email);
    setPassword(creds.password);
    setError('');
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Заголовок */}
        <View style={[styles.header, { backgroundColor: colors.header, paddingTop: insets.top + 40 }]}>
          <View style={styles.logoContainer}>
            <Feather name="book-open" size={36} color="#ffffff" />
          </View>
          <Text style={styles.appTitle}>CollegeBook</Text>
          <Text style={styles.appSubtitle}>Система бронирования аудиторий{'\n'}и учёта посещаемости</Text>
        </View>

        {/* Форма входа */}
        <View style={[styles.form, { backgroundColor: colors.card }]}>
          <Text style={[styles.formTitle, { color: colors.foreground }]}>Вход в систему</Text>

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.errorLight }]}>
              <Feather name="alert-circle" size={14} color={colors.error} />
              <Text style={{ color: colors.error, fontSize: 13, flex: 1 }}>{error}</Text>
            </View>
          ) : null}

          <Input
            label="Email"
            placeholder="user@college.ru"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            icon="mail"
            returnKeyType="next"
          />

          <View style={{ position: 'relative' }}>
            <Input
              label="Пароль"
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              icon="lock"
              returnKeyType="done"
              onSubmitEditing={handleLogin}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={{ position: 'absolute', right: 14, bottom: 13 }}
            >
              <Feather name={showPassword ? 'eye-off' : 'eye'} size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          <Button title="Войти" onPress={handleLogin} loading={loading} size="lg" style={{ marginTop: 8 }} />

          <TouchableOpacity onPress={() => router.push('/(auth)/register')} style={styles.registerLink}>
            <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>
              Нет аккаунта?{' '}
              <Text style={{ color: colors.primary, fontWeight: '600' }}>Зарегистрироваться</Text>
            </Text>
          </TouchableOpacity>
        </View>

        {/* Тестовые аккаунты */}
        <View style={[styles.demoSection, { paddingBottom: insets.bottom + 24 }]}>
          <Text style={{ fontSize: 12, color: colors.mutedForeground, textAlign: 'center', marginBottom: 10 }}>
            Тестовые аккаунты для демонстрации
          </Text>
          <View style={styles.demoRow}>
            {(['admin', 'teacher', 'student'] as const).map(role => {
              const config = {
                admin:   { label: 'Администратор', color: '#7c3aed' },
                teacher: { label: 'Преподаватель',  color: '#15803d' },
                student: { label: 'Студент',        color: '#1d4ed8' },
              }[role];
              return (
                <TouchableOpacity
                  key={role}
                  onPress={() => fillDemo(role)}
                  style={[styles.demoBtn, { borderColor: config.color }]}
                >
                  <Text style={{ color: config.color, fontSize: 11, fontWeight: '600' }}>
                    {config.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    paddingBottom: 40,
    paddingHorizontal: 24,
    gap: 12,
  },
  logoContainer: {
    width: 80, height: 80, borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  appTitle: {
    fontSize: 32, fontWeight: '800', color: '#ffffff', letterSpacing: -0.5,
  },
  appSubtitle: {
    fontSize: 14, color: 'rgba(255,255,255,0.75)', textAlign: 'center', lineHeight: 20,
  },
  form: {
    margin: 16, borderRadius: 20, padding: 24, gap: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 8, elevation: 3,
  },
  formTitle: {
    fontSize: 22, fontWeight: '700', marginBottom: 4,
  },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    padding: 12, borderRadius: 10,
  },
  registerLink: {
    alignItems: 'center', paddingTop: 4,
  },
  demoSection: {
    paddingHorizontal: 24,
  },
  demoRow: {
    flexDirection: 'row', gap: 8, justifyContent: 'center',
  },
  demoBtn: {
    borderWidth: 1.5, borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 6,
  },
});
