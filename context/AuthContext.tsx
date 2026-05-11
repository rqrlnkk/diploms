/**
 * Контекст аутентификации.
 * Управляет состоянием авторизованного пользователя.
 * Хранит сессию в AsyncStorage между запусками приложения.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { User } from '../models/types';
import { getUserByEmail } from '../services/database';

const SESSION_KEY = 'college_user_session';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  login: async () => ({ success: false }),
  logout: async () => {},
  refreshUser: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Восстановление сессии при старте приложения
  useEffect(() => {
    restoreSession();
  }, []);

  async function restoreSession() {
    try {
      const json = await AsyncStorage.getItem(SESSION_KEY);
      if (json) {
        const saved = JSON.parse(json) as User;
        // Перепроверяем пользователя в БД
        const fresh = await getUserByEmail(saved.email);
        setUser(fresh);
      }
    } catch {
      // Сессия повреждена — сбрасываем
      await AsyncStorage.removeItem(SESSION_KEY);
    } finally {
      setIsLoading(false);
    }
  }

  /** Вход в систему с проверкой по email/паролю */
  async function login(email: string, password: string): Promise<{ success: boolean; error?: string }> {
    try {
      const found = await getUserByEmail(email.trim().toLowerCase());
      if (!found) {
        return { success: false, error: 'Пользователь с таким email не найден' };
      }
      if (found.password !== password) {
        return { success: false, error: 'Неверный пароль' };
      }
      setUser(found);
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(found));
      return { success: true };
    } catch (e) {
      return { success: false, error: 'Ошибка при входе. Попробуйте снова.' };
    }
  }

  /** Выход из системы */
  async function logout() {
    setUser(null);
    await AsyncStorage.removeItem(SESSION_KEY);
  }

  /** Обновить данные текущего пользователя из БД */
  async function refreshUser() {
    if (!user) return;
    const fresh = await getUserByEmail(user.email);
    setUser(fresh);
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

/** Хук для доступа к контексту аутентификации */
export function useAuth() {
  return useContext(AuthContext);
}
