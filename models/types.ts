// Типы пользовательских ролей
export type UserRole = 'student' | 'teacher' | 'admin';

// Методы учёта посещаемости
export type AttendanceMethod = 'qr' | 'rfid' | 'biometric' | 'manual';

// Статусы бронирования
export type BookingStatus = 'active' | 'cancelled' | 'completed';

// Статусы посещаемости
export type AttendanceStatus = 'present' | 'late' | 'absent';

// Модель пользователя
export interface User {
  id: number;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  groupName?: string;   // группа (для студентов)
  rfidCard?: string;    // номер RFID-карты
  createdAt: string;
}

// Модель аудитории
export interface Room {
  id: number;
  name: string;
  capacity: number;
  building: string;
  floor: number;
  equipment: string;   // оборудование (список через запятую)
}

// Модель бронирования
export interface Booking {
  id: number;
  roomId: number;
  roomName: string;
  userId: number;
  userName: string;
  date: string;         // YYYY-MM-DD
  startTime: string;    // HH:MM
  endTime: string;      // HH:MM
  subject: string;
  groupName?: string;
  status: BookingStatus;
  createdAt: string;
}

// Модель расписания (повторяющиеся занятия)
export interface ScheduleEntry {
  id: number;
  roomId: number;
  roomName: string;
  teacherId: number;
  teacherName: string;
  subject: string;
  dayOfWeek: number;    // 1=Пн, 2=Вт, ..., 5=Пт
  startTime: string;    // HH:MM
  endTime: string;      // HH:MM
  groupName: string;
}

// Модель записи посещаемости
export interface AttendanceRecord {
  id: number;
  userId: number;
  userName: string;
  userRole: UserRole;
  date: string;
  method: AttendanceMethod;
  timestamp: string;
  status: AttendanceStatus;
  subject: string;
  roomName: string;
  scheduleId?: number;
}

// Статистика посещаемости
export interface AttendanceStats {
  total: number;
  present: number;
  late: number;
  absent: number;
  percentage: number;
}
