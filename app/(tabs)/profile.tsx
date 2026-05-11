/**
 * Экран личного кабинета пользователя.
 * Отображает профиль, статистику, роль, RFID-карту и историю.
 */
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useColors } from '../../hooks/useColors';
import { Badge, Card, Divider, EmptyState, InfoRow, RoleBadge, StatusBadge } from '../../components/UI';
import {
  getAttendanceStats,
  getUserAttendance,
  getUserBookings,
} from '../../services/database';
import { AttendanceRecord, Booking } from '../../models/types';

// Форматирование даты
function formatDate(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split('-');
    return `${d}.${m}.${y}`;
  } catch { return dateStr; }
}

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ru-RU', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
    });
  } catch { return iso; }
}

// ── Карточка статистики ───────────────────────────────────────────────────────

function StatCard({ value, label, color }: { value: string | number; label: string; color: string }) {
  const colors = useColors();
  return (
    <View style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

// ── Главный экран ─────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();

  const [stats, setStats] = useState({ total: 0, present: 0, late: 0, percentage: 0 });
  const [recentAttendance, setRecentAttendance] = useState<AttendanceRecord[]>([]);
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [activeSection, setActiveSection] = useState<'attendance' | 'bookings'>('attendance');

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [s, att, bkn] = await Promise.all([
        getAttendanceStats(user.id),
        getUserAttendance(user.id),
        getUserBookings(user.id),
      ]);
      setStats(s);
      setRecentAttendance(att.slice(0, 10));
      setRecentBookings(bkn.slice(0, 10));
    } catch { /* silent */ } finally {
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  function handleLogout() {
    Alert.alert(
      'Выход из системы',
      'Вы уверены, что хотите выйти?',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Выйти', style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/(auth)/login');
          },
        },
      ]
    );
  }

  if (!user) return null;

  const roleLabel = { student: 'Студент', teacher: 'Преподаватель', admin: 'Администратор' }[user.role] ?? user.role;
  const roleIcon = { student: 'user' as const, teacher: 'book-open' as const, admin: 'shield' as const }[user.role] ?? 'user' as const;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 20) + 80 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={colors.primary} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Шапка профиля */}
      <View style={[styles.profileHeader, {
        backgroundColor: colors.header,
        paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 20),
      }]}>
        {/* Аватар */}
        <View style={styles.avatarContainer}>
          <View style={[styles.avatar, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
            <Feather name={roleIcon} size={36} color="#ffffff" />
          </View>
          <View style={[styles.roleDot, { backgroundColor: colors.success }]} />
        </View>

        <Text style={styles.profileName}>{user.name}</Text>
        <Text style={styles.profileEmail}>{user.email}</Text>
        <View style={styles.badgesRow}>
          <RoleBadge role={user.role} />
          {user.groupName && <Badge label={user.groupName} />}
        </View>
      </View>

      {/* Основная информация */}
      <View style={styles.section}>
        <Card style={{ gap: 4 }}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Информация</Text>
          <Divider style={{ marginVertical: 8 }} />
          <InfoRow icon="user" label="ФИО" value={user.name} />
          <InfoRow icon="mail" label="Email" value={user.email} />
          <InfoRow icon="shield" label="Роль" value={roleLabel} />
          {user.groupName && <InfoRow icon="users" label="Группа" value={user.groupName} />}
          {user.rfidCard && <InfoRow icon="credit-card" label="RFID-карта" value={user.rfidCard} />}
          {!user.rfidCard && (
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 4 }}>
              <Feather name="credit-card" size={14} color={colors.mutedForeground} />
              <Text style={{ fontSize: 13, color: colors.mutedForeground }}>
                RFID-карта не привязана
              </Text>
            </View>
          )}
        </Card>
      </View>

      {/* Статистика посещаемости (только для студентов) */}
      {user.role === 'student' && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Посещаемость</Text>
          <View style={styles.statsGrid}>
            <StatCard value={stats.total} label="Всего занятий" color={colors.primary} />
            <StatCard value={stats.present} label="Присутствовал" color={colors.success} />
            <StatCard value={stats.late} label="Опоздал" color={colors.warning} />
            <StatCard value={`${stats.percentage}%`} label="Процент" color={colors.accent} />
          </View>

          {/* Прогресс-бар */}
          {stats.total > 0 && (
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: colors.foreground }}>Общий процент</Text>
                <Text style={{ fontSize: 14, fontWeight: '700', color: stats.percentage >= 75 ? colors.success : colors.warning }}>
                  {stats.percentage}%
                </Text>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                <View style={[styles.progressFill, {
                  width: `${Math.min(stats.percentage, 100)}%`,
                  backgroundColor: stats.percentage >= 75 ? colors.success : colors.warning,
                }]} />
              </View>
              <Text style={{ fontSize: 11, color: colors.mutedForeground, marginTop: 6 }}>
                {stats.percentage >= 75
                  ? 'Отличная посещаемость! Продолжайте в том же духе.'
                  : 'Посещаемость ниже нормы (75%). Обратитесь к куратору.'}
              </Text>
            </Card>
          )}
        </View>
      )}

      {/* История */}
      <View style={styles.section}>
        {/* Переключатель */}
        <View style={[styles.sectionToggle, { backgroundColor: colors.secondary }]}>
          {[
            { key: 'attendance', label: 'Посещаемость' },
            { key: 'bookings', label: 'Бронирования' },
          ].map(opt => (
            <TouchableOpacity
              key={opt.key}
              onPress={() => setActiveSection(opt.key as any)}
              style={[styles.sectionToggleBtn, {
                backgroundColor: activeSection === opt.key ? colors.primary : 'transparent',
              }]}
            >
              <Text style={{
                fontSize: 13, fontWeight: '600',
                color: activeSection === opt.key ? '#ffffff' : colors.mutedForeground,
              }}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {activeSection === 'attendance' ? (
          recentAttendance.length === 0 ? (
            <EmptyState icon="list" title="Нет записей" subtitle="История посещаемости пуста" />
          ) : (
            <View style={{ gap: 10 }}>
              {recentAttendance.map(item => (
                <Card key={item.id} style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: colors.foreground, flex: 1 }} numberOfLines={1}>
                      {item.subject}
                    </Text>
                    <StatusBadge status={item.status} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                    <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                      <Feather name="clock" size={11} color={colors.mutedForeground} />
                      <Text style={{ fontSize: 11, color: colors.mutedForeground }}>
                        {formatTimestamp(item.timestamp)}
                      </Text>
                    </View>
                    {item.roomName && (
                      <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                        <Feather name="map-pin" size={11} color={colors.mutedForeground} />
                        <Text style={{ fontSize: 11, color: colors.mutedForeground }}>{item.roomName}</Text>
                      </View>
                    )}
                  </View>
                </Card>
              ))}
            </View>
          )
        ) : (
          recentBookings.length === 0 ? (
            <EmptyState icon="calendar" title="Нет бронирований"
              subtitle={user.role === 'student' ? 'Только преподаватели могут создавать бронирования' : 'Вы ещё не создавали бронирований'} />
          ) : (
            <View style={{ gap: 10 }}>
              {recentBookings.map(item => (
                <Card key={item.id} style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: colors.foreground, flex: 1 }} numberOfLines={1}>
                      {item.subject}
                    </Text>
                    <StatusBadge status={item.status} />
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                    <View style={{ flexDirection: 'row', gap: 4 }}>
                      <Feather name="map-pin" size={11} color={colors.mutedForeground} />
                      <Text style={{ fontSize: 11, color: colors.mutedForeground }}>{item.roomName}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 4 }}>
                      <Feather name="calendar" size={11} color={colors.mutedForeground} />
                      <Text style={{ fontSize: 11, color: colors.mutedForeground }}>
                        {formatDate(item.date)}, {item.startTime}–{item.endTime}
                      </Text>
                    </View>
                  </View>
                </Card>
              ))}
            </View>
          )
        )}
      </View>

      {/* Кнопка выхода */}
      <View style={[styles.section, { paddingBottom: 8 }]}>
        <TouchableOpacity
          onPress={handleLogout}
          style={[styles.logoutBtn, { borderColor: colors.destructive }]}
        >
          <Feather name="log-out" size={16} color={colors.destructive} />
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.destructive }}>
            Выйти из системы
          </Text>
        </TouchableOpacity>

        <Text style={{ fontSize: 11, color: colors.mutedForeground, textAlign: 'center', marginTop: 12 }}>
          CollegeBook v1.0 · Система бронирования аудиторий{'\n'}и учёта посещаемости
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  profileHeader: {
    alignItems: 'center', paddingHorizontal: 20, paddingBottom: 28, gap: 10,
  },
  avatarContainer: { position: 'relative', marginBottom: 4 },
  avatar: {
    width: 88, height: 88, borderRadius: 44,
    alignItems: 'center', justifyContent: 'center',
  },
  roleDot: {
    position: 'absolute', bottom: 4, right: 4,
    width: 16, height: 16, borderRadius: 8,
    borderWidth: 2, borderColor: '#1e3a8a',
  },
  profileName: { fontSize: 22, fontWeight: '800', color: '#ffffff', textAlign: 'center' },
  profileEmail: { fontSize: 14, color: 'rgba(255,255,255,0.7)', textAlign: 'center' },
  badgesRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
  section: { padding: 16, paddingBottom: 0, gap: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: {
    flex: 1, minWidth: '44%', alignItems: 'center', padding: 16,
    borderRadius: 14, borderWidth: 1, gap: 4,
  },
  statValue: { fontSize: 28, fontWeight: '800' },
  statLabel: { fontSize: 11, fontWeight: '500', textAlign: 'center' },
  progressTrack: { height: 10, borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 5 },
  sectionToggle: {
    flexDirection: 'row', borderRadius: 12, padding: 4, gap: 4,
  },
  sectionToggleBtn: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 9 },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    borderWidth: 1.5, borderRadius: 14, paddingVertical: 14,
  },
});
