/**
 * Переиспользуемые UI-компоненты.
 * Кнопки, поля ввода, карточки, значки, заголовки.
 */
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useColors } from '../hooks/useColors';

// ─── Кнопка ───────────────────────────────────────────────────────────────────

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Feather.glyphMap;
  style?: ViewStyle;
}

export function Button({
  title, onPress, variant = 'primary', size = 'md',
  disabled, loading, icon, style,
}: ButtonProps) {
  const colors = useColors();

  const bg = {
    primary: colors.primary,
    secondary: colors.secondary,
    danger: colors.destructive,
    ghost: 'transparent',
  }[variant];

  const fg = {
    primary: colors.primaryForeground,
    secondary: colors.foreground,
    danger: colors.destructiveForeground,
    ghost: colors.primary,
  }[variant];

  const pad = { sm: 8, md: 14, lg: 18 }[size];
  const fontSize = { sm: 13, md: 15, lg: 17 }[size];

  async function handlePress() {
    if (disabled || loading) return;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  }

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.75}
      disabled={disabled || loading}
      style={[
        {
          backgroundColor: bg,
          borderRadius: colors.radius,
          paddingVertical: pad,
          paddingHorizontal: pad * 1.5,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: disabled ? 0.5 : 1,
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon && <Feather name={icon} size={fontSize} color={fg} />}
          <Text style={{ color: fg, fontSize, fontWeight: '600' }}>{title}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

// ─── Поле ввода ───────────────────────────────────────────────────────────────

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  icon?: keyof typeof Feather.glyphMap;
  containerStyle?: ViewStyle;
}

export function Input({ label, error, icon, containerStyle, style, ...props }: InputProps) {
  const colors = useColors();
  return (
    <View style={[{ gap: 4 }, containerStyle]}>
      {label && (
        <Text style={{ fontSize: 13, fontWeight: '500', color: colors.mutedForeground, marginLeft: 2 }}>
          {label}
        </Text>
      )}
      <View style={{
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.input,
        borderWidth: 1.5,
        borderColor: error ? colors.destructive : colors.inputBorder,
        borderRadius: colors.radius,
        paddingHorizontal: 12,
      }}>
        {icon && (
          <Feather name={icon} size={16} color={colors.mutedForeground} style={{ marginRight: 8 }} />
        )}
        <TextInput
          placeholderTextColor={colors.mutedForeground}
          style={[{
            flex: 1, paddingVertical: 13, fontSize: 15,
            color: colors.foreground,
          }, style]}
          {...props}
        />
      </View>
      {error && (
        <Text style={{ fontSize: 12, color: colors.destructive, marginLeft: 2 }}>{error}</Text>
      )}
    </View>
  );
}

// ─── Карточка ─────────────────────────────────────────────────────────────────

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
}

export function Card({ children, style, onPress }: CardProps) {
  const colors = useColors();
  const cardStyle = {
    backgroundColor: colors.card,
    borderRadius: colors.radius,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    ...(Platform.OS === 'ios' && { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 }),
    ...(Platform.OS === 'android' && { elevation: 1 }),
  };

  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={[cardStyle, style]}>
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={[cardStyle, style]}>{children}</View>;
}

// ─── Значок (Badge) ───────────────────────────────────────────────────────────

interface BadgeProps {
  label: string;
  color?: string;
  bg?: string;
}

export function Badge({ label, color, bg }: BadgeProps) {
  const colors = useColors();
  return (
    <View style={{
      backgroundColor: bg ?? colors.primaryLight,
      borderRadius: 100,
      paddingHorizontal: 10,
      paddingVertical: 3,
    }}>
      <Text style={{ fontSize: 11, fontWeight: '600', color: color ?? colors.primary }}>
        {label}
      </Text>
    </View>
  );
}

// ─── Разделитель ──────────────────────────────────────────────────────────────

export function Divider({ style }: { style?: ViewStyle }) {
  const colors = useColors();
  return <View style={[{ height: 1, backgroundColor: colors.border }, style]} />;
}

// ─── Заголовок страницы ───────────────────────────────────────────────────────

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  rightElement?: React.ReactNode;
  style?: ViewStyle;
}

export function PageHeader({ title, subtitle, rightElement, style }: PageHeaderProps) {
  const colors = useColors();
  return (
    <View style={[{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }, style]}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 26, fontWeight: '700', color: colors.foreground }}>{title}</Text>
        {subtitle && (
          <Text style={{ fontSize: 14, color: colors.mutedForeground, marginTop: 2 }}>{subtitle}</Text>
        )}
      </View>
      {rightElement}
    </View>
  );
}

// ─── Пустое состояние ─────────────────────────────────────────────────────────

interface EmptyStateProps {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  subtitle?: string;
}

export function EmptyState({ icon, title, subtitle }: EmptyStateProps) {
  const colors = useColors();
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 48, gap: 12 }}>
      <View style={{
        width: 72, height: 72, borderRadius: 36,
        backgroundColor: colors.secondary,
        alignItems: 'center', justifyContent: 'center',
      }}>
        <Feather name={icon} size={32} color={colors.mutedForeground} />
      </View>
      <Text style={{ fontSize: 17, fontWeight: '600', color: colors.foreground, textAlign: 'center' }}>
        {title}
      </Text>
      {subtitle && (
        <Text style={{ fontSize: 14, color: colors.mutedForeground, textAlign: 'center', maxWidth: 260 }}>
          {subtitle}
        </Text>
      )}
    </View>
  );
}

// ─── Строка информации ────────────────────────────────────────────────────────

interface InfoRowProps {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value: string;
}

export function InfoRow({ icon, label, value }: InfoRowProps) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 }}>
      <Feather name={icon} size={14} color={colors.mutedForeground} />
      <Text style={{ fontSize: 13, color: colors.mutedForeground, minWidth: 80 }}>{label}</Text>
      <Text style={{ fontSize: 13, fontWeight: '500', color: colors.foreground, flex: 1 }}>{value}</Text>
    </View>
  );
}

// ─── Иконка статуса посещаемости ──────────────────────────────────────────────

export function AttendanceMethodBadge({ method }: { method: string }) {
  const colors = useColors();
  const config = {
    qr:        { label: 'QR-код',    icon: 'camera' as const,     bg: colors.infoLight,    fg: colors.info },
    rfid:      { label: 'RFID',      icon: 'credit-card' as const, bg: colors.warningLight, fg: colors.warning },
    biometric: { label: 'Биометрия', icon: 'user-check' as const, bg: colors.successLight,  fg: colors.success },
    manual:    { label: 'Вручную',   icon: 'edit-2' as const,     bg: colors.secondary,     fg: colors.mutedForeground },
  }[method] ?? { label: method, icon: 'check-circle' as const, bg: colors.secondary, fg: colors.mutedForeground };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4,
      backgroundColor: config.bg, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 }}>
      <Feather name={config.icon} size={10} color={config.fg} />
      <Text style={{ fontSize: 10, fontWeight: '600', color: config.fg }}>{config.label}</Text>
    </View>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const colors = useColors();
  const config = {
    present:   { label: 'Присутствовал', bg: colors.successLight, fg: colors.success },
    late:      { label: 'Опоздал',       bg: colors.warningLight, fg: colors.warning },
    absent:    { label: 'Отсутствовал',  bg: colors.errorLight,   fg: colors.error },
    active:    { label: 'Активно',       bg: colors.successLight, fg: colors.success },
    cancelled: { label: 'Отменено',      bg: colors.errorLight,   fg: colors.error },
    completed: { label: 'Завершено',     bg: colors.secondary,    fg: colors.mutedForeground },
  }[status] ?? { label: status, bg: colors.secondary, fg: colors.mutedForeground };

  return (
    <View style={{ backgroundColor: config.bg, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={{ fontSize: 11, fontWeight: '600', color: config.fg }}>{config.label}</Text>
    </View>
  );
}

// ─── Роль пользователя ────────────────────────────────────────────────────────

export function RoleBadge({ role }: { role: string }) {
  const colors = useColors();
  const config = {
    student: { label: 'Студент',        bg: '#eff6ff', fg: '#1d4ed8' },
    teacher: { label: 'Преподаватель',  bg: '#f0fdf4', fg: '#15803d' },
    admin:   { label: 'Администратор',  bg: '#faf5ff', fg: '#7c3aed' },
  }[role] ?? { label: role, bg: colors.secondary, fg: colors.foreground };

  return (
    <View style={{ backgroundColor: config.bg, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ fontSize: 12, fontWeight: '700', color: config.fg }}>{config.label}</Text>
    </View>
  );
}
