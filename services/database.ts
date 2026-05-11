/**
 * Реализация базы данных для Web-платформы.
 * Использует AsyncStorage вместо expo-sqlite (sqlite не поддерживает web без WASM).
 * API идентичен database.native.ts для совместимости.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AttendanceMethod,
  AttendanceRecord,
  AttendanceStatus,
  Booking,
  BookingStatus,
  Room,
  ScheduleEntry,
  User,
} from '../models/types';

// Ключи AsyncStorage
const KEYS = {
  users: 'db_users',
  rooms: 'db_rooms',
  schedule: 'db_schedule',
  bookings: 'db_bookings',
  attendance: 'db_attendance',
  seeded: 'db_seeded',
};

// Вспомогательные функции чтения/записи
async function getAll<T>(key: string): Promise<T[]> {
  const raw = await AsyncStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T[]) : [];
}
async function setAll<T>(key: string, data: T[]): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(data));
}
async function nextId<T extends { id: number }>(items: T[]): Promise<number> {
  return items.length > 0 ? Math.max(...items.map(i => i.id)) + 1 : 1;
}

// ─────────────────────────────────────────────
// ИНИЦИАЛИЗАЦИЯ
// ─────────────────────────────────────────────

export async function initDatabase(): Promise<void> {
  const seeded = await AsyncStorage.getItem(KEYS.seeded);
  if (seeded) return;

  const now = new Date().toISOString();

  // Пользователи
  const users: User[] = [
    { id: 1, name: 'Администратор Системы', email: 'admin@college.ru', password: 'admin123', role: 'admin', rfidCard: 'RFID-ADMIN-001', createdAt: now },
    { id: 2, name: 'Иванова Мария Петровна', email: 'teacher@college.ru', password: 'teacher123', role: 'teacher', rfidCard: 'RFID-TEACH-002', createdAt: now },
    { id: 3, name: 'Сидоров Алексей Игоревич', email: 'teacher2@college.ru', password: 'teacher123', role: 'teacher', rfidCard: 'RFID-TEACH-003', createdAt: now },
    { id: 4, name: 'Петров Иван Сергеевич', email: 'student@college.ru', password: 'student123', role: 'student', groupName: 'ИТ-21', rfidCard: 'RFID-STU-101', createdAt: now },
    { id: 5, name: 'Козлова Анна Дмитриевна', email: 'student2@college.ru', password: 'student123', role: 'student', groupName: 'ИТ-21', rfidCard: 'RFID-STU-102', createdAt: now },
  ];

  // Аудитории
  const rooms: Room[] = [
    { id: 1, name: '101', capacity: 30, building: 'Корпус А', floor: 1, equipment: 'Проектор, маркерная доска' },
    { id: 2, name: '102', capacity: 25, building: 'Корпус А', floor: 1, equipment: 'Проектор, маркерная доска' },
    { id: 3, name: '201', capacity: 40, building: 'Корпус А', floor: 2, equipment: 'Интерактивная доска, проектор' },
    { id: 4, name: '202', capacity: 35, building: 'Корпус А', floor: 2, equipment: 'Проектор, маркерная доска' },
    { id: 5, name: 'Лаборатория 301', capacity: 20, building: 'Корпус Б', floor: 3, equipment: 'Компьютеры (20 шт.), проектор' },
    { id: 6, name: 'Лаборатория 302', capacity: 20, building: 'Корпус Б', floor: 3, equipment: 'Компьютеры (20 шт.), RFID-считыватель' },
    { id: 7, name: 'Конференц-зал', capacity: 60, building: 'Корпус В', floor: 1, equipment: 'Проектор, микрофон, видеоконференция' },
  ];

  // Расписание
  const schedule: ScheduleEntry[] = [
    { id: 1, roomId: 1, roomName: '101', teacherId: 2, teacherName: 'Иванова Мария Петровна', subject: 'Математика', dayOfWeek: 1, startTime: '08:00', endTime: '09:30', groupName: 'ИТ-21' },
    { id: 2, roomId: 2, roomName: '102', teacherId: 3, teacherName: 'Сидоров Алексей Игоревич', subject: 'Информатика', dayOfWeek: 1, startTime: '08:00', endTime: '09:30', groupName: 'ИТ-22' },
    { id: 3, roomId: 1, roomName: '101', teacherId: 3, teacherName: 'Сидоров Алексей Игоревич', subject: 'Программирование', dayOfWeek: 1, startTime: '10:00', endTime: '11:30', groupName: 'ИТ-21' },
    { id: 4, roomId: 5, roomName: 'Лаборатория 301', teacherId: 2, teacherName: 'Иванова Мария Петровна', subject: 'Физика', dayOfWeek: 1, startTime: '13:00', endTime: '14:30', groupName: 'ИТ-21' },
    { id: 5, roomId: 2, roomName: '102', teacherId: 2, teacherName: 'Иванова Мария Петровна', subject: 'Математика', dayOfWeek: 2, startTime: '08:00', endTime: '09:30', groupName: 'ИТ-22' },
    { id: 6, roomId: 1, roomName: '101', teacherId: 3, teacherName: 'Сидоров Алексей Игоревич', subject: 'Базы данных', dayOfWeek: 2, startTime: '10:00', endTime: '11:30', groupName: 'ИТ-21' },
    { id: 7, roomId: 5, roomName: 'Лаборатория 301', teacherId: 3, teacherName: 'Сидоров Алексей Игоревич', subject: 'Информатика', dayOfWeek: 2, startTime: '13:00', endTime: '14:30', groupName: 'ИТ-22' },
    { id: 8, roomId: 3, roomName: '201', teacherId: 2, teacherName: 'Иванова Мария Петровна', subject: 'Алгоритмы', dayOfWeek: 3, startTime: '08:00', endTime: '09:30', groupName: 'ИТ-21' },
    { id: 9, roomId: 1, roomName: '101', teacherId: 3, teacherName: 'Сидоров Алексей Игоревич', subject: 'Программирование', dayOfWeek: 3, startTime: '10:00', endTime: '11:30', groupName: 'ИТ-22' },
    { id: 10, roomId: 2, roomName: '102', teacherId: 2, teacherName: 'Иванова Мария Петровна', subject: 'Физика', dayOfWeek: 3, startTime: '13:00', endTime: '14:30', groupName: 'ИТ-21' },
    { id: 11, roomId: 4, roomName: '202', teacherId: 3, teacherName: 'Сидоров Алексей Игоревич', subject: 'Сети и телекоммуникации', dayOfWeek: 4, startTime: '08:00', endTime: '09:30', groupName: 'ИТ-21' },
    { id: 12, roomId: 5, roomName: 'Лаборатория 301', teacherId: 2, teacherName: 'Иванова Мария Петровна', subject: 'Математика', dayOfWeek: 4, startTime: '10:00', endTime: '11:30', groupName: 'ИТ-22' },
    { id: 13, roomId: 1, roomName: '101', teacherId: 3, teacherName: 'Сидоров Алексей Игоревич', subject: 'Базы данных', dayOfWeek: 4, startTime: '13:00', endTime: '14:30', groupName: 'ИТ-21' },
    { id: 14, roomId: 3, roomName: '201', teacherId: 2, teacherName: 'Иванова Мария Петровна', subject: 'Экономика', dayOfWeek: 5, startTime: '08:00', endTime: '09:30', groupName: 'ИТ-21' },
    { id: 15, roomId: 2, roomName: '102', teacherId: 3, teacherName: 'Сидоров Алексей Игоревич', subject: 'Информационная безопасность', dayOfWeek: 5, startTime: '10:00', endTime: '11:30', groupName: 'ИТ-21' },
    { id: 16, roomId: 5, roomName: 'Лаборатория 301', teacherId: 2, teacherName: 'Иванова Мария Петровна', subject: 'Физика', dayOfWeek: 5, startTime: '13:00', endTime: '14:30', groupName: 'ИТ-22' },
  ];

  const today = new Date().toISOString().split('T')[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const dayAfter = new Date(Date.now() + 172800000).toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  // Бронирования
  const bookings: Booking[] = [
    { id: 1, roomId: 1, roomName: '101', userId: 2, userName: 'Иванова Мария Петровна', date: today, startTime: '15:00', endTime: '16:30', subject: 'Консультация по математике', groupName: 'ИТ-21', status: 'active', createdAt: now },
    { id: 2, roomId: 3, roomName: '201', userId: 3, userName: 'Сидоров Алексей Игоревич', date: tomorrow, startTime: '12:00', endTime: '13:30', subject: 'Практика по программированию', groupName: 'ИТ-22', status: 'active', createdAt: now },
    { id: 3, roomId: 7, roomName: 'Конференц-зал', userId: 2, userName: 'Иванова Мария Петровна', date: dayAfter, startTime: '14:00', endTime: '17:00', subject: 'Научная конференция', status: 'active', createdAt: now },
  ];

  // Посещаемость
  const attendance: AttendanceRecord[] = [
    { id: 1, userId: 4, userName: 'Петров Иван Сергеевич', userRole: 'student', date: yesterday, method: 'qr', timestamp: `${yesterday}T08:05:00.000Z`, status: 'present', subject: 'Математика', roomName: 'Аудитория 101', scheduleId: 1 },
    { id: 2, userId: 4, userName: 'Петров Иван Сергеевич', userRole: 'student', date: yesterday, method: 'rfid', timestamp: `${yesterday}T10:02:00.000Z`, status: 'present', subject: 'Программирование', roomName: 'Аудитория 101', scheduleId: 3 },
    { id: 3, userId: 4, userName: 'Петров Иван Сергеевич', userRole: 'student', date: yesterday, method: 'biometric', timestamp: `${yesterday}T13:15:00.000Z`, status: 'late', subject: 'Физика', roomName: 'Лаборатория 301', scheduleId: 4 },
  ];

  await Promise.all([
    setAll(KEYS.users, users),
    setAll(KEYS.rooms, rooms),
    setAll(KEYS.schedule, schedule),
    setAll(KEYS.bookings, bookings),
    setAll(KEYS.attendance, attendance),
    AsyncStorage.setItem(KEYS.seeded, '1'),
  ]);
}

// ─────────────────────────────────────────────
// ПОЛЬЗОВАТЕЛИ
// ─────────────────────────────────────────────

export async function getUserByEmail(email: string): Promise<User | null> {
  const users = await getAll<User>(KEYS.users);
  return users.find(u => u.email.toLowerCase() === email.toLowerCase()) ?? null;
}

export async function createUser(
  name: string, email: string, password: string,
  role: string, groupName?: string, rfidCard?: string
): Promise<User> {
  const users = await getAll<User>(KEYS.users);
  const id = await nextId(users);
  const now = new Date().toISOString();
  const user: User = { id, name, email, password, role: role as User['role'], groupName, rfidCard, createdAt: now };
  await setAll(KEYS.users, [...users, user]);
  return user;
}

export async function getUserByRfid(rfidCard: string): Promise<User | null> {
  const users = await getAll<User>(KEYS.users);
  return users.find(u => u.rfidCard === rfidCard) ?? null;
}

export async function getAllUsers(): Promise<User[]> {
  return getAll<User>(KEYS.users);
}

// ─────────────────────────────────────────────
// АУДИТОРИИ
// ─────────────────────────────────────────────

export async function getAllRooms(): Promise<Room[]> {
  return getAll<Room>(KEYS.rooms);
}

export async function getAvailableRooms(date: string, startTime: string, endTime: string): Promise<Room[]> {
  const [rooms, bookings] = await Promise.all([
    getAll<Room>(KEYS.rooms),
    getAll<Booking>(KEYS.bookings),
  ]);
  const busyRoomIds = new Set(
    bookings
      .filter(b => b.date === date && b.status === 'active' && !(b.endTime <= startTime || b.startTime >= endTime))
      .map(b => b.roomId)
  );
  return rooms.filter(r => !busyRoomIds.has(r.id));
}

// ─────────────────────────────────────────────
// РАСПИСАНИЕ
// ─────────────────────────────────────────────

export async function getScheduleByDay(dayOfWeek: number): Promise<ScheduleEntry[]> {
  const schedule = await getAll<ScheduleEntry>(KEYS.schedule);
  return schedule.filter(s => s.dayOfWeek === dayOfWeek).sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export async function getTeacherSchedule(teacherId: number, dayOfWeek: number): Promise<ScheduleEntry[]> {
  const schedule = await getAll<ScheduleEntry>(KEYS.schedule);
  return schedule.filter(s => s.teacherId === teacherId && s.dayOfWeek === dayOfWeek).sort((a, b) => a.startTime.localeCompare(b.startTime));
}

// ─────────────────────────────────────────────
// БРОНИРОВАНИЯ
// ─────────────────────────────────────────────

export async function getUserBookings(userId: number): Promise<Booking[]> {
  const bookings = await getAll<Booking>(KEYS.bookings);
  return bookings.filter(b => b.userId === userId).sort((a, b) => b.date.localeCompare(a.date));
}

export async function getAllBookings(): Promise<Booking[]> {
  const bookings = await getAll<Booking>(KEYS.bookings);
  return bookings.sort((a, b) => b.date.localeCompare(a.date));
}

export async function createBooking(
  roomId: number, userId: number, date: string,
  startTime: string, endTime: string, subject: string, groupName?: string
): Promise<{ booking?: Booking; conflict?: string }> {
  const [bookings, rooms, users] = await Promise.all([
    getAll<Booking>(KEYS.bookings),
    getAll<Room>(KEYS.rooms),
    getAll<User>(KEYS.users),
  ]);

  // Проверка конфликтов
  const conflicting = bookings.find(
    b => b.roomId === roomId && b.date === date && b.status === 'active'
      && !(b.endTime <= startTime || b.startTime >= endTime)
  );
  if (conflicting) {
    return { conflict: `Аудитория уже занята: "${conflicting.subject}" (${conflicting.userName})` };
  }

  const room = rooms.find(r => r.id === roomId);
  const user = users.find(u => u.id === userId);
  const id = await nextId(bookings);
  const now = new Date().toISOString();

  const booking: Booking = {
    id, roomId, roomName: room?.name ?? '', userId,
    userName: user?.name ?? '', date, startTime, endTime,
    subject, groupName, status: 'active', createdAt: now,
  };
  await setAll(KEYS.bookings, [...bookings, booking]);
  return { booking };
}

export async function cancelBooking(bookingId: number): Promise<void> {
  const bookings = await getAll<Booking>(KEYS.bookings);
  await setAll(KEYS.bookings, bookings.map(b => b.id === bookingId ? { ...b, status: 'cancelled' as BookingStatus } : b));
}

// ─────────────────────────────────────────────
// ПОСЕЩАЕМОСТЬ
// ─────────────────────────────────────────────

export async function recordAttendance(
  userId: number, method: AttendanceMethod, subject: string,
  roomName: string, status: AttendanceStatus = 'present', scheduleId?: number
): Promise<AttendanceRecord> {
  const [records, users] = await Promise.all([
    getAll<AttendanceRecord>(KEYS.attendance),
    getAll<User>(KEYS.users),
  ]);
  const user = users.find(u => u.id === userId);
  const now = new Date().toISOString();
  const today = now.split('T')[0];

  const existingIdx = records.findIndex(r => r.userId === userId && r.date === today && r.subject === subject);
  const record: AttendanceRecord = {
    id: existingIdx >= 0 ? records[existingIdx].id : await nextId(records),
    userId, userName: user?.name ?? '', userRole: (user?.role ?? 'student') as any,
    date: today, method, timestamp: now, status, subject, roomName, scheduleId,
  };

  const updated = existingIdx >= 0
    ? records.map((r, i) => i === existingIdx ? record : r)
    : [...records, record];
  await setAll(KEYS.attendance, updated);
  return record;
}

export async function getUserAttendance(userId: number): Promise<AttendanceRecord[]> {
  const records = await getAll<AttendanceRecord>(KEYS.attendance);
  return records.filter(r => r.userId === userId).sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 50);
}

export async function getAllAttendance(): Promise<AttendanceRecord[]> {
  const records = await getAll<AttendanceRecord>(KEYS.attendance);
  return records.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 100);
}

export async function getAttendanceStats(userId: number): Promise<{
  total: number; present: number; late: number; percentage: number;
}> {
  const records = await getAll<AttendanceRecord>(KEYS.attendance);
  const mine = records.filter(r => r.userId === userId);
  const total = mine.length;
  const present = mine.filter(r => r.status === 'present').length;
  const late = mine.filter(r => r.status === 'late').length;
  const percentage = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
  return { total, present, late, percentage };
}
