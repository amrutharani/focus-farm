import { router } from 'expo-router';
import { CARE } from '../../src/domain/catalog';
import React, { useState } from 'react';
import { Alert, Switch, Text, TextInput, View } from 'react-native';
import { useFarm } from '../../src/state/useFarm';
import { Button, Card, Icon, Label, Screen, common, palette } from '../../src/components/ui';
import { requestReminders, setDailyReminder } from '../../src/services/notifications';
import { localDay } from '../../src/domain/rules';
const titles: Record<string, string> = { 'first-focus': 'First focus', 'kitten': '60 focus minutes', 'three-active-days': 'Three active days', 'tulip': 'Tulip grower', 'rose': 'Rose grower', 'cherry': 'Blossom grower' };
export default function Profile() {
    const data = useFarm(s => s.snapshot)!, busy = useFarm(s => s.busy), act = useFarm(s => s.act);
    const [name, setName] = useState(data.settings.nickname || ''), [hour, setHour] = useState(data.settings.reminder_hour || '18');
    const active = data.session?.status === 'running';
    return <Screen title={data.settings.nickname || 'Your profile'} subtitle="Time you made for yourself.">
 <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>{[[data.stats.total_minutes, 'Total minutes'], [data.todayMinutes, 'Minutes today'], [data.stats.xp, 'Focus XP'], [data.activeDays.length, 'Active days'], [data.streak, 'Day streak'], [data.balance, 'Farm Coins']].map(([value, label]) => <Card key={String(label)} style={{ width: '48%', padding: 15 }}><Text style={{ fontSize: 26, fontWeight: '800', color: palette.ink }}>{value}</Text><Text style={{ fontSize: 10, color: palette.muted }}>{label}</Text></Card>)}</View>
 <Label muted>An active day means {CARE.activeMinutes} completed focus minutes. Streaks are a record, never a requirement.</Label>
 <Text style={{ fontSize: 18, fontWeight: '800', color: palette.ink }}>Achievements</Text><Card>{Object.entries(titles).map(([id, title]) => <View key={id} style={common.row}><Icon name={data.unlocks.includes(id) ? 'check' : 'lock'} size={17} color={data.unlocks.includes(id) ? palette.sage : palette.muted}/><Label muted={!data.unlocks.includes(id)}>{title}</Label></View>)}</Card>
 <Card><Text style={common.label}>Block distracting apps</Text><Label muted>Choose Android apps to block during focus. Phone and Contacts stay available.</Label><Button title="App blocking" secondary onPress={() => router.push('/blocking')}/></Card>
 <Card><Text style={common.label}>Your nickname</Text><TextInput accessibilityLabel="Nickname" value={name} onChangeText={setName} maxLength={24} style={common.input}/><Button secondary title="Save nickname" disabled={busy} onPress={() => void act(repo => repo.setSetting('nickname', name.trim() || 'friend'), 'Nickname saved.')}/></Card>
 <Card><View style={[common.row, { justifyContent: 'space-between' }]}><View style={{ flex: 1, gap: 5 }}><Text style={common.label}>Vacation mode</Text><Label muted>Freeze pet-care days while you’re away.</Label></View><Switch accessibilityLabel="Vacation mode" disabled={busy || active} value={data.settings.vacation === 'true'} onValueChange={value => void act(repo => repo.vacation(value), value ? 'Care is paused. Enjoy your time away.' : 'Welcome back. Care has resumed.')}/></View>{active && <Label muted>Finish or pause focus to change pet care.</Label>}</Card>
 <Card><View style={[common.row, { justifyContent: 'space-between' }]}><Text style={common.label}>Garden animations</Text><Switch accessibilityLabel="Garden animations" value={data.settings.motion !== 'off'} onValueChange={value => void act(repo => repo.setSetting('motion', value ? 'on' : 'off'))}/></View><Label muted>Device reduced-motion settings are respected.</Label></Card>
 <Card><View style={[common.row, { justifyContent: 'space-between' }]}><Text style={common.label}>Session-finish notification</Text><Switch accessibilityLabel="Session finish notifications" disabled={busy} value={data.settings.notifications === 'true'} onValueChange={value => void act(async (repo) => {
            if (value && !await requestReminders())
                throw new Error('Notifications are disabled. You can enable them in phone settings.');
            await repo.setSetting('notifications', String(value));
        })}/></View><Label muted>Optional. No pet-care notifications during focus.</Label></Card>
 <Card><View style={[common.row, { justifyContent: 'space-between' }]}><Text style={common.label}>Daily focus reminder</Text><Switch accessibilityLabel="Daily focus reminder" disabled={busy || active} value={data.settings.reminder === 'true'} onValueChange={value => void act(async (repo) => {
            const h = Number(hour);
            if (!Number.isInteger(h) || h < 0 || h > 23)
                throw new Error('Choose an hour from 0–23.');
            if (value && !await requestReminders())
                throw new Error('Notification permission was not granted.');
            await setDailyReminder(value, h);
            await repo.setSetting('reminder', String(value));
            await repo.setSetting('reminder_hour', String(h));
        }, 'Reminder preference saved.')}/></View><TextInput accessibilityLabel="Reminder hour, 0 to 23" keyboardType="number-pad" maxLength={2} value={hour} onChangeText={setHour} style={common.input}/><Label muted>Local hour, 0–23. Turn the reminder off and on to change its time.</Label></Card>
 <Text style={{ fontSize: 18, fontWeight: '800', color: palette.ink }}>Focus history</Text>{!data.history.length && <Label muted>Your next session will appear here.</Label>}{data.history.map(session => <Card key={session.id} style={{ padding: 15 }}><View style={[common.row, { justifyContent: 'space-between' }]}><Text style={[common.label, { flex: 1 }]}>{session.task || 'Focus session'}</Text><Text style={{ fontSize: 11, color: session.status === 'completed' ? palette.sage : palette.muted }}>{session.status === 'completed' ? `${session.planned_seconds / 60} min · +${session.planned_seconds / 60} coins` : `${Math.floor(session.elapsed_seconds / 60)} min · ended early`}</Text></View><Text style={{ fontSize: 10, color: palette.muted }}>{new Date(session.completed_at ?? session.started_at).toLocaleString()} · {session.day === localDay() ? 'Today' : session.day}</Text></Card>)}
 <Button title="About your data" secondary onPress={() => Alert.alert('On your device', 'Focus Farm uses local SQLite. Your history, wallet, plants, and care stay on this device. No accounts, backend, ads, or payments are required. Uninstalling can remove local data; back up your device first.')}/>
 </Screen>;
}
