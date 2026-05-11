/**
 * Цветовая палитра приложения «Бронирование аудиторий».
 * Тема: профессиональный тёмно-синий / корпоративный стиль.
 */
const colors = {
  light: {
    // Основные
    text: '#1e293b',
    tint: '#1d4ed8',
    background: '#f1f5f9',
    foreground: '#1e293b',

    // Карточки
    card: '#ffffff',
    cardForeground: '#1e293b',

    // Первичный (кнопки, ссылки, активные состояния)
    primary: '#1d4ed8',
    primaryForeground: '#ffffff',
    primaryLight: '#dbeafe',

    // Вторичный
    secondary: '#eff6ff',
    secondaryForeground: '#1e293b',

    // Приглушённые элементы
    muted: '#f8fafc',
    mutedForeground: '#64748b',

    // Акцент
    accent: '#3b82f6',
    accentForeground: '#ffffff',

    // Деструктивные действия
    destructive: '#ef4444',
    destructiveForeground: '#ffffff',

    // Границы и поля ввода
    border: '#e2e8f0',
    input: '#ffffff',
    inputBorder: '#cbd5e1',

    // Семантические цвета
    success: '#16a34a',
    successLight: '#dcfce7',
    warning: '#d97706',
    warningLight: '#fef3c7',
    error: '#dc2626',
    errorLight: '#fee2e2',
    info: '#0284c7',
    infoLight: '#e0f2fe',

    // Поверхности
    surface: '#ffffff',
    surfaceSecondary: '#f8fafc',

    // Навигация
    tabBar: '#ffffff',
    tabBarBorder: '#e2e8f0',

    // Тёмно-синий заголовок
    header: '#1e3a8a',
    headerForeground: '#ffffff',
  },

  radius: 12,
} as const;

export default colors;
