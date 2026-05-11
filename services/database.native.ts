/**
 * Сервис базы данных SQLite.
 * Слой доступа к данным (Data Access Layer).
 * Управляет всеми операциями с локальной базой данных колледжа.
 */
import * as SQLite from 'expo-sqlite';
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

// Singleton экземпляр базы данных
let _db: SQLite.SQLiteDatabase | null = null;

// Получение/создание экземпляра БД
async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!_db) {
    _db = await SQLite.openDatabaseAsync('college_booking.db');
  }
  return _db;
}

// ─────────────────────────────────────────────
// ИНИЦИАЛИЗАЦИЯ И МИГРАЦИИ
// ─────────────────────────────────────────────

/**
 * Инициализация схемы базы данных.
 * Создаёт все таблицы, если они ещё не существуют.
 */
export async function initDatabase(): Promise<void> {
  const db = await getDb();

  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    -- Таблица пользователей
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student',
      group_name TEXT,
      rfid_card TEXT UNIQUE,
      created_at TEXT NOT NULL
    );

    -- Таблица аудиторий
    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 30,
      building TEXT NOT NULL DEFAULT 'Корпус А',
      floor INTEGER NOT NULL DEFAULT 1,
      equipment TEXT NOT NULL DEFAULT ''
    );

    -- Таблица бронирований
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      subject TEXT NOT NULL,
      group_name TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    -- Таблица расписания (повторяющиеся занятия)
    CREATE TABLE IF NOT EXISTS schedule (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL,
      teacher_id INTEGER NOT NULL,
      subject TEXT NOT NULL,
      day_of_week INTEGER NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      group_name TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(id),
      FOREIGN KEY (teacher_id) REFERENCES users(id)
    );

    -- Таблица посещаемости
    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      schedule_id INTEGER,
      date TEXT NOT NULL,
      method TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'present',
      subject TEXT NOT NULL DEFAULT '',
      room_name TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);

  // Заполнение тестовыми данными при первом запуске
  await seedInitialData(db);
}

/**
 * Заполнение базы данных начальными тестовыми данными.
 * Выполняется только при первом запуске (если таблицы пусты).
 */
async function seedInitialData(db: SQLite.SQLiteDatabase): Promise<void> {
  const userCount = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM users'
  );
  if (userCount && userCount.count > 0) return; // Данные уже есть

  const now = new Date().toISOString();

  // ── Пользователи (тестовые аккаунты) ──
  await db.runAsync(
    'INSERT INTO users (name, email, password, role, group_name, rfid_card, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['Администратор Системы', 'admin@college.ru', 'admin123', 'admin', null, 'RFID-ADMIN-001', now]
  );
  await db.runAsync(
    'INSERT INTO users (name, email, password, role, group_name, rfid_card, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['Иванова Мария Петровна', 'teacher@college.ru', 'teacher123', 'teacher', null, 'RFID-TEACH-002', now]
  );
  await db.runAsync(
    'INSERT INTO users (name, email, password, role, group_name, rfid_card, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['Сидоров Алексей Игоревич', 'teacher2@college.ru', 'teacher123', 'teacher', null, 'RFID-TEACH-003', now]
  );
  await db.runAsync(
    'INSERT INTO users (name, email, password, role, group_name, rfid_card, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['Петров Иван Сергеевич', 'student@college.ru', 'student123', 'student', 'ИТ-21', 'RFID-STU-101', now]
  );
  await db.runAsync(
    'INSERT INTO users (name, email, password, role, group_name, rfid_card, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['Козлова Анна Дмитриевна', 'student2@college.ru', 'student123', 'student', 'ИТ-21', 'RFID-STU-102', now]
  );

  // ── Аудитории ──
  const roomsData = [
    ['101', 30, 'Корпус А', 1, 'Проектор, маркерная доска'],
    ['102', 25, 'Корпус А', 1, 'Проектор, маркерная доска'],
    ['201', 40, 'Корпус А', 2, 'Интерактивная доска, проектор'],
    ['202', 35, 'Корпус А', 2, 'Проектор, маркерная доска'],
    ['Лаборатория 301', 20, 'Корпус Б', 3, 'Компьютеры (20 шт.), проектор'],
    ['Лаборатория 302', 20, 'Корпус Б', 3, 'Компьютеры (20 шт.), RFID-считыватель'],
    ['Конференц-зал', 60, 'Корпус В', 1, 'Проектор, микрофон, видеоконференция'],
  ];
  for (const room of roomsData) {
    await db.runAsync(
      'INSERT INTO rooms (name, capacity, building, floor, equipment) VALUES (?, ?, ?, ?, ?)',
      room
    );
  }

  // ── Расписание (повторяющееся) ──
  // Формат: roomId, teacherId, subject, dayOfWeek, startTime, endTime, groupName
  const scheduleData = [
    [1, 2, 'Математика', 1, '08:00', '09:30', 'ИТ-21'],
    [2, 3, 'Информатика', 1, '08:00', '09:30', 'ИТ-22'],
    [1, 3, 'Программирование', 1, '10:00', '11:30', 'ИТ-21'],
    [5, 2, 'Физика', 1, '13:00', '14:30', 'ИТ-21'],
    [2, 2, 'Математика', 2, '08:00', '09:30', 'ИТ-22'],
    [1, 3, 'Базы данных', 2, '10:00', '11:30', 'ИТ-21'],
    [5, 3, 'Информатика', 2, '13:00', '14:30', 'ИТ-22'],
    [3, 2, 'Алгоритмы', 3, '08:00', '09:30', 'ИТ-21'],
    [1, 3, 'Программирование', 3, '10:00', '11:30', 'ИТ-22'],
    [2, 2, 'Физика', 3, '13:00', '14:30', 'ИТ-21'],
    [4, 3, 'Сети и телекоммуникации', 4, '08:00', '09:30', 'ИТ-21'],
    [5, 2, 'Математика', 4, '10:00', '11:30', 'ИТ-22'],
    [1, 3, 'Базы данных', 4, '13:00', '14:30', 'ИТ-21'],
    [3, 2, 'Экономика', 5, '08:00', '09:30', 'ИТ-21'],
    [2, 3, 'Информационная безопасность', 5, '10:00', '11:30', 'ИТ-21'],
    [5, 2, 'Физика', 5, '13:00', '14:30', 'ИТ-22'],
  ];
  for (const entry of scheduleData) {
    await db.runAsync(
      'INSERT INTO schedule (room_id, teacher_id, subject, day_of_week, start_time, end_time, group_name) VALUES (?, ?, ?, ?, ?, ?, ?)',
      entry
    );
  }

  // ── Тестовые бронирования ──
  const today = new Date();
  const formatDate = (d: Date) => d.toISOString().split('T')[0];
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
  const dayAfter = new Date(today); dayAfter.setDate(today.getDate() + 2);

  await db.runAsync(
    'INSERT INTO bookings (room_id, user_id, date, start_time, end_time, subject, group_name, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [1, 2, formatDate(today), '15:00', '16:30', 'Консультация по математике', 'ИТ-21', 'active', now]
  );
  await db.runAsync(
    'INSERT INTO bookings (room_id, user_id, date, start_time, end_time, subject, group_name, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [3, 3, formatDate(tomorrow), '12:00', '13:30', 'Практика по программированию', 'ИТ-22', 'active', now]
  );
  await db.runAsync(
    'INSERT INTO bookings (room_id, user_id, date, start_time, end_time, subject, group_name, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [7, 2, formatDate(dayAfter), '14:00', '17:00', 'Научная конференция', null, 'active', now]
  );

  // ── Тестовые записи посещаемости ──
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  const attendanceData = [
    [4, 1, formatDate(yesterday), 'qr', new Date(yesterday.getTime() + 8*3600000).toISOString(), 'present', 'Математика', 'Аудитория 101'],
    [4, 1, formatDate(yesterday), 'rfid', new Date(yesterday.getTime() + 10*3600000).toISOString(), 'present', 'Программирование', 'Аудитория 101'],
    [5, 1, formatDate(yesterday), 'biometric', new Date(yesterday.getTime() + 13*3600000).toISOString(), 'late', 'Физика', 'Лаборатория 301'],
  ];
  for (const rec of attendanceData) {
    await db.runAsync(
      'INSERT INTO attendance (user_id, schedule_id, date, method, timestamp, status, subject, room_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      rec
    );
  }
}

// ─────────────────────────────────────────────
// ПОЛЬЗОВАТЕЛИ (Users)
// ─────────────────────────────────────────────

/** Найти пользователя по email для входа */
export async function getUserByEmail(email: string): Promise<User | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{
    id: number; name: string; email: string; password: string;
    role: string; group_name: string | null; rfid_card: string | null; created_at: string;
  }>('SELECT * FROM users WHERE email = ? COLLATE NOCASE', [email]);
  if (!row) return null;
  return mapUser(row);
}

/** Создать нового пользователя */
export async function createUser(
  name: string, email: string, password: string,
  role: string, groupName?: string, rfidCard?: string
): Promise<User> {
  const db = await getDb();
  const now = new Date().toISOString();
  const result = await db.runAsync(
    'INSERT INTO users (name, email, password, role, group_name, rfid_card, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [name, email, password, role, groupName ?? null, rfidCard ?? null, now]
  );
  return {
    id: result.lastInsertRowId,
    name, email, password, role: role as User['role'],
    groupName, rfidCard, createdAt: now,
  };
}

/** Найти пользователя по RFID-карте */
export async function getUserByRfid(rfidCard: string): Promise<User | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{
    id: number; name: string; email: string; password: string;
    role: string; group_name: string | null; rfid_card: string | null; created_at: string;
  }>('SELECT * FROM users WHERE rfid_card = ?', [rfidCard]);
  if (!row) return null;
  return mapUser(row);
}

/** Получить всех пользователей (для администратора) */
export async function getAllUsers(): Promise<User[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number; name: string; email: string; password: string;
    role: string; group_name: string | null; rfid_card: string | null; created_at: string;
  }>('SELECT * FROM users ORDER BY role, name');
  return rows.map(mapUser);
}

function mapUser(row: {
  id: number; name: string; email: string; password: string;
  role: string; group_name: string | null; rfid_card: string | null; created_at: string;
}): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    password: row.password,
    role: row.role as User['role'],
    groupName: row.group_name ?? undefined,
    rfidCard: row.rfid_card ?? undefined,
    createdAt: row.created_at,
  };
}

// ─────────────────────────────────────────────
// АУДИТОРИИ (Rooms)
// ─────────────────────────────────────────────

/** Получить все аудитории */
export async function getAllRooms(): Promise<Room[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Room>(
    'SELECT id, name, capacity, building, floor, equipment FROM rooms ORDER BY building, floor, name'
  );
  return rows;
}

/** Получить свободные аудитории на определённую дату и время */
export async function getAvailableRooms(date: string, startTime: string, endTime: string): Promise<Room[]> {
  const db = await getDb();
  // Аудитории, которые не забронированы в это время (статус active)
  const rows = await db.getAllAsync<Room>(`
    SELECT r.id, r.name, r.capacity, r.building, r.floor, r.equipment
    FROM rooms r
    WHERE r.id NOT IN (
      SELECT b.room_id FROM bookings b
      WHERE b.date = ?
        AND b.status = 'active'
        AND NOT (b.end_time <= ? OR b.start_time >= ?)
    )
    ORDER BY r.building, r.floor, r.name
  `, [date, startTime, endTime]);
  return rows;
}

// ─────────────────────────────────────────────
// РАСПИСАНИЕ (Schedule)
// ─────────────────────────────────────────────

/** Получить расписание на день недели (1=Пн … 5=Пт) */
export async function getScheduleByDay(dayOfWeek: number): Promise<ScheduleEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number; room_id: number; room_name: string; teacher_id: number;
    teacher_name: string; subject: string; day_of_week: number;
    start_time: string; end_time: string; group_name: string;
  }>(`
    SELECT s.id, s.room_id, r.name as room_name, s.teacher_id,
           u.name as teacher_name, s.subject, s.day_of_week,
           s.start_time, s.end_time, s.group_name
    FROM schedule s
    JOIN rooms r ON r.id = s.room_id
    JOIN users u ON u.id = s.teacher_id
    WHERE s.day_of_week = ?
    ORDER BY s.start_time
  `, [dayOfWeek]);
  return rows.map(row => ({
    id: row.id,
    roomId: row.room_id,
    roomName: row.room_name,
    teacherId: row.teacher_id,
    teacherName: row.teacher_name,
    subject: row.subject,
    dayOfWeek: row.day_of_week,
    startTime: row.start_time,
    endTime: row.end_time,
    groupName: row.group_name,
  }));
}

/** Получить занятия конкретного преподавателя на день */
export async function getTeacherSchedule(teacherId: number, dayOfWeek: number): Promise<ScheduleEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number; room_id: number; room_name: string; teacher_id: number;
    teacher_name: string; subject: string; day_of_week: number;
    start_time: string; end_time: string; group_name: string;
  }>(`
    SELECT s.id, s.room_id, r.name as room_name, s.teacher_id,
           u.name as teacher_name, s.subject, s.day_of_week,
           s.start_time, s.end_time, s.group_name
    FROM schedule s
    JOIN rooms r ON r.id = s.room_id
    JOIN users u ON u.id = s.teacher_id
    WHERE s.teacher_id = ? AND s.day_of_week = ?
    ORDER BY s.start_time
  `, [teacherId, dayOfWeek]);
  return rows.map(row => ({
    id: row.id, roomId: row.room_id, roomName: row.room_name,
    teacherId: row.teacher_id, teacherName: row.teacher_name,
    subject: row.subject, dayOfWeek: row.day_of_week,
    startTime: row.start_time, endTime: row.end_time, groupName: row.group_name,
  }));
}

// ─────────────────────────────────────────────
// БРОНИРОВАНИЯ (Bookings)
// ─────────────────────────────────────────────

/** Получить бронирования пользователя */
export async function getUserBookings(userId: number): Promise<Booking[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number; room_id: number; room_name: string; user_id: number;
    user_name: string; date: string; start_time: string; end_time: string;
    subject: string; group_name: string | null; status: string; created_at: string;
  }>(`
    SELECT b.id, b.room_id, r.name as room_name, b.user_id,
           u.name as user_name, b.date, b.start_time, b.end_time,
           b.subject, b.group_name, b.status, b.created_at
    FROM bookings b
    JOIN rooms r ON r.id = b.room_id
    JOIN users u ON u.id = b.user_id
    WHERE b.user_id = ?
    ORDER BY b.date DESC, b.start_time DESC
  `, [userId]);
  return rows.map(mapBooking);
}

/** Получить все бронирования (для администратора) */
export async function getAllBookings(): Promise<Booking[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number; room_id: number; room_name: string; user_id: number;
    user_name: string; date: string; start_time: string; end_time: string;
    subject: string; group_name: string | null; status: string; created_at: string;
  }>(`
    SELECT b.id, b.room_id, r.name as room_name, b.user_id,
           u.name as user_name, b.date, b.start_time, b.end_time,
           b.subject, b.group_name, b.status, b.created_at
    FROM bookings b
    JOIN rooms r ON r.id = b.room_id
    JOIN users u ON u.id = b.user_id
    ORDER BY b.date DESC, b.start_time DESC
  `);
  return rows.map(mapBooking);
}

/**
 * Создать бронирование.
 * Проверяет конфликты перед записью.
 * @returns { booking, conflict } — conflict содержит текст ошибки при конфликте
 */
export async function createBooking(
  roomId: number, userId: number, date: string,
  startTime: string, endTime: string, subject: string, groupName?: string
): Promise<{ booking?: Booking; conflict?: string }> {
  const db = await getDb();

  // Проверка конфликтов — есть ли активные бронирования в этот же слот
  const conflict = await db.getFirstAsync<{ id: number; subject: string; user_name: string }>(`
    SELECT b.id, b.subject, u.name as user_name
    FROM bookings b
    JOIN users u ON u.id = b.user_id
    WHERE b.room_id = ? AND b.date = ? AND b.status = 'active'
      AND NOT (b.end_time <= ? OR b.start_time >= ?)
  `, [roomId, date, startTime, endTime]);

  if (conflict) {
    return {
      conflict: `Аудитория уже занята: "${conflict.subject}" (${conflict.user_name})`,
    };
  }

  const now = new Date().toISOString();
  const result = await db.runAsync(
    'INSERT INTO bookings (room_id, user_id, date, start_time, end_time, subject, group_name, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [roomId, userId, date, startTime, endTime, subject, groupName ?? null, 'active', now]
  );

  const newBooking = await db.getFirstAsync<{
    id: number; room_id: number; room_name: string; user_id: number;
    user_name: string; date: string; start_time: string; end_time: string;
    subject: string; group_name: string | null; status: string; created_at: string;
  }>(`
    SELECT b.id, b.room_id, r.name as room_name, b.user_id,
           u.name as user_name, b.date, b.start_time, b.end_time,
           b.subject, b.group_name, b.status, b.created_at
    FROM bookings b JOIN rooms r ON r.id = b.room_id JOIN users u ON u.id = b.user_id
    WHERE b.id = ?
  `, [result.lastInsertRowId]);

  return { booking: newBooking ? mapBooking(newBooking) : undefined };
}

/** Отменить бронирование */
export async function cancelBooking(bookingId: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    "UPDATE bookings SET status = 'cancelled' WHERE id = ?",
    [bookingId]
  );
}

function mapBooking(row: {
  id: number; room_id: number; room_name: string; user_id: number;
  user_name: string; date: string; start_time: string; end_time: string;
  subject: string; group_name: string | null; status: string; created_at: string;
}): Booking {
  return {
    id: row.id, roomId: row.room_id, roomName: row.room_name,
    userId: row.user_id, userName: row.user_name, date: row.date,
    startTime: row.start_time, endTime: row.end_time, subject: row.subject,
    groupName: row.group_name ?? undefined,
    status: row.status as BookingStatus, createdAt: row.created_at,
  };
}

// ─────────────────────────────────────────────
// ПОСЕЩАЕМОСТЬ (Attendance)
// ─────────────────────────────────────────────

/** Записать посещаемость */
export async function recordAttendance(
  userId: number, method: AttendanceMethod, subject: string,
  roomName: string, status: AttendanceStatus = 'present', scheduleId?: number
): Promise<AttendanceRecord> {
  const db = await getDb();
  const now = new Date().toISOString();
  const today = now.split('T')[0];

  // Проверка — не было ли уже записи сегодня для этого занятия
  const existing = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM attendance WHERE user_id = ? AND date = ? AND subject = ?',
    [userId, today, subject]
  );
  if (existing) {
    // Обновить существующую запись
    await db.runAsync(
      'UPDATE attendance SET method = ?, timestamp = ?, status = ? WHERE id = ?',
      [method, now, status, existing.id]
    );
  } else {
    await db.runAsync(
      'INSERT INTO attendance (user_id, schedule_id, date, method, timestamp, status, subject, room_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [userId, scheduleId ?? null, today, method, now, status, subject, roomName]
    );
  }

  const user = await db.getFirstAsync<{ name: string; role: string }>(
    'SELECT name, role FROM users WHERE id = ?', [userId]
  );

  return {
    id: existing?.id ?? 0,
    userId, userName: user?.name ?? '', userRole: (user?.role ?? 'student') as any,
    date: today, method, timestamp: now, status, subject, roomName,
    scheduleId,
  };
}

/** Получить историю посещаемости пользователя */
export async function getUserAttendance(userId: number): Promise<AttendanceRecord[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number; user_id: number; user_name: string; user_role: string;
    schedule_id: number | null; date: string; method: string;
    timestamp: string; status: string; subject: string; room_name: string;
  }>(`
    SELECT a.id, a.user_id, u.name as user_name, u.role as user_role,
           a.schedule_id, a.date, a.method, a.timestamp, a.status,
           a.subject, a.room_name
    FROM attendance a
    JOIN users u ON u.id = a.user_id
    WHERE a.user_id = ?
    ORDER BY a.timestamp DESC
    LIMIT 50
  `, [userId]);
  return rows.map(row => ({
    id: row.id, userId: row.user_id, userName: row.user_name,
    userRole: row.user_role as any, scheduleId: row.schedule_id ?? undefined,
    date: row.date, method: row.method as AttendanceMethod,
    timestamp: row.timestamp, status: row.status as AttendanceStatus,
    subject: row.subject, roomName: row.room_name,
  }));
}

/** Получить всю посещаемость (для преподавателя/администратора) */
export async function getAllAttendance(): Promise<AttendanceRecord[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number; user_id: number; user_name: string; user_role: string;
    schedule_id: number | null; date: string; method: string;
    timestamp: string; status: string; subject: string; room_name: string;
  }>(`
    SELECT a.id, a.user_id, u.name as user_name, u.role as user_role,
           a.schedule_id, a.date, a.method, a.timestamp, a.status,
           a.subject, a.room_name
    FROM attendance a
    JOIN users u ON u.id = a.user_id
    ORDER BY a.timestamp DESC
    LIMIT 100
  `);
  return rows.map(row => ({
    id: row.id, userId: row.user_id, userName: row.user_name,
    userRole: row.user_role as any, scheduleId: row.schedule_id ?? undefined,
    date: row.date, method: row.method as AttendanceMethod,
    timestamp: row.timestamp, status: row.status as AttendanceStatus,
    subject: row.subject, roomName: row.room_name,
  }));
}

/** Получить статистику посещаемости пользователя */
export async function getAttendanceStats(userId: number): Promise<{
  total: number; present: number; late: number; percentage: number;
}> {
  const db = await getDb();
  const row = await db.getFirstAsync<{
    total: number; present: number; late: number;
  }>(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present,
      SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late
    FROM attendance WHERE user_id = ?
  `, [userId]);
  const total = row?.total ?? 0;
  const present = row?.present ?? 0;
  const late = row?.late ?? 0;
  const percentage = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
  return { total, present, late, percentage };
}
