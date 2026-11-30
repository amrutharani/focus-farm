import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
export const palette = { cream: '#fff9f1', ink: '#3d3934', muted: '#827b71', line: '#e7dfd2', pink: '#edc3bd', sage: '#78976b', sky: '#e1f0f8', rose: '#a86557', white: '#fffdf8', gold: '#c69948' };
export const common = StyleSheet.create({ title: { fontSize: 27, fontWeight: '800', letterSpacing: -.7, color: palette.ink }, sub: { fontSize: 13, lineHeight: 20, color: palette.muted }, row: { flexDirection: 'row', alignItems: 'center', gap: 10 }, label: { fontSize: 12, fontWeight: '700', color: palette.ink }, input: { borderWidth: 1, borderColor: palette.line, borderRadius: 12, backgroundColor: palette.white, color: palette.ink, padding: 13, fontSize: 14 }, section: { marginTop: 22, gap: 12 } });
export function Icon({ name, size = 22, color = palette.ink }: {
    name: string;
    size?: number;
    color?: string;
}) { const paths: Record<string, string> = { home: 'M4 10L12 3L20 10V21H5V10M9 21V14H15V21', garden: 'M12 21V10M12 14Q2 15 3 6Q12 4 12 14M12 10Q22 11 21 2Q12 1 12 10', cat: 'M4 10L3 3L9 7Q12 5 15 7L21 3L20 14Q19 21 12 21Q4 21 4 10M8 12H9M15 12H16M11 16H13', shop: 'M3 8L5 3H19L21 8V11H3ZM5 11V21H19V11M9 21V15H15V21', profile: 'M12 13A5 5 0 1 0 12 3A5 5 0 1 0 12 13M3 22Q3 15 12 15Q21 15 21 22', back: 'M16 4L8 12L16 20', clock: 'M12 7V12L16 14', check: 'M4 12L9 17L20 6', lock: 'M7 10V7A5 5 0 0 1 17 7V10M5 10H19V21H5Z', coin: 'M12 5V19M16 8Q8 4 8 10Q8 13 14 13Q19 16 10 18', paw: 'M6 16Q3 24 12 20Q21 24 18 16L15 12H9Z', settings: 'M3 7H21M3 17H21M8 3V11M16 13V21', plus: 'M12 4V20M4 12H20', heart: 'M12 21L3 12Q-1 4 7 3Q11 3 12 7Q13 3 18 3Q25 4 21 12Z' }; return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">{name === 'clock' && <Circle cx="12" cy="12" r="10"/>}{name === 'coin' && <Circle cx="12" cy="12" r="10"/>}<Path d={paths[name] ?? paths.garden}/></Svg>; }
export function Label({ children, muted = false }: {
    children: React.ReactNode;
    muted?: boolean;
}) { return <Text style={{ color: muted ? palette.muted : palette.ink, fontSize: 13, lineHeight: 20 }}>{children}</Text>; }
export function Button({ title, onPress, disabled = false, secondary = false, style }: {
    title: string;
    onPress: () => void;
    disabled?: boolean;
    secondary?: boolean;
    style?: ViewStyle;
}) { return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [{ minHeight: 46, paddingHorizontal: 17, paddingVertical: 13, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: secondary ? '#eee9de' : palette.rose, opacity: disabled ? .42 : pressed ? .75 : 1 }, style]}><Text style={{ fontWeight: '700', fontSize: 13, color: secondary ? palette.ink : palette.white }}>{title}</Text></Pressable>; }
export function Card({ children, style }: {
    children: React.ReactNode;
    style?: ViewStyle;
}) { return <View style={[{ padding: 18, borderRadius: 18, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.white, gap: 10 }, style]}>{children}</View>; }
export function Screen({ children, title, subtitle }: {
    children: React.ReactNode;
    title: string;
    subtitle?: string;
}) { return <ScrollView style={{ flex: 1, backgroundColor: palette.cream }} contentContainerStyle={{ padding: 22, paddingBottom: 35, gap: 18 }} keyboardShouldPersistTaps="handled"><View style={{ gap: 7 }}><Text style={common.title}>{title}</Text>{subtitle && <Text style={common.sub}>{subtitle}</Text>}</View>{children}</ScrollView>; }
export function Progress({ value, label }: {
    value: number;
    label?: string;
}) { return <View style={{ gap: 6 }}>{label && <Text style={{ fontSize: 11, color: palette.muted }}>{label}</Text>}<View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(1, value) * 100) }} style={{ height: 6, borderRadius: 4, backgroundColor: '#e5e8da', overflow: 'hidden' }}><View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: 6, backgroundColor: palette.sage, borderRadius: 4 }}/></View></View>; }
export function Loading() { return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cream, gap: 15 }}><ActivityIndicator color={palette.rose}/><Label>Opening your farm…</Label></View>; }
