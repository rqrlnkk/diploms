/**
 * Экран расписания занятий.
 * Отображает расписание по дням недели.
 * Слой представления — главный экран приложения.
 */
import { Feather } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../../hooks/useColors';
import { useAuth } from '../../context/AuthContext';
import { Card, EmptyState, Badge } from '../../components/UI';
import { getScheduleByDay } from '../../services/database';
import { ScheduleEntry } from '../../models/types';

// Дни недели
const DAYS = [
  { short: 'Пн', full: 'Понедельник', value: 1 },
  { short: 'Вт', full: 'Вторник', value: 2 },
  { short: 'Ср', full: 'Среда', value: 3 },
  { short: 'Чт', full: 'Четверг', value: 4 },
  { short: 'Пт', full: 'Пятница', value: 5 },
];

// Цвета для разных предметов (генерация по хэшу)
const SUBJECT_COLORS = [
  '#dbeafe', '#dcfce7', '#fef3c7', '#fce7f3', '#ede9fe', '#f0fdf4', '#fff7ed',
];

function getSubjectColor(subject: string): string {
  let hash = 0;
  for (let i = 0; i < subject.length; i++) hash = subject.charCodeAt(i) + hash;
  return SUBJECT_COLORS[Math.abs(hash) % SUBJECT_COLORS.length];
}

function getSubjectTextColor(subject: string): string {
  const colors = ['#1d4ed8', '#15803d', '#d97706', '#be185d', '#7c3aed', '#166534', '#c2410c'];
  let hash = 0;
  for (let i = 0; i < subject.length; i++) hash = subject.charCodeAt(i) + hash;
  return colors[Math.abs(hash) % colors.length];
}

// Текущий день недели (1=Пн, 5=Пт; если выходной — показываем Пн)
function getCurrentDayOfWeek(): number {
  const day = new Date().getDay(); // 0=Sun, 6=Sat
  if (day === 0 || day === 6) return 1;
  return day;
}

// ── Карточка занятия ─────────────────────────────────────────────────────────

function ScheduleCard({ item }: { item: ScheduleEntry }) {
  const colors = useColors();
  const bgColor = getSubjectColor(item.subject);
  const textColor = getSubjectTextColor(item.subject);

  return (
    <View style={[styles.scheduleCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {/* Полоска цвета предмета */}
      <View style={[styles.colorBar, { backgroundColor: textColor }]} />

      <View style={styles.cardContent}>
        {/* Время */}
        <View style={styles.timeBlock}>
          <Text style={[styles.timeText, { color: colors.foreground }]}>{item.startTime}</Text>
          <View style={[styles.timeLine, { backgroundColor: colors.border }]} />
          <Text style={[styles.timeText, { color: colors.mutedForeground }]}>{item.endTime}</Text>
        </View>

        {/* Информация */}
        <View style={styles.infoBlock}>
          <Text style={[styles.subjectText, { color: colors.foreground }]} numberOfLines={2}>
            {item.subject}
          </Text>
          <View style={styles.metaRow}>
            <Feather name="users" size={11} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>{item.groupName}</Text>
          </View>
          <View style={styles.metaRow}>
            <Feather name="user" size={11} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]} numberOfLines={1}>
              {item.teacherName}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Feather name="map-pin" size={11} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>{item.roomName}</Text>
          </View>
        </View>

        {/* Бейдж предмета */}
        <View style={[styles.subjectBadge, { backgroundColor: bgColor }]}>
          <Text style={[styles.subjectBadgeText, { color: textColor }]}
            numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
            {item.subject.split(' ')[0]}
          </Text>
        </View>
      </View>
    </View>
  );
}

// ── Главный экран ─────────────────────────────────────────────────────────────

export default function ScheduleScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [selectedDay, setSelectedDay] = useState(getCurrentDayOfWeek());
  const [schedule, setSchedule] = useState<ScheduleEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadSchedule = useCallback(async () => {
    try {
      const data = await getScheduleByDay(selectedDay);
      setSchedule(data);
    } catch (e) {
      setSchedule([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDay]);

  useEffect(() => {
    setLoading(true);
    loadSchedule();
  }, [loadSchedule]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadSchedule();
  }, [loadSchedule]);

  const selectedDayLabel = DAYS.find(d => d.value === selectedDay)?.full ?? '';
  const today = getCurrentDayOfWeek();
  const todayDate = new Date().toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'long', year: 'numeric',
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Шапка */}
      <View style={[styles.topHeader, {
        backgroundColor: colors.header,
        paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 10),
      }]}>
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.greeting}>
              Добрый день, {user?.name.split(' ')[0] ?? 'Пользователь'}
            </Text>
            <Text style={styles.dateText}>{todayDate}</Text>
          </View>
          <View style={[styles.rolePill, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
            <Text style={styles.roleText}>
              {user?.role === 'student' ? 'Студент' : user?.role === 'teacher' ? 'Преподаватель' : 'Администратор'}
            </Text>
          </View>
        </View>

        {/* Селектор дней */}
        <View style={styles.daySelector}>
          {DAYS.map(day => {
            const isSelected = day.value === selectedDay;
            const isToday = day.value === today;
            return (
              <TouchableOpacity
                key={day.value}
                onPress={() => setSelectedDay(day.value)}
                style={[styles.dayBtn, {
                  backgroundColor: isSelected ? '#ffffff' : 'rgba(255,255,255,0.15)',
                }]}
              >
                <Text style={[styles.dayBtnText, {
                  color: isSelected ? colors.header : 'rgba(255,255,255,0.9)',
                  fontWeight: isSelected ? '700' : '400',
                }]}>
                  {day.short}
                </Text>
                {isToday && (
                  <View style={[styles.todayDot, {
                    backgroundColor: isSelected ? colors.primary : '#ffffff',
                  }]} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Список занятий */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={schedule}
          keyExtractor={item => item.id.toString()}
          renderItem={({ item }) => <ScheduleCard item={item} />}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 20) + 80 },
          ]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <Text style={[styles.dayLabel, { color: colors.mutedForeground }]}>
              {selectedDayLabel} — {schedule.length} {schedule.length === 1 ? 'занятие' : schedule.length < 5 ? 'занятия' : 'занятий'}
            </Text>
          }
          ListEmptyComponent={
            <EmptyState
              icon="calendar"
              title="Нет занятий"
              subtitle={`В ${selectedDayLabel.toLowerCase()} занятий не запланировано`}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topHeader: { paddingHorizontal: 20, paddingBottom: 16, gap: 16 },
  headerContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  greeting: { fontSize: 22, fontWeight: '700', color: '#ffffff' },
  dateText: { fontSize: 13, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  rolePill: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
  roleText: { fontSize: 12, fontWeight: '600', color: '#ffffff' },
  daySelector: { flexDirection: 'row', gap: 8 },
  dayBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10, gap: 3,
  },
  dayBtnText: { fontSize: 13 },
  todayDot: { width: 4, height: 4, borderRadius: 2 },
  list: { padding: 16, gap: 12 },
  dayLabel: { fontSize: 13, fontWeight: '500', marginBottom: 4 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scheduleCard: {
    flexDirection: 'row', borderRadius: 14, borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 3, elevation: 1,
  },
  colorBar: { width: 5 },
  cardContent: { flex: 1, flexDirection: 'row', padding: 14, gap: 12 },
  timeBlock: { width: 48, alignItems: 'center', gap: 4 },
  timeText: { fontSize: 12, fontWeight: '600' },
  timeLine: { width: 1.5, flex: 1 },
  infoBlock: { flex: 1, gap: 5 },
  subjectText: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12 },
  subjectBadge: {
    width: 52, height: 52, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center', padding: 4,
  },
  subjectBadgeText: { fontSize: 10, fontWeight: '700', textAlign: 'center', lineHeight: 13 },
});
