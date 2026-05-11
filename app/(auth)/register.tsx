/**
 * Экран регистрации пользователя.
 * Поддерживает роли: студент, преподаватель, администратор.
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
import { createUser, getUserByEmail } from '../../services/database';
import { UserRole } from '../../models/types';

const ROLES: { value: UserRole; label: string; description: string; color: string }[] = [
  { value: 'student', label: 'Студент', description: 'Просмотр расписания и посещаемости', color: '#1d4ed8' },
  { value: 'teacher', label: 'Преподаватель', description: 'Бронирование аудиторий и управление занятиями', color: '#15803d' },
  { value: 'admin', label: 'Администратор', description: 'Полный доступ к системе', color: '#7c3aed' },
];

export default function RegisterScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { login } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [groupName, setGroupName] = useState('');
  const [rfidCard, setRfidCard] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    // Валидация
    if (!name.trim()) { setError('Введите ваше имя'); return; }
    if (!email.trim()) { setError('Введите email'); return; }
    if (!email.includes('@')) { setError('Некорректный email'); return; }
    if (password.length < 6) { setError('Пароль должен содержать минимум 6 символов'); return; }
    if (password !== confirmPassword) { setError('Пароли не совпадают'); return; }
    if (role === 'student' && !groupName.trim()) { setError('Введите номер группы'); return; }

    setError('');
    setLoading(true);

    try {
      // Проверка уникальности email
      const existing = await getUserByEmail(email.trim().toLowerCase());
      if (existing) {
        setError('Пользователь с таким email уже существует');
        setLoading(false);
        return;
      }

      // Создание пользователя
      await createUser(
        name.trim(),
        email.trim().toLowerCase(),
        password,
        role,
        role === 'student' ? groupName.trim() : undefined,
        rfidCard.trim() || undefined,
      );

      // Автоматический вход
      await login(email.trim().toLowerCase(), password);
      router.replace('/(tabs)/schedule');
    } catch (e) {
      setError('Ошибка при регистрации. Попробуйте снова.');
    } finally {
      setLoading(false);
    }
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
        <View style={[styles.header, { backgroundColor: colors.header, paddingTop: insets.top + 20 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="arrow-left" size={22} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Регистрация</Text>
          <Text style={styles.headerSubtitle}>Создайте аккаунт в системе CollegeBook</Text>
        </View>

        <View style={[styles.form, { backgroundColor: colors.card }]}>
          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.errorLight }]}>
              <Feather name="alert-circle" size={14} color={colors.error} />
              <Text style={{ color: colors.error, fontSize: 13, flex: 1 }}>{error}</Text>
            </View>
          ) : null}

          <Input label="ФИО" placeholder="Иванов Иван Иванович" value={name}
            onChangeText={setName} icon="user" autoCapitalize="words" />

          <Input label="Email" placeholder="user@college.ru" value={email}
            onChangeText={setEmail} keyboardType="email-address"
            autoCapitalize="none" icon="mail" />

          {/* Выбор роли */}
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '500', color: colors.mutedForeground, marginLeft: 2 }}>
              Роль в системе
            </Text>
            {ROLES.map(r => (
              <TouchableOpacity
                key={r.value}
                onPress={() => setRole(r.value)}
                style={[styles.roleBtn, {
                  borderColor: role === r.value ? r.color : colors.border,
                  backgroundColor: role === r.value ? `${r.color}11` : colors.card,
                }]}
              >
                <View style={[styles.roleRadio, {
                  borderColor: role === r.value ? r.color : colors.inputBorder,
                  backgroundColor: role === r.value ? r.color : 'transparent',
                }]}>
                  {role === r.value && <View style={styles.roleRadioDot} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: role === r.value ? r.color : colors.foreground }}>
                    {r.label}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 1 }}>
                    {r.description}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          {/* Группа (только для студентов) */}
          {role === 'student' && (
            <Input label="Группа" placeholder="Например: ИТ-21"
              value={groupName} onChangeText={setGroupName}
              icon="users" autoCapitalize="characters" />
          )}

          {/* RFID-карта (опционально) */}
          <Input label="Номер RFID-карты (необязательно)"
            placeholder="Например: RFID-STU-103"
            value={rfidCard} onChangeText={setRfidCard}
            icon="credit-card" autoCapitalize="characters" />

          <View style={{ gap: 8 }}>
            <View style={{ position: 'relative' }}>
              <Input label="Пароль" placeholder="Минимум 6 символов"
                value={password} onChangeText={setPassword}
                secureTextEntry={!showPassword} icon="lock" />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={{ position: 'absolute', right: 14, bottom: 13 }}
              >
                <Feather name={showPassword ? 'eye-off' : 'eye'} size={18} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>
            <Input label="Подтверждение пароля" placeholder="Повторите пароль"
              value={confirmPassword} onChangeText={setConfirmPassword}
              secureTextEntry={!showPassword} icon="lock" />
          </View>

          <Button title="Зарегистрироваться" onPress={handleRegister} loading={loading} size="lg" style={{ marginTop: 4 }} />

          <TouchableOpacity onPress={() => router.back()} style={{ alignItems: 'center', paddingTop: 4 }}>
            <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>
              Уже есть аккаунт?{' '}
              <Text style={{ color: colors.primary, fontWeight: '600' }}>Войти</Text>
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: insets.bottom + 24 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 8,
  },
  backBtn: {
    marginBottom: 8, width: 40, height: 40, alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#ffffff' },
  headerSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.75)' },
  form: {
    margin: 16, borderRadius: 20, padding: 24, gap: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 8, elevation: 3,
  },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    padding: 12, borderRadius: 10,
  },
  roleBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 12, borderRadius: 12, borderWidth: 1.5,
  },
  roleRadio: {
    width: 20, height: 20, borderRadius: 10, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  roleRadioDot: {
    width: 8, height: 8, borderRadius: 4, backgroundColor: '#ffffff',
  },
});
