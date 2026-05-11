/**
 * Экран бронирования аудиторий.
 * Преподаватели и администраторы могут бронировать аудитории.
 * Студенты могут только просматривать расписание занятости.
 * Реализована проверка конфликтов бронирования.
 */
import { Feather } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '../../hooks/useColors';
import { useAuth } from '../../context/AuthContext';
import { Button, Card, EmptyState, Input, StatusBadge } from '../../components/UI';
import {
  cancelBooking,
  createBooking,
  getAllBookings,
  getAllRooms,
  getAvailableRooms,
  getUserBookings,
} from '../../services/database';
import { Booking, Room } from '../../models/types';

// Форматирование даты
function formatDateDisplay(dateStr: string): string {
  const [year, month, day] = dateStr.split('-');
  return `${day}.${month}.${year}`;
}

function getTodayStr(): string {
  return new Date().toISOString().split('T')[0];
}

// ── Карточка бронирования ─────────────────────────────────────────────────────

function BookingCard({ booking, canCancel, onCancel }: {
  booking: Booking;
  canCancel: boolean;
  onCancel: (id: number) => void;
}) {
  const colors = useColors();
  const isPast = booking.date < getTodayStr();

  return (
    <Card style={{ gap: 12 }}>
      <View style={styles.bookingHeader}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.foreground }} numberOfLines={1}>
            {booking.subject}
          </Text>
          <Text style={{ fontSize: 13, color: colors.primary, fontWeight: '500' }}>
            {booking.roomName}
          </Text>
        </View>
        <StatusBadge status={booking.status} />
      </View>

      <View style={styles.bookingMeta}>
        <View style={styles.metaItem}>
          <Feather name="calendar" size={12} color={colors.mutedForeground} />
          <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
            {formatDateDisplay(booking.date)}
          </Text>
        </View>
        <View style={styles.metaItem}>
          <Feather name="clock" size={12} color={colors.mutedForeground} />
          <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
            {booking.startTime} — {booking.endTime}
          </Text>
        </View>
        {booking.groupName && (
          <View style={styles.metaItem}>
            <Feather name="users" size={12} color={colors.mutedForeground} />
            <Text style={{ fontSize: 12, color: colors.mutedForeground }}>{booking.groupName}</Text>
          </View>
        )}
        <View style={styles.metaItem}>
          <Feather name="user" size={12} color={colors.mutedForeground} />
          <Text style={{ fontSize: 12, color: colors.mutedForeground }}>{booking.userName}</Text>
        </View>
      </View>

      {canCancel && booking.status === 'active' && !isPast && (
        <TouchableOpacity
          onPress={() => onCancel(booking.id)}
          style={[styles.cancelBtn, { borderColor: colors.destructive }]}
        >
          <Feather name="x-circle" size={13} color={colors.destructive} />
          <Text style={{ fontSize: 13, color: colors.destructive, fontWeight: '500' }}>Отменить</Text>
        </TouchableOpacity>
      )}
    </Card>
  );
}

// ── Модальное окно создания бронирования ──────────────────────────────────────

function CreateBookingModal({
  visible, onClose, onCreated, userId,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
  userId: number;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [date, setDate] = useState(getTodayStr());
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('09:30');
  const [subject, setSubject] = useState('');
  const [groupName, setGroupName] = useState('');
  const [availableRooms, setAvailableRooms] = useState<Room[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [checkingRooms, setCheckingRooms] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState<'form' | 'rooms'>('form');

  function reset() {
    setDate(getTodayStr()); setStartTime('08:00'); setEndTime('09:30');
    setSubject(''); setGroupName(''); setSelectedRoom(null);
    setAvailableRooms([]); setError(''); setStep('form');
  }

  async function checkAvailability() {
    if (!date) { setError('Введите дату'); return; }
    if (!startTime.match(/^\d{2}:\d{2}$/)) { setError('Формат времени: ЧЧ:ММ'); return; }
    if (!endTime.match(/^\d{2}:\d{2}$/)) { setError('Формат времени: ЧЧ:ММ'); return; }
    if (startTime >= endTime) { setError('Время окончания должно быть позже начала'); return; }
    if (!subject.trim()) { setError('Введите тему/название занятия'); return; }

    setError(''); setCheckingRooms(true);
    try {
      const rooms = await getAvailableRooms(date, startTime, endTime);
      setAvailableRooms(rooms);
      setStep('rooms');
    } catch {
      setError('Ошибка при поиске аудиторий');
    } finally {
      setCheckingRooms(false);
    }
  }

  async function handleCreate() {
    if (!selectedRoom) { setError('Выберите аудиторию'); return; }
    setCreating(true); setError('');
    const result = await createBooking(
      selectedRoom.id, userId, date, startTime, endTime,
      subject.trim(), groupName.trim() || undefined
    );
    setCreating(false);
    if (result.conflict) {
      setError(result.conflict);
    } else {
      reset();
      onCreated();
    }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.modal, { backgroundColor: colors.background }]}>
        {/* Шапка модалки */}
        <View style={[styles.modalHeader, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={() => { if (step === 'rooms') setStep('form'); else { reset(); onClose(); } }}>
            <Feather name={step === 'rooms' ? 'arrow-left' : 'x'} size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={{ fontSize: 17, fontWeight: '700', color: colors.foreground }}>
            {step === 'form' ? 'Новое бронирование' : 'Выбор аудитории'}
          </Text>
          <View style={{ width: 22 }} />
        </View>

        <ScrollView
          contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: insets.bottom + 30 }}
          keyboardShouldPersistTaps="handled"
        >
          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.errorLight }]}>
              <Feather name="alert-circle" size={13} color={colors.error} />
              <Text style={{ color: colors.error, fontSize: 13, flex: 1 }}>{error}</Text>
            </View>
          ) : null}

          {step === 'form' ? (
            <>
              <Input label="Дата (ГГГГ-ММ-ДД)" placeholder="2025-05-11"
                value={date} onChangeText={setDate} icon="calendar" />
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Input label="Начало" placeholder="08:00"
                    value={startTime} onChangeText={setStartTime} icon="clock" />
                </View>
                <View style={{ flex: 1 }}>
                  <Input label="Конец" placeholder="09:30"
                    value={endTime} onChangeText={setEndTime} icon="clock" />
                </View>
              </View>
              <Input label="Тема / Название занятия" placeholder="Лекция по программированию"
                value={subject} onChangeText={setSubject} icon="book" />
              <Input label="Группа (необязательно)" placeholder="ИТ-21"
                value={groupName} onChangeText={setGroupName} icon="users" />
              <Button
                title="Найти свободные аудитории"
                onPress={checkAvailability}
                loading={checkingRooms}
                icon="search"
              />
            </>
          ) : (
            <>
              <View style={[styles.summaryBox, { backgroundColor: colors.primaryLight }]}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.primary }}>
                  {formatDateDisplay(date)}, {startTime}–{endTime}
                </Text>
                <Text style={{ fontSize: 12, color: colors.primary, opacity: 0.8 }}>{subject}</Text>
              </View>

              {availableRooms.length === 0 ? (
                <EmptyState icon="x-circle" title="Нет свободных аудиторий"
                  subtitle="Все аудитории заняты в указанное время. Попробуйте другое время." />
              ) : (
                <>
                  <Text style={{ fontSize: 13, color: colors.mutedForeground }}>
                    Найдено свободных: {availableRooms.length}
                  </Text>
                  {availableRooms.map(room => (
                    <TouchableOpacity
                      key={room.id}
                      onPress={() => setSelectedRoom(room)}
                      style={[styles.roomOption, {
                        borderColor: selectedRoom?.id === room.id ? colors.primary : colors.border,
                        backgroundColor: selectedRoom?.id === room.id ? colors.primaryLight : colors.card,
                      }]}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.foreground }}>
                          Аудитория {room.name}
                        </Text>
                        <View style={[styles.checkCircle, {
                          backgroundColor: selectedRoom?.id === room.id ? colors.primary : 'transparent',
                          borderColor: selectedRoom?.id === room.id ? colors.primary : colors.inputBorder,
                        }]}>
                          {selectedRoom?.id === room.id && (
                            <Feather name="check" size={12} color="#fff" />
                          )}
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        <View style={styles.roomMeta}>
                          <Feather name="map-pin" size={11} color={colors.mutedForeground} />
                          <Text style={styles.roomMetaText}>{room.building}, эт. {room.floor}</Text>
                        </View>
                        <View style={styles.roomMeta}>
                          <Feather name="users" size={11} color={colors.mutedForeground} />
                          <Text style={styles.roomMetaText}>{room.capacity} мест</Text>
                        </View>
                      </View>
                      {room.equipment ? (
                        <Text style={[styles.equipText, { color: colors.mutedForeground }]} numberOfLines={1}>
                          {room.equipment}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                  ))}
                  <Button
                    title={selectedRoom ? `Забронировать ${selectedRoom.name}` : 'Выберите аудиторию'}
                    onPress={handleCreate}
                    loading={creating}
                    disabled={!selectedRoom}
                    icon="check-circle"
                  />
                </>
              )}
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ── Главный экран ─────────────────────────────────────────────────────────────

export default function BookingScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [viewAll, setViewAll] = useState(false); // только для admin

  const canBook = user?.role === 'teacher' || user?.role === 'admin';
  const isAdmin = user?.role === 'admin';

  const loadBookings = useCallback(async () => {
    if (!user) return;
    try {
      const data = (isAdmin && viewAll)
        ? await getAllBookings()
        : await getUserBookings(user.id);
      setBookings(data);
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, isAdmin, viewAll]);

  useEffect(() => { setLoading(true); loadBookings(); }, [loadBookings]);

  async function handleCancel(bookingId: number) {
    Alert.alert('Отмена бронирования', 'Вы уверены, что хотите отменить бронирование?', [
      { text: 'Нет', style: 'cancel' },
      {
        text: 'Да, отменить', style: 'destructive',
        onPress: async () => {
          await cancelBooking(bookingId);
          loadBookings();
        },
      },
    ]);
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Шапка */}
      <View style={[styles.header, {
        backgroundColor: colors.header,
        paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 10),
      }]}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>Бронирования</Text>
            <Text style={styles.headerSub}>
              {canBook ? 'Управление аудиториями' : 'Просмотр занятости'}
            </Text>
          </View>
          {canBook && (
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => setShowModal(true)}
            >
              <Feather name="plus" size={22} color="#ffffff" />
            </TouchableOpacity>
          )}
        </View>

        {/* Переключатель Мои / Все (для администратора) */}
        {isAdmin && (
          <View style={styles.toggleRow}>
            {[
              { label: 'Мои', value: false },
              { label: 'Все', value: true },
            ].map(opt => (
              <TouchableOpacity
                key={opt.label}
                onPress={() => setViewAll(opt.value)}
                style={[styles.toggleBtn, {
                  backgroundColor: viewAll === opt.value ? '#ffffff' : 'rgba(255,255,255,0.15)',
                }]}
              >
                <Text style={{
                  fontSize: 13, fontWeight: '600',
                  color: viewAll === opt.value ? colors.header : '#ffffff',
                }}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Список бронирований */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={item => item.id.toString()}
          renderItem={({ item }) => (
            <BookingCard
              booking={item}
              canCancel={canBook && (item.userId === user?.id || isAdmin)}
              onCancel={handleCancel}
            />
          )}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 20) + 80 },
          ]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadBookings(); }} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyState
              icon="calendar"
              title={canBook ? 'Нет бронирований' : 'Нет занятых аудиторий'}
              subtitle={canBook ? 'Нажмите + чтобы забронировать аудиторию' : 'Аудитории свободны'}
            />
          }
        />
      )}

      {/* Информационный баннер для студентов */}
      {!canBook && (
        <View style={[styles.infoBanner, {
          backgroundColor: colors.infoLight,
          bottom: insets.bottom + (Platform.OS === 'web' ? 34 : 0) + 80,
        }]}>
          <Feather name="info" size={14} color={colors.info} />
          <Text style={{ fontSize: 12, color: colors.info, flex: 1 }}>
            Студенты могут просматривать бронирования, но не могут их создавать
          </Text>
        </View>
      )}

      {canBook && user && (
        <CreateBookingModal
          visible={showModal}
          onClose={() => setShowModal(false)}
          onCreated={() => { setShowModal(false); loadBookings(); }}
          userId={user.id}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#ffffff' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  addBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  toggleRow: { flexDirection: 'row', gap: 8 },
  toggleBtn: { borderRadius: 20, paddingHorizontal: 20, paddingVertical: 7 },
  list: { padding: 16, gap: 12 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bookingHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  bookingMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cancelBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7,
    alignSelf: 'flex-start',
  },
  modal: { flex: 1 },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 16, paddingTop: 20, borderBottomWidth: 1,
  },
  errorBox: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    padding: 12, borderRadius: 10,
  },
  summaryBox: { padding: 14, borderRadius: 12, gap: 4 },
  roomOption: { borderWidth: 1.5, borderRadius: 14, padding: 14, gap: 8 },
  checkCircle: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
  },
  roomMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  roomMetaText: { fontSize: 12, color: '#64748b' },
  equipText: { fontSize: 11, marginTop: 2 },
  infoBanner: {
    position: 'absolute', left: 16, right: 16,
    flexDirection: 'row', alignItems: 'center', gap: 8,
    padding: 12, borderRadius: 12,
  },
});
