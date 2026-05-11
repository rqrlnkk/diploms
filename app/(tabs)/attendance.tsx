/**
 * Экран учёта посещаемости.
 * Реализует три метода регистрации присутствия:
 *   1. QR-код — сканирование камерой (expo-camera)
 *   2. RFID-карта — симуляция считывателя карт
 *   3. Биометрия — аутентификация по отпечатку/Face ID (expo-local-authentication)
 */
import { Feather } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import QRCode from 'react-native-qrcode-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useColors } from '../../hooks/useColors';
import { AttendanceMethodBadge, Button, Card, EmptyState, Input, StatusBadge } from '../../components/UI';
import {
  getAllAttendance,
  getAttendanceStats,
  getScheduleByDay,
  getUserAttendance,
  getUserByRfid,
  recordAttendance,
} from '../../services/database';
import { AttendanceRecord, ScheduleEntry } from '../../models/types';

// Текущий день недели (1=Пн, ..., 5=Пт)
function getCurrentDayOfWeek(): number {
  const day = new Date().getDay();
  return day === 0 || day === 6 ? 1 : day;
}

// Форматирование метки времени
function formatTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch { return iso; }
}

// ── Модальное окно QR-кода (для преподавателей — показывают QR студентам) ────

function QRDisplayModal({
  visible, scheduleEntry, onClose,
}: {
  visible: boolean;
  scheduleEntry: ScheduleEntry | null;
  onClose: () => void;
}) {
  const colors = useColors();
  if (!scheduleEntry) return null;

  const today = new Date().toISOString().split('T')[0];
  const qrData = `COLLEGE_ATTEND:${scheduleEntry.id}:${today}:${scheduleEntry.subject}:${scheduleEntry.roomName}`;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.qrOverlay}>
        <View style={[styles.qrCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.qrTitle, { color: colors.foreground }]}>QR для отметки</Text>
          <Text style={[styles.qrSubject, { color: colors.primary }]}>{scheduleEntry.subject}</Text>
          <Text style={[styles.qrRoom, { color: colors.mutedForeground }]}>
            {scheduleEntry.roomName} · {scheduleEntry.startTime}–{scheduleEntry.endTime}
          </Text>
          <View style={[styles.qrWrapper, { backgroundColor: '#ffffff' }]}>
            <QRCode value={qrData} size={200} />
          </View>
          <Text style={[styles.qrHint, { color: colors.mutedForeground }]}>
            Студенты сканируют этот QR-код для отметки посещаемости
          </Text>
          <Button title="Закрыть" onPress={onClose} variant="secondary" />
        </View>
      </View>
    </Modal>
  );
}

// ── Вкладка QR-сканирования (для студентов) ───────────────────────────────────

function QRScanTab({ onAttendanceMarked }: { onAttendanceMarked: () => void }) {
  const colors = useColors();
  const { user } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  // Показываем QR для преподавателей
  const [todaySchedule, setTodaySchedule] = useState<ScheduleEntry[]>([]);
  const [showQR, setShowQR] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<ScheduleEntry | null>(null);

  const isTeacher = user?.role === 'teacher' || user?.role === 'admin';

  useEffect(() => {
    if (isTeacher) {
      getScheduleByDay(getCurrentDayOfWeek()).then(setTodaySchedule).catch(() => {});
    }
  }, [isTeacher]);

  async function handleBarcodeScan({ data }: { data: string }) {
    if (scanned || !user) return;
    setScanned(true);

    try {
      // Ожидаемый формат: COLLEGE_ATTEND:scheduleId:date:subject:roomName
      if (!data.startsWith('COLLEGE_ATTEND:')) {
        setResult({ success: false, message: 'Неверный QR-код. Используйте QR из приложения.' });
        return;
      }
      const parts = data.split(':');
      const scheduleId = parseInt(parts[1]);
      const subject = parts[3] ?? 'Занятие';
      const roomName = parts[4] ?? '';

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await recordAttendance(user.id, 'qr', subject, roomName, 'present', scheduleId);
      setResult({ success: true, message: `Посещаемость отмечена: ${subject}` });
      onAttendanceMarked();
    } catch (e) {
      setResult({ success: false, message: 'Ошибка при записи посещаемости' });
    }
  }

  if (Platform.OS === 'web') {
    return (
      <View style={styles.tabPad}>
        <EmptyState icon="camera-off" title="QR-сканирование недоступно в браузере"
          subtitle="Используйте мобильное приложение для сканирования QR-кодов" />
      </View>
    );
  }

  if (isTeacher) {
    return (
      <View style={[styles.tabPad, { gap: 16 }]}>
        <Card style={{ gap: 8 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.foreground }}>
            Показать QR-код студентам
          </Text>
          <Text style={{ fontSize: 13, color: colors.mutedForeground }}>
            Выберите занятие и покажите QR-код студентам для отметки посещаемости
          </Text>
        </Card>
        {todaySchedule.filter(s => s.teacherId === user?.id).map(entry => (
          <Card key={entry.id} onPress={() => { setSelectedEntry(entry); setShowQR(true); }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: colors.foreground }}>
                  {entry.subject}
                </Text>
                <Text style={{ fontSize: 12, color: colors.mutedForeground }}>
                  {entry.roomName} · {entry.startTime}–{entry.endTime} · {entry.groupName}
                </Text>
              </View>
              <View style={[styles.qrIconBtn, { backgroundColor: colors.primaryLight }]}>
                <Feather name="qr-code" size={20} color={colors.primary} />
              </View>
            </View>
          </Card>
        ))}
        {todaySchedule.filter(s => s.teacherId === user?.id).length === 0 && (
          <EmptyState icon="calendar" title="Нет занятий сегодня"
            subtitle="Занятия не найдены в расписании на сегодня" />
        )}
        <QRDisplayModal visible={showQR} scheduleEntry={selectedEntry} onClose={() => setShowQR(false)} />
      </View>
    );
  }

  // Студент — сканирование QR
  if (!permission?.granted) {
    return (
      <View style={[styles.tabPad, styles.centered, { gap: 16 }]}>
        <Feather name="camera-off" size={48} color={colors.mutedForeground} />
        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.foreground, textAlign: 'center' }}>
          Требуется доступ к камере
        </Text>
        <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: 'center' }}>
          Для сканирования QR-кодов разрешите доступ к камере
        </Text>
        <Button title="Разрешить доступ к камере" onPress={requestPermission} icon="camera" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {!scanning ? (
        <View style={[styles.tabPad, { gap: 16 }]}>
          {result && (
            <View style={[styles.resultBox, {
              backgroundColor: result.success ? colors.successLight : colors.errorLight,
            }]}>
              <Feather
                name={result.success ? 'check-circle' : 'alert-circle'}
                size={18}
                color={result.success ? colors.success : colors.error}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: result.success ? colors.success : colors.error }}>
                  {result.success ? 'Успешно!' : 'Ошибка'}
                </Text>
                <Text style={{ fontSize: 13, color: result.success ? colors.success : colors.error }}>
                  {result.message}
                </Text>
              </View>
            </View>
          )}
          <Card style={{ alignItems: 'center', gap: 16, padding: 24 }}>
            <View style={[styles.qrIconLarge, { backgroundColor: colors.primaryLight }]}>
              <Feather name="maximize" size={40} color={colors.primary} />
            </View>
            <Text style={{ fontSize: 17, fontWeight: '700', color: colors.foreground, textAlign: 'center' }}>
              Сканировать QR-код
            </Text>
            <Text style={{ fontSize: 13, color: colors.mutedForeground, textAlign: 'center' }}>
              Попросите преподавателя показать QR-код и отсканируйте его для отметки посещаемости
            </Text>
            <Button
              title="Открыть сканер"
              onPress={() => { setScanning(true); setScanned(false); setResult(null); }}
              icon="camera"
              style={{ width: '100%' }}
            />
          </Card>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <CameraView
            style={StyleSheet.absoluteFillObject}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={scanned ? undefined : handleBarcodeScan}
          />
          {/* Рамка прицела */}
          <View style={styles.scanOverlay}>
            <View style={styles.scanFrame}>
              <View style={[styles.corner, styles.cornerTL, { borderColor: colors.primary }]} />
              <View style={[styles.corner, styles.cornerTR, { borderColor: colors.primary }]} />
              <View style={[styles.corner, styles.cornerBL, { borderColor: colors.primary }]} />
              <View style={[styles.corner, styles.cornerBR, { borderColor: colors.primary }]} />
            </View>
            <Text style={styles.scanHint}>Наведите камеру на QR-код</Text>
          </View>
          <TouchableOpacity style={styles.closeScanBtn} onPress={() => setScanning(false)}>
            <Feather name="x" size={24} color="#ffffff" />
          </TouchableOpacity>
          {scanned && (
            <TouchableOpacity
              style={[styles.scanAgainBtn, { backgroundColor: colors.primary }]}
              onPress={() => setScanned(false)}
            >
              <Text style={{ color: '#fff', fontWeight: '600' }}>Сканировать снова</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

// ── Вкладка RFID ─────────────────────────────────────────────────────────────

function RFIDTab({ onAttendanceMarked }: { onAttendanceMarked: () => void }) {
  const colors = useColors();
  const { user } = useAuth();
  const [cardNumber, setCardNumber] = useState('');
  const [subject, setSubject] = useState('');
  const [roomName, setRoomName] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string; name?: string } | null>(null);
  const [simulating, setSimulating] = useState(false);

  // Для студента — автозаполнение своей RFID-карты
  function fillOwnCard() {
    if (user?.rfidCard) setCardNumber(user.rfidCard);
  }

  async function handleRFID() {
    if (!cardNumber.trim()) { Alert.alert('Ошибка', 'Введите номер RFID-карты'); return; }
    if (!subject.trim()) { Alert.alert('Ошибка', 'Введите название предмета'); return; }
    setLoading(true); setResult(null);

    // Симуляция "анимации считывания"
    setSimulating(true);
    await new Promise(r => setTimeout(r, 1500));
    setSimulating(false);

    try {
      const foundUser = await getUserByRfid(cardNumber.trim());
      if (!foundUser) {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setResult({ success: false, message: 'RFID-карта не найдена в системе' });
      } else {
        await recordAttendance(foundUser.id, 'rfid', subject.trim(), roomName.trim() || 'Не указано', 'present');
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setResult({ success: true, message: 'Посещаемость зарегистрирована', name: foundUser.name });
        onAttendanceMarked();
      }
    } catch {
      setResult({ success: false, message: 'Ошибка при обработке карты' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={[styles.tabPad, { gap: 16 }]} keyboardShouldPersistTaps="handled">
      {/* Иллюстрация считывателя */}
      <View style={[styles.rfidReader, { borderColor: colors.border, backgroundColor: colors.card }]}>
        <View style={[styles.rfidScreen, { backgroundColor: simulating ? colors.primaryLight : colors.muted }]}>
          {simulating ? (
            <ActivityIndicator size="large" color={colors.primary} />
          ) : (
            <Feather name="credit-card" size={36} color={colors.mutedForeground} />
          )}
        </View>
        <Text style={[styles.rfidLabel, { color: colors.mutedForeground }]}>
          {simulating ? 'Считывание карты...' : 'RFID-считыватель'}
        </Text>
        <View style={[styles.rfidIndicator, {
          backgroundColor: simulating ? colors.warning : colors.border,
        }]} />
      </View>

      {result && (
        <View style={[styles.resultBox, {
          backgroundColor: result.success ? colors.successLight : colors.errorLight,
        }]}>
          <Feather name={result.success ? 'check-circle' : 'alert-circle'} size={18}
            color={result.success ? colors.success : colors.error} />
          <View style={{ flex: 1, gap: 2 }}>
            {result.name && (
              <Text style={{ fontSize: 14, fontWeight: '700', color: result.success ? colors.success : colors.error }}>
                {result.name}
              </Text>
            )}
            <Text style={{ fontSize: 13, color: result.success ? colors.success : colors.error }}>
              {result.message}
            </Text>
          </View>
        </View>
      )}

      <Input
        label="Номер RFID-карты"
        placeholder="Введите или отсканируйте карту"
        value={cardNumber}
        onChangeText={setCardNumber}
        icon="credit-card"
        autoCapitalize="characters"
        containerStyle={{ flex: undefined }}
      />

      {user?.rfidCard && (
        <TouchableOpacity onPress={fillOwnCard} style={[styles.ownCardBtn, { borderColor: colors.border, backgroundColor: colors.muted }]}>
          <Feather name="credit-card" size={14} color={colors.primary} />
          <Text style={{ fontSize: 13, color: colors.primary, fontWeight: '500' }}>
            Использовать мою карту ({user.rfidCard})
          </Text>
        </TouchableOpacity>
      )}

      <Input label="Название предмета" placeholder="Математика"
        value={subject} onChangeText={setSubject} icon="book" />
      <Input label="Аудитория" placeholder="101"
        value={roomName} onChangeText={setRoomName} icon="map-pin" />

      <Button title="Зарегистрировать посещение" onPress={handleRFID}
        loading={loading} icon="check-circle" />

      <Card style={{ gap: 8, backgroundColor: colors.infoLight }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
          <Feather name="info" size={14} color={colors.info} style={{ marginTop: 1 }} />
          <Text style={{ fontSize: 12, color: colors.info, flex: 1, lineHeight: 18 }}>
            В реальной системе RFID-считыватель автоматически считывает карту при прикладывании.
            Здесь реализована симуляция ручного ввода номера карты.
          </Text>
        </View>
      </Card>
    </ScrollView>
  );
}

// ── Вкладка биометрии ─────────────────────────────────────────────────────────

function BiometricTab({ onAttendanceMarked }: { onAttendanceMarked: () => void }) {
  const colors = useColors();
  const { user } = useAuth();
  const [subject, setSubject] = useState('');
  const [roomName, setRoomName] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
  const [hasHardware, setHasHardware] = useState<boolean | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      LocalAuthentication.hasHardwareAsync().then(setHasHardware);
    } else {
      setHasHardware(false);
    }
  }, []);

  async function handleBiometric() {
    if (!user) return;
    if (!subject.trim()) { Alert.alert('Ошибка', 'Введите название предмета'); return; }
    setLoading(true); setResult(null);

    try {
      if (Platform.OS === 'web' || !hasHardware) {
        // Симуляция для веб или устройств без биометрии
        await new Promise(r => setTimeout(r, 2000));
        await recordAttendance(user.id, 'biometric', subject.trim(), roomName.trim() || 'Не указано', 'present');
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setResult({ success: true, message: 'Биометрия подтверждена (симуляция)' });
        onAttendanceMarked();
        return;
      }

      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!isEnrolled) {
        setResult({
          success: false,
          message: 'Биометрия не настроена. Настройте отпечаток или Face ID в настройках устройства.',
        });
        return;
      }

      const auth = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Подтвердите личность для отметки посещаемости',
        fallbackLabel: 'Использовать PIN-код',
        cancelLabel: 'Отмена',
      });

      if (auth.success) {
        await recordAttendance(user.id, 'biometric', subject.trim(), roomName.trim() || 'Не указано', 'present');
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setResult({ success: true, message: 'Биометрическая аутентификация успешна. Посещаемость отмечена.' });
        onAttendanceMarked();
      } else {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setResult({ success: false, message: 'Аутентификация не пройдена или отменена' });
      }
    } catch {
      setResult({ success: false, message: 'Ошибка биометрической аутентификации' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={[styles.tabPad, { gap: 16 }]} keyboardShouldPersistTaps="handled">
      {/* Иллюстрация сканера */}
      <View style={[styles.biometricDisplay, { borderColor: colors.border, backgroundColor: colors.card }]}>
        <View style={[styles.fingerprintCircle, { backgroundColor: colors.primaryLight }]}>
          <Feather name="user-check" size={48} color={colors.primary} />
        </View>
        <Text style={[styles.biometricTitle, { color: colors.foreground }]}>
          Биометрическая аутентификация
        </Text>
        <Text style={[styles.biometricSub, { color: colors.mutedForeground }]}>
          {Platform.OS === 'web' || !hasHardware
            ? 'Симуляция: кнопка подтвердит личность автоматически'
            : 'Отпечаток пальца или Face ID'
          }
        </Text>
      </View>

      {result && (
        <View style={[styles.resultBox, {
          backgroundColor: result.success ? colors.successLight : colors.errorLight,
        }]}>
          <Feather name={result.success ? 'check-circle' : 'alert-circle'} size={18}
            color={result.success ? colors.success : colors.error} />
          <Text style={{ fontSize: 13, color: result.success ? colors.success : colors.error, flex: 1 }}>
            {result.message}
          </Text>
        </View>
      )}

      <Input label="Название предмета" placeholder="Математика"
        value={subject} onChangeText={setSubject} icon="book" />
      <Input label="Аудитория" placeholder="101"
        value={roomName} onChangeText={setRoomName} icon="map-pin" />

      <Button
        title={loading ? 'Аутентификация...' : 'Пройти биометрию'}
        onPress={handleBiometric}
        loading={loading}
        icon="user-check"
        style={{ paddingVertical: 16 }}
      />

      {(Platform.OS === 'web' || hasHardware === false) && (
        <Card style={{ backgroundColor: colors.warningLight, gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Feather name="alert-triangle" size={14} color={colors.warning} style={{ marginTop: 1 }} />
            <Text style={{ fontSize: 12, color: colors.warning, flex: 1, lineHeight: 18 }}>
              Биометрическое оборудование не обнаружено. Используется симуляция аутентификации.
              На реальном устройстве Android/iOS с настроенной биометрией будет запрошен отпечаток или Face ID.
            </Text>
          </View>
        </Card>
      )}
    </ScrollView>
  );
}

// ── Главный экран ─────────────────────────────────────────────────────────────

const METHODS = [
  { key: 'qr', label: 'QR-код', icon: 'camera' as const },
  { key: 'rfid', label: 'RFID', icon: 'credit-card' as const },
  { key: 'biometric', label: 'Биометрия', icon: 'user-check' as const },
  { key: 'history', label: 'История', icon: 'list' as const },
];

export default function AttendanceScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState('qr');
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [stats, setStats] = useState({ total: 0, present: 0, late: 0, percentage: 0 });
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    setLoadingHistory(true);
    try {
      const records = user.role === 'student'
        ? await getUserAttendance(user.id)
        : await getAllAttendance();
      setAttendance(records);
      const s = await getAttendanceStats(user.id);
      setStats(s);
    } catch {
      setAttendance([]);
    } finally {
      setLoadingHistory(false);
    }
  }, [user]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  function onAttendanceMarked() { loadHistory(); }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Шапка */}
      <View style={[styles.header, {
        backgroundColor: colors.header,
        paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 10),
      }]}>
        <Text style={styles.headerTitle}>Посещаемость</Text>
        {/* Статистика */}
        <View style={styles.statsRow}>
          {[
            { label: 'Всего', value: stats.total, color: '#ffffff' },
            { label: 'Присут.', value: stats.present, color: '#86efac' },
            { label: 'Опоздал', value: stats.late, color: '#fde68a' },
            { label: 'Процент', value: `${stats.percentage}%`, color: '#93c5fd' },
          ].map(s => (
            <View key={s.label} style={styles.statItem}>
              <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Вкладки методов */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.methodTabs}>
          {METHODS.map(m => (
            <TouchableOpacity
              key={m.key}
              onPress={() => setActiveTab(m.key)}
              style={[styles.methodTab, {
                backgroundColor: activeTab === m.key ? '#ffffff' : 'rgba(255,255,255,0.15)',
              }]}
            >
              <Feather name={m.icon} size={14} color={activeTab === m.key ? colors.header : '#ffffff'} />
              <Text style={{
                fontSize: 12, fontWeight: '600',
                color: activeTab === m.key ? colors.header : '#ffffff',
              }}>
                {m.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Контент вкладок */}
      <View style={{ flex: 1 }}>
        {activeTab === 'qr' && <QRScanTab onAttendanceMarked={onAttendanceMarked} />}
        {activeTab === 'rfid' && <RFIDTab onAttendanceMarked={onAttendanceMarked} />}
        {activeTab === 'biometric' && <BiometricTab onAttendanceMarked={onAttendanceMarked} />}
        {activeTab === 'history' && (
          <FlatList
            data={attendance}
            keyExtractor={item => item.id.toString()}
            contentContainerStyle={[
              styles.tabPad,
              { paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 20) + 80 },
            ]}
            refreshControl={<RefreshControl refreshing={loadingHistory} onRefresh={loadHistory} tintColor={colors.primary} />}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <Text style={{ fontSize: 13, color: colors.mutedForeground, marginBottom: 8 }}>
                {user?.role === 'student' ? 'Ваша история посещаемости' : 'Все записи посещаемости'}
                {' '}· {attendance.length} записей
              </Text>
            }
            ListEmptyComponent={
              <EmptyState icon="list" title="Нет записей"
                subtitle="История посещаемости пуста" />
            }
            renderItem={({ item }) => (
              <Card style={{ gap: 10, marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.foreground }}>
                      {item.subject}
                    </Text>
                    {user?.role !== 'student' && (
                      <Text style={{ fontSize: 12, color: colors.primary }}>{item.userName}</Text>
                    )}
                  </View>
                  <StatusBadge status={item.status} />
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <AttendanceMethodBadge method={item.method} />
                  <Text style={{ fontSize: 11, color: colors.mutedForeground }}>
                    {formatTimestamp(item.timestamp)}
                  </Text>
                  {item.roomName && (
                    <Text style={{ fontSize: 11, color: colors.mutedForeground }}>· {item.roomName}</Text>
                  )}
                </View>
              </Card>
            )}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 12, gap: 12 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#ffffff' },
  statsRow: { flexDirection: 'row', gap: 4 },
  statItem: { flex: 1, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 10, padding: 8, gap: 2 },
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { fontSize: 10, color: 'rgba(255,255,255,0.75)', fontWeight: '500' },
  methodTabs: { flexDirection: 'row', gap: 8, paddingBottom: 4 },
  methodTab: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  tabPad: { padding: 16, gap: 12 },
  centered: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  resultBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: 12 },
  // QR Scanner
  scanOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center', justifyContent: 'center',
  },
  scanFrame: { width: 240, height: 240, position: 'relative' },
  corner: { position: 'absolute', width: 30, height: 30, borderWidth: 3 },
  cornerTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 8 },
  cornerTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 8 },
  cornerBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 8 },
  cornerBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 8 },
  scanHint: { color: '#ffffff', fontSize: 14, fontWeight: '500', marginTop: 24, textShadowColor: '#000', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  closeScanBtn: {
    position: 'absolute', top: 50, left: 20,
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center', justifyContent: 'center',
  },
  scanAgainBtn: {
    position: 'absolute', bottom: 50, alignSelf: 'center',
    paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24,
  },
  // QR Display
  qrOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center', justifyContent: 'center', padding: 24,
  },
  qrCard: { borderRadius: 24, padding: 28, alignItems: 'center', gap: 12, width: '100%', maxWidth: 340 },
  qrTitle: { fontSize: 20, fontWeight: '800' },
  qrSubject: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  qrRoom: { fontSize: 13, textAlign: 'center' },
  qrWrapper: { padding: 20, borderRadius: 16 },
  qrHint: { fontSize: 12, textAlign: 'center', lineHeight: 18 },
  qrIconBtn: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  qrIconLarge: { width: 96, height: 96, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  // RFID
  rfidReader: {
    alignItems: 'center', gap: 12, padding: 24, borderRadius: 20,
    borderWidth: 2, borderStyle: 'dashed',
  },
  rfidScreen: { width: 100, height: 100, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  rfidLabel: { fontSize: 14, fontWeight: '600' },
  rfidIndicator: { width: 40, height: 8, borderRadius: 4 },
  ownCardBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    padding: 10, borderRadius: 10, borderWidth: 1,
  },
  // Biometric
  biometricDisplay: {
    alignItems: 'center', gap: 12, padding: 28, borderRadius: 20,
    borderWidth: 1,
  },
  fingerprintCircle: { width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center' },
  biometricTitle: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  biometricSub: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
});
