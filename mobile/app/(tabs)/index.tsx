import React, { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import { useFarm } from '../../src/state/useFarm';
import { Button, Card, Icon, Label, common, palette } from '../../src/components/ui';
import { PlantLife } from '../../src/components/PlantLife';
import { FocusPlant } from '../../src/components/FocusPlant';
import { ensureBlockingReady } from '../../src/services/appBlocking';
import { blockingConfig } from '../../src/domain/blocking';
import { homeFocusPlant, remainingSeconds } from '../../src/domain/rules';
const quotes = ['One small step is enough to begin.', 'Start with the next sentence, not the whole chapter.', 'You can go slowly and still get somewhere.', 'Give this one thing your attention.', 'Small efforts add up.', 'Take your time. Then take a break.', 'You have done difficult things before.', 'A little focus is enough today.'];
export default function Home() {
    const data = useFarm(s => s.snapshot)!, now = useFarm(s => s.now), busy = useFarm(s => s.busy), act = useFarm(s => s.act);
    const [minutes, setMinutes] = useState(25), [customOpen, setCustomOpen] = useState(false), [task, setTask] = useState('');
    const blockingError = useFarm(s => s.blockingError);
    const blockConfig = blockingConfig(data.settings);
    const session = data.session;
    const seconds = session ? remainingSeconds(session, now) : minutes * 60;
    const running = session?.status === 'running';
    const { plant: selected, sessionOnly } = homeFocusPlant(data.plants, data.stats.selected_plant_id ?? data.settings.last_session_tree_id ?? null, session);
    const { width } = useWindowDimensions();
    const breakLeft = Math.max(0, Math.ceil((Number(data.settings.break_until || 0) - now) / 1000));
    return <ScrollView style={styles.page} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 14, gap: 12 }} keyboardShouldPersistTaps="handled"><Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height={480} viewBox="0 0 400 480"><Circle cx={348} cy={92} r={33} fill="#f1d68c"/><Path d="M-10 230Q-20 207 5 201Q19 176 38 199Q66 186 75 211Q100 226 79 232Z" fill="#fffefa"/><Path d="M320 384Q309 368 330 361Q340 339 357 361Q384 350 392 373Q411 384 395 390Z" fill="#fffefa"/></Svg>
 <View style={[common.row, { justifyContent: 'space-between' }]}><Text style={{ fontSize: 17, fontWeight: '800', color: palette.ink }}>focus farm.</Text><View style={[common.row, { backgroundColor: '#fffaf0', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12 }]}><Icon name="coin" color={palette.gold} size={18}/><Text style={common.label}>{data.balance}</Text></View></View>
 <View style={{ gap: 7, alignItems: 'center', marginTop: 0 }}><Text style={{ fontSize: 20, fontWeight: '800', color: palette.ink }}>You can do it, {data.settings.nickname || 'friend'}!</Text><Text style={{ fontSize: 12, color: '#756f69', textAlign: 'center', lineHeight: 19 }}>{quotes[(Number(data.settings.quote_index) || 0) % quotes.length]}</Text></View>
 <Card style={{ width: '100%', maxWidth: 380, alignSelf: 'center', marginTop: 5, backgroundColor: '#fffdf8', padding: 16, gap: 8 }}>
 <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ gap: 7 }}>{[25, 30, 45, 50, 60, 75, 90, 105, 120].map(n => <Pressable accessibilityRole="button" disabled={!!session} key={n} onPress={() => setMinutes(n)} style={[styles.preset, (session ? session.planned_seconds / 60 : minutes) === n && styles.selected]}><Text style={styles.presetText}>{n} min</Text></Pressable>)}<Pressable accessibilityRole="button" disabled={!!session} onPress={() => setCustomOpen(true)} style={[styles.preset, ![25, 30, 45, 50, 60, 75, 90, 105, 120].includes(session ? session.planned_seconds / 60 : minutes) && styles.selected]}><Text style={styles.presetText}>Choose</Text></Pressable></ScrollView>
 <Text style={{ fontSize: 11, color: palette.muted, textAlign: 'center' }}>Every plant grows in 25 focus minutes · Extra time grows the next</Text>
 <View style={[common.row, { justifyContent: 'space-between', alignItems: 'center', gap: 8 }]}><View accessibilityRole="timer" accessibilityLabel={`${Math.floor(seconds / 60)} minutes ${seconds % 60} seconds remaining`} style={{ flex: 1, alignItems: 'center', paddingVertical: 7 }}><Text style={{ fontSize: width < 360 ? 43 : 50, fontWeight: '700', letterSpacing: -2.5, color: '#363532', fontVariant: ['tabular-nums'] }}>{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</Text><Text style={{ fontSize: 10, color: palette.muted, textAlign: 'center', marginTop: 6 }}>{running ? 'One thing at a time.' : session ? 'Paused. Progress saved.' : 'Ready when you are.'}</Text></View></View>


 <TextInput value={session?.task ?? task} editable={!session} onChangeText={setTask} maxLength={90} placeholder="What are you working on?" placeholderTextColor="#9a9186" style={[common.input, { backgroundColor: 'transparent', fontSize: 12, padding: 9 }]}/>
 <View style={common.row}><Button style={{ flex: 1 }} disabled={busy} title={running ? 'Pause' : session ? 'Resume' : 'Start focus'} onPress={() => void act(async (repo) => {
            if (running)
                await repo.pause();
            else if (session) {
                await ensureBlockingReady(data);
                await repo.resume();
            }
            else {
                await ensureBlockingReady(data);
                await repo.setSetting('break_until', '0');
                await repo.start(minutes, task);
            }
        })}/>{session && <Button title="End" secondary disabled={busy} onPress={() => Alert.alert('End this session?', 'Time spent will stay in history. Coins, XP, and plant growth are earned only for completed sessions.', [{ text: 'Keep focusing', style: 'cancel' }, { text: 'End session', style: 'destructive', onPress: () => void act(repo => repo.cancel(), 'Session ended. You can start again whenever you are ready.') }])}/>}</View>
 {!session && breakLeft > 0 && <Label muted>Break: {Math.floor(breakLeft / 60)}:{String(breakLeft % 60).padStart(2, '0')} remaining. Rest away from the screen.</Label>}
 <Label muted>{blockingError ?? (blockConfig.enabled ? `${blockConfig.packages.length} apps selected for blocking${session?.status === 'paused' ? ' · Paused' : running ? ' · During focus' : ''}` : 'App blocking is off')}</Label>
 {!session && <Button title="Choose apps to block" secondary onPress={() => router.push('/blocking')}/>}
 <Button title="See cattle" secondary onPress={() => router.push('/farm')}/>
 </Card>
 <View style={{ flex: 1, minHeight: 235, marginHorizontal: -20, backgroundColor: palette.sky, overflow: 'hidden' }}>
 <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 400 260" preserveAspectRatio="none"><Path d="M0 56Q100 0 211 64Q310 20 400 54V260H0Z" fill="#c9dea8"/><Path d="M0 120Q130 52 245 113Q335 78 400 104V260H0Z" fill="#a9ce7c"/><Path d="M0 188Q180 121 400 180V260H0Z" fill="#91bc66"/><Path d="M0 229Q190 181 400 220V260H0Z" fill="#82ac59"/><Path d="M35 201L38 186M43 205L48 193M350 199L355 184M363 204L370 191" stroke="#618941" strokeWidth={2} strokeLinecap="round"/><Circle cx={63} cy={180} r={4} fill="#fff3c0"/><Circle cx={330} cy={205} r={4} fill="#ffd5ca"/></Svg>
 <FocusPlant scenic sessionOnly={sessionOnly} session={session} now={now} plant={selected} running={running} animations={data.settings.motion !== 'off'} size={Math.min(280, width * .65)} onPress={() => selected && !sessionOnly ? router.push({ pathname: '/garden', params: { plantId: selected.id } }) : router.push(session ? '/garden' : '/shop')}/>
 <PlantLife running={running} animations={data.settings.motion !== 'off'} hasGrowingPlant={!!selected && selected.growth_minutes < selected.required_minutes}/>
 <View style={[common.row, { justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 12, backgroundColor: '#fffaf0e8' }]}><Label><Text style={{ fontWeight: '800' }}>{data.todayMinutes}</Text> min today</Label><Label><Text style={{ fontWeight: '800' }}>{data.stats.xp}</Text> focus XP</Label></View>
 </View>

 <Modal visible={customOpen} transparent animationType="fade" onRequestClose={() => setCustomOpen(false)}><View style={{ flex: 1, justifyContent: 'center', padding: 28, backgroundColor: '#3d393455' }}><Card><Text style={common.title}>Your own pace</Text><Label muted>Choose 1–120 minutes.</Label><ScrollView style={{ maxHeight: 280 }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{Array.from({ length: 120 }, (_, i) => i + 1).map(n => <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} minutes`} accessibilityState={{ selected: minutes === n }} onPress={() => { setMinutes(n); setCustomOpen(false); }} style={[styles.preset, minutes === n && styles.selected]}><Text style={styles.presetText}>{n} min</Text></Pressable>)}</ScrollView><Button secondary title="Cancel" onPress={() => setCustomOpen(false)}/></Card></View></Modal>
 </ScrollView>;
}
const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: palette.sky }, preset: { minWidth: 65, paddingHorizontal: 10, paddingVertical: 10, borderRadius: 9, backgroundColor: '#f1ede5', alignItems: 'center' }, selected: { backgroundColor: '#e7c6bd' }, presetText: { fontSize: 11, fontWeight: '700', color: palette.ink } });
