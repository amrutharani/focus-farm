import React, { useEffect, useState } from 'react';
import { AppState, Modal, Text, TextInput, View, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFarm } from '../src/state/useFarm';
import { Button, Card, Label, Loading, common, palette } from '../src/components/ui';
import { KittenArt } from '../src/components/Art';
export default function Root() {
    const init = useFarm(s => s.init), loading = useFarm(s => s.loading), error = useFarm(s => s.error), snapshot = useFarm(s => s.snapshot), notice = useFarm(s => s.notice), busy = useFarm(s => s.busy);
    const [name, setName] = useState('');
    useEffect(() => {
        void init();
        const interval = setInterval(() => useFarm.getState().pulse(), 1000);
        const listener = AppState.addEventListener('change', state => {
            if (state === 'active')
                void useFarm.getState().act(repo => repo.recover());
        });
        return () => { clearInterval(interval); listener.remove(); };
    }, [init]);
    useEffect(() => {
        if (!notice)
            return;
        const timer = setTimeout(() => useFarm.getState().clearNotice(), 6000);
        return () => clearTimeout(timer);
    }, [notice]);
    return <SafeAreaProvider><SafeAreaView style={styles.root} edges={['top', 'left', 'right']}><StatusBar style="dark"/>{loading ? <Loading /> : error ? <View style={{ padding: 25, flex: 1, justifyContent: 'center' }}><Card><Text style={common.title}>Your farm is safe.</Text><Label>{error}</Label><Button title="Try opening again" onPress={() => void init()}/></Card></View> : <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.cream } }}><Stack.Screen name="(tabs)"/><Stack.Screen name="farm" options={{ animation: 'fade' }}/><Stack.Screen name="blocking" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }}/><Stack.Screen name="forest" options={{ animation: 'fade' }}/></Stack>}
 <Modal visible={!!snapshot && !snapshot.settings.nickname} transparent animationType="fade" onRequestClose={() => { }}><View style={styles.modal}><Card style={{ width: '100%', maxWidth: 360 }}><View style={{ alignItems: 'center' }}><KittenArt size={105} happy/></View><Text style={common.title}>Make yourself at home.</Text><Label muted>What should we call you?</Label><TextInput accessibilityLabel="Nickname" placeholder="Your nickname" maxLength={24} value={name} onChangeText={setName} style={common.input}/><Button disabled={busy} title="Let’s grow something" onPress={() => void useFarm.getState().act(repo => repo.setSetting('nickname', name.trim() || 'friend'))}/></Card></View></Modal>
 {notice && <View accessibilityLiveRegion="polite" style={styles.notice}><Text style={{ color: palette.white, fontSize: 12, lineHeight: 18 }}>{notice}</Text></View>}
 </SafeAreaView></SafeAreaProvider>;
}
const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: palette.cream }, modal: { flex: 1, backgroundColor: '#463c3266', justifyContent: 'center', alignItems: 'center', padding: 24 }, notice: { position: 'absolute', bottom: 88, left: 20, right: 20, padding: 15, borderRadius: 12, backgroundColor: '#514d43', zIndex: 20 } });
