import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFarm } from '../src/state/useFarm';
import { BLOCKING_DISCLOSURE, blockingConfig } from '../src/domain/blocking';
import { getBlockerStatus, listBlockableApps, openBlockingSettings, syncAppBlocking, type BlockableApp, type BlockerStatus } from '../src/services/appBlocking';
import { Button, Icon } from '../src/components/ui';

const unsupported: BlockerStatus = { available: false, permissionGranted: false, active: false, selectedCount: 0, serviceRunning: false };
const colors = ['#dceaff', '#ffe1eb', '#e6defc', '#d6f3e5', '#ffe7c6', '#d7f2f5'];
const PAGE_SIZE = 6;
const steps = ['Permission', 'Choose apps', 'Your plan'];
const tint = (name: string) => colors[Array.from(name).reduce((sum, c) => sum + c.charCodeAt(0), 0) % colors.length];

export default function AppBlocking() {
    const data = useFarm(s => s.snapshot)!, busy = useFarm(s => s.busy), act = useFarm(s => s.act);
    const saved = blockingConfig(data.settings), insets = useSafeAreaInsets();
    const [enabled, setEnabled] = useState(saved.enabled), [selected, setSelected] = useState(saved.packages);
    const [apps, setApps] = useState<BlockableApp[]>([]), [status, setStatus] = useState(unsupported);
    const [query, setQuery] = useState(''), [error, setError] = useState(''), [loading, setLoading] = useState(true);
    const [step, setStep] = useState(0), [page, setPage] = useState(0);
    const active = data.session?.status === 'running', locked = busy || active;
    const refresh = useCallback(async () => {
        try { setStatus(await getBlockerStatus()); setError(''); }
        catch { setError('Could not check permission. Open phone Settings → Accessibility → Installed apps → Focus Farm app blocking.'); }
    }, []);
    useEffect(() => {
        let mounted = true;
        void Promise.all([getBlockerStatus(), listBlockableApps()]).then(([next, list]) => {
            if (mounted) { setStatus(next); setApps(list.sort((a, b) => a.name.localeCompare(b.name))); }
        }).catch(() => { if (mounted) setError('Could not load apps. Close this window and try again.'); })
            .finally(() => { if (mounted) setLoading(false); });
        const listener = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
        return () => { mounted = false; listener.remove(); };
    }, [refresh]);
    const available = apps.filter(a => !a.protected);
    const visible = available.filter(a => `${a.name} ${a.packageName}`.toLowerCase().includes(query.trim().toLowerCase()));
    const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE)), currentPage = Math.min(page, pages - 1);
    const pageApps = visible.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
    const ready = status.permissionGranted && status.serviceRunning;
    const selectedApps = selected.map(packageName => ({ packageName, name: apps.find(a => a.packageName === packageName)?.name ?? packageName }));
    const toggle = (packageName: string) => {
        if (locked) return;
        setSelected(previous => previous.includes(packageName) ? previous.filter(p => p !== packageName) : [...previous, packageName]);
    };
    const openPermission = () => {
        setError('');
        void act(async repo => {
            try {
                // Persist affirmative disclosure consent before opening any Android settings.
                await repo.configureBlocking({ enabled: false, consented: true, packages: selected });
                await syncAppBlocking(await repo.snapshot());
                await openBlockingSettings();
            } catch (e) {
                setError('Could not open Android settings. On your phone open Settings → Accessibility → Installed apps → Focus Farm app blocking, then switch it on.');
                throw e;
            }
        });
    };
    const save = () => {
        setError('');
        if (enabled && (!status.available || !ready || !saved.consented)) {
            setStep(0); setError('Accept the explanation and enable Focus Farm in Accessibility settings first.'); return;
        }
        if (enabled && !selected.length) { setStep(1); setError('Choose at least one app to block.'); return; }
        void act(async repo => {
            try {
                await repo.configureBlocking({ enabled, packages: selected, consented: saved.consented });
                // A settings or native sync failure must leave this window open for retry.
                await syncAppBlocking(await repo.snapshot());
                router.back();
            } catch (e) { setError(e instanceof Error ? e.message : 'Could not save. Please try again.'); throw e; }
        }, enabled ? 'Your focus shield is ready. Start a session to block your selected apps.' : 'Preferences saved. App blocking is off.');
    };
    return <View style={[s.backdrop, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close app blocking without saving" style={StyleSheet.absoluteFill} onPress={() => router.back()}/>
        <View style={s.sheet} accessibilityViewIsModal>
            <View style={s.header}>
                <View style={s.headingRow}><View style={s.heroIcon}><Icon name="lock" size={27} color="#6551b5"/></View><View style={{ flex: 1 }}><Text style={s.eyebrow}>MAKE SPACE FOR YOU</Text><Text style={s.title}>Focus shield</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Close app blocking" hitSlop={8} style={s.close} onPress={() => router.back()}><Text style={s.closeText}>×</Text></Pressable></View>
                <Text style={s.subtitle}>A quieter phone. A happier little farm.</Text>
                <View style={s.steps}>{steps.map((label, index) => <Pressable accessibilityRole="button" accessibilityState={{ selected: step === index }} accessibilityLabel={`Step ${index + 1}: ${label}`} key={label} onPress={() => { setStep(index); setError(''); }} style={[s.step, step === index && s.stepActive]}><Text style={[s.stepText, step === index && s.stepTextActive]}>{index + 1} · {label}</Text></Pressable>)}</View>
            </View>
            <ScrollView key={step} style={{ flexShrink: 1 }} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
                {active && <View style={s.warning}><Text style={s.copy}>Pause or finish your session before changing blocking preferences.</Text></View>}
                {!status.available && !loading && <View style={s.warning}><Text style={s.cardTitle}>{Platform.OS === 'android' ? 'Open the installed Focus Farm app' : 'Android feature'}</Text><Text style={s.copy}>{Platform.OS === 'android' ? 'App blocking needs the installed Android build. Expo Go supports your timer and farm.' : 'Your timer and farm work here. Blocking is available on Android.'}</Text></View>}
                {step === 0 && <>
                    <View style={[s.card, { backgroundColor: '#e4f5ed' }]}><View style={s.headingRow}><View style={{ flex: 1, gap: 5 }}><Text style={s.cardTitle}>Protect my focus</Text><Text style={s.copy}>Block your chosen apps while the timer runs.</Text></View><Switch accessibilityLabel="Enable app blocking" disabled={locked || !status.available} value={enabled} onValueChange={setEnabled} trackColor={{ false: '#b7c9c1', true: '#47a981' }} thumbColor="#ffffff"/></View><Text style={s.small}>Pausing or ending focus makes your apps available again.</Text></View>
                    <View style={[s.card, { backgroundColor: '#eee8ff' }]}><View style={s.headingRow}><Icon name={ready ? 'check' : 'settings'} color="#6551b5"/><Text style={[s.cardTitle, { flex: 1 }]}>{ready ? 'Permission connected' : 'Let Android lend a hand'}</Text></View><Text style={s.copy}>{BLOCKING_DISCLOSURE}</Text><View style={s.instructions}><Text style={s.instructionTitle}>On your Samsung phone</Text><Text style={s.copy}>Accessibility → Installed apps (or Installed services) → Focus Farm app blocking → On</Text></View><Button title={ready ? 'Open Accessibility settings' : 'I agree · Open Accessibility settings'} disabled={locked || !status.available} style={s.purpleButton} onPress={openPermission}/><Pressable accessibilityRole="button" disabled={busy || !status.available} onPress={() => void refresh()} style={s.textButton}><Text style={s.link}>{status.permissionGranted && !ready ? 'Waiting for Android service · Check again' : 'Already enabled it? Check again'}</Text></Pressable></View>
                </>}
                {step === 1 && <>
                    <View style={s.headingRow}><View style={{ flex: 1, gap: 4 }}><Text style={s.sectionTitle}>Pick your distractions</Text><Text style={s.copy}>{selected.length} selected · Only these apps will be blocked</Text></View><View style={s.count}><Text style={s.countText}>{selected.length}</Text></View></View>
                    <TextInput accessibilityLabel="Search installed apps" value={query} onChangeText={text => { setQuery(text); setPage(0); }} placeholder="Search your apps…" placeholderTextColor="#79738c" autoCorrect={false} style={s.search}/>
                    <View style={s.headingRow}><Pressable accessibilityRole="button" disabled={locked || !status.available || loading} onPress={() => setSelected(available.map(a => a.packageName))} style={s.pill}><Text style={s.link}>Select all apps</Text></Pressable><Pressable accessibilityRole="button" disabled={locked} onPress={() => setSelected([])} style={[s.pill, { backgroundColor: '#ffe5ed' }]}><Text style={[s.link, { color: '#a23f63' }]}>Clear</Text></Pressable></View>
                    {loading ? <View style={s.empty}><ActivityIndicator color="#7358c4"/><Text style={s.copy}>Finding your apps…</Text></View> : !pageApps.length ? <View style={s.empty}><Icon name="garden" size={36} color="#6b977c"/><Text style={s.cardTitle}>{query ? 'No apps found' : 'No apps available yet'}</Text><Text style={s.copy}>{query ? 'Try a different search.' : 'Open the installed Android build to choose apps.'}</Text></View> : <View style={s.grid}>{pageApps.map(app => {
                        const checked = selected.includes(app.packageName);
                        return <Pressable key={app.packageName} accessibilityRole="checkbox" accessibilityLabel={app.name} accessibilityState={{ checked, disabled: locked }} disabled={locked} onPress={() => toggle(app.packageName)} style={[s.appTile, { backgroundColor: tint(app.packageName) }, checked && s.appSelected]}><View style={s.headingRow}><View style={s.appIcon}><Text style={s.initial}>{app.name.slice(0, 1).toUpperCase()}</Text></View><View style={[s.checkbox, checked && s.checked]}>{checked && <Icon name="check" size={14} color="#fff"/>}</View></View><Text numberOfLines={2} style={s.appName}>{app.name}</Text><Text style={s.appHint}>{checked ? 'Blocked during focus' : 'Tap to select'}</Text></Pressable>;
                    })}</View>}
                    <View style={s.pagination}><Pressable accessibilityRole="button" accessibilityLabel="Previous page of apps" disabled={currentPage === 0} onPress={() => setPage(currentPage - 1)} style={[s.pageButton, currentPage === 0 && s.disabled]}><Text style={s.link}>‹ Previous</Text></Pressable><Text accessibilityLiveRegion="polite" style={s.pageLabel}>{currentPage + 1} / {pages}</Text><Pressable accessibilityRole="button" accessibilityLabel="Next page of apps" disabled={currentPage === pages - 1} onPress={() => setPage(currentPage + 1)} style={[s.pageButton, currentPage === pages - 1 && s.disabled]}><Text style={s.link}>Next ›</Text></Pressable></View>
                    <View style={s.safety}><Icon name="heart" size={17} color="#527c68"/><Text style={[s.small, { flex: 1 }]}>Phone, Contacts, Settings, keyboard and home screen always stay available.</Text></View>
                </>}
                {step === 2 && <>
                    <View style={[s.card, { backgroundColor: '#fff0cf', alignItems: 'center' }]}><View style={[s.heroIcon, { backgroundColor: '#fff9e9' }]}><Icon name="garden" size={32} color="#8c7236"/></View><Text style={s.sectionTitle}>{enabled ? 'A little less distraction' : 'Your apps, your choice'}</Text><Text style={[s.copy, { textAlign: 'center' }]}>{enabled ? `${selected.length} selected apps will be covered during focus. Your garden gets your attention.` : 'Blocking is off. Your app selection will be saved for later.'}</Text></View>
                    <View style={[s.card, { backgroundColor: '#e4f5ed' }]}><Text style={s.cardTitle}>{ready ? '✓ Android permission connected' : '○ Android permission needed'}</Text><Text style={s.copy}>Blocking starts with a focus session and stops on pause, completion or cancellation.</Text></View>
                    <Text style={s.cardTitle}>Your selected apps · {selected.length}</Text><View style={s.chips}>{selectedApps.slice(0, 12).map(app => <View key={app.packageName} style={[s.chip, { backgroundColor: tint(app.packageName) }]}><Text style={s.chipText}>{app.name}</Text></View>)}</View>{selected.length > 12 && <Text style={s.small}>And {selected.length - 12} more. Review them on Choose apps.</Text>}{!selected.length && <Text style={s.copy}>No apps selected yet. Choose apps to make your focus list.</Text>}
                    <Pressable accessibilityRole="button" onPress={() => setStep(1)} style={s.textButton}><Text style={s.link}>Edit my app selection →</Text></Pressable><Text style={s.small}>You can return to Focus Farm or use Emergency end session from the blocking screen. Ending early earns no coins, XP or growth.</Text>
                </>}
            </ScrollView>
            <View style={s.footer}>
                {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
                <View style={s.headingRow}><Pressable accessibilityRole="button" onPress={() => step === 0 ? router.back() : setStep(step - 1)} style={s.pageButton}><Text style={s.link}>{step === 0 ? 'Cancel' : '‹ Back'}</Text></Pressable><Text style={s.pageLabel}>Step {step + 1} of 3</Text>{step < 2 ? <Pressable accessibilityRole="button" onPress={() => setStep(step + 1)} style={s.pageButton}><Text style={s.link}>Next ›</Text></Pressable> : <View style={{ width: 76 }}/>}</View>
                <Button title={busy ? 'Saving…' : 'Save preferences'} disabled={locked} style={s.purpleButton} onPress={save}/>
            </View>
        </View>
    </View>;
}
const s = StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: '#29213988', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, paddingTop: 12 },
    sheet: { width: '100%', maxWidth: 480, maxHeight: '100%', flexShrink: 1, borderRadius: 28, backgroundColor: '#fffdfb', overflow: 'hidden', elevation: 14 },
    header: { padding: 20, paddingBottom: 15, gap: 12, backgroundColor: '#f2eaff' },
    headingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    heroIcon: { width: 53, height: 53, borderRadius: 18, backgroundColor: '#e1d5fb', justifyContent: 'center', alignItems: 'center' },
    eyebrow: { fontSize: 9, fontWeight: '800', letterSpacing: 1.5, color: '#74608f', marginBottom: 3 },
    title: { fontSize: 27, fontWeight: '800', letterSpacing: -.8, color: '#3f3159' },
    subtitle: { fontSize: 13, lineHeight: 19, color: '#71617f' },
    close: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#ffffffaa', justifyContent: 'center', alignItems: 'center' },
    closeText: { fontSize: 27, color: '#65517d' },
    steps: { flexDirection: 'row', gap: 5 }, step: { flex: 1, paddingVertical: 11, paddingHorizontal: 3, borderRadius: 12, alignItems: 'center' }, stepActive: { backgroundColor: '#7358b8' },
    stepText: { fontSize: 10, fontWeight: '700', color: '#766584' }, stepTextActive: { color: '#fff' },
    body: { padding: 18, gap: 14 }, card: { padding: 16, borderRadius: 20, gap: 12 },
    cardTitle: { fontSize: 15, fontWeight: '800', color: '#40384c' }, sectionTitle: { fontSize: 21, fontWeight: '800', color: '#40384c', letterSpacing: -.5 },
    copy: { fontSize: 13, lineHeight: 20, color: '#554e60' }, small: { fontSize: 11, lineHeight: 17, color: '#686272' },
    instructions: { backgroundColor: '#ffffffb8', borderRadius: 13, padding: 12, gap: 5 }, instructionTitle: { color: '#594883', fontSize: 12, fontWeight: '800' },
    purpleButton: { backgroundColor: '#7358b8', borderRadius: 15, minHeight: 49 }, textButton: { paddingVertical: 10, minHeight: 44, justifyContent: 'center' }, link: { color: '#61459d', fontSize: 12, fontWeight: '800' },
    warning: { backgroundColor: '#fff0d1', padding: 14, borderRadius: 15, gap: 5 }, count: { width: 40, height: 40, backgroundColor: '#eee4ff', borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, countText: { color: '#694aa8', fontSize: 18, fontWeight: '800' },
    search: { backgroundColor: '#f4f1f8', borderRadius: 14, borderWidth: 1, borderColor: '#e4dced', color: '#40384c', fontSize: 14, padding: 13 },
    pill: { backgroundColor: '#eee5ff', paddingHorizontal: 15, paddingVertical: 12, borderRadius: 20, minHeight: 44 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, appTile: { width: '48%', flexGrow: 1, maxWidth: '50%', borderWidth: 2, borderColor: 'transparent', borderRadius: 18, padding: 12, gap: 8 }, appSelected: { borderColor: '#7358b8' },
    appIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffffbb' }, initial: { fontSize: 18, fontWeight: '800', color: '#574675' },
    checkbox: { marginLeft: 'auto', width: 23, height: 23, borderRadius: 8, backgroundColor: '#ffffffb8', borderWidth: 1, borderColor: '#9c8bb3', alignItems: 'center', justifyContent: 'center' }, checked: { backgroundColor: '#7358b8', borderColor: '#7358b8' },
    appName: { fontSize: 13, fontWeight: '800', color: '#44394e' }, appHint: { fontSize: 10, color: '#645770' },
    pagination: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, pageButton: { paddingHorizontal: 9, paddingVertical: 12, minHeight: 44, minWidth: 76, alignItems: 'center' }, pageLabel: { color: '#766883', fontSize: 12, fontWeight: '700' }, disabled: { opacity: .3 },
    safety: { flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#edf7f1', borderRadius: 13, padding: 12 }, empty: { padding: 25, alignItems: 'center', gap: 12 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 }, chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 }, chipText: { fontSize: 12, fontWeight: '600', color: '#50415f' },
    footer: { paddingHorizontal: 18, paddingBottom: 16, paddingTop: 5, gap: 6, backgroundColor: '#fffdfb', borderTopWidth: 1, borderTopColor: '#ece5f4' }, error: { color: '#9e3551', backgroundColor: '#ffedf1', padding: 10, borderRadius: 10, fontSize: 12, lineHeight: 18 },
});
