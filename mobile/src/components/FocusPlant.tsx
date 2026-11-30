import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { PlantArt } from './Plants';
import { palette, Progress } from './ui';
import { itemById, type PlantKind } from '../domain/catalog';
import { growthStage, previewGrowthBatch, type Session, type OwnedPlant } from '../domain/rules';
export function plantName(plant: OwnedPlant) { return plant.legacy_kind ? `${plant.legacy_kind[0].toUpperCase() + plant.legacy_kind.slice(1)} tree` : itemById(plant.catalog_id)?.name || 'Your plant'; }
export function FocusPlant({ plant, running, animations, onPress, size = 88, scenic = false, session = null, now = 0, sessionOnly = false }: {
    plant?: OwnedPlant;
    running: boolean;
    animations: boolean;
    onPress: () => void;
    size?: number;
    scenic?: boolean;
    session?: Session | null;
    now?: number;
    sessionOnly?: boolean;
}) {
    const [space, setSpace] = useState(220);
    const artSize = scenic ? Math.min(size, Math.max(110, space - 86)) : size;
    const reduce = useReducedMotion();
    const breathe = useSharedValue(1), celebrate = useSharedValue(1);
    const previous = useRef({ id: plant?.id, minutes: plant?.growth_minutes ?? 0 });
    const [gain, setGain] = useState(0);
    const planted = !!plant;
    const mature = !!plant && plant.growth_minutes >= plant.required_minutes;
    useEffect(() => {
        if (running && animations && !reduce && planted && !mature)
            breathe.value = withRepeat(withTiming(1.035, { duration: 2300 }), -1, true);
        else {
            cancelAnimation(breathe);
            breathe.value = 1;
        }
        return () => cancelAnimation(breathe);
    }, [running, animations, reduce, planted, mature, breathe]);
    useEffect(() => {
        const minutes = plant?.growth_minutes ?? 0;
        const delta = previous.current.id === plant?.id ? minutes - previous.current.minutes : 0;
        previous.current = { id: plant?.id, minutes };
        if (delta <= 0) {
            setGain(0);
            return;
        }
        setGain(delta);
        if (animations && !reduce)
            celebrate.value = withSequence(withTiming(1.13, { duration: 230 }), withTiming(1, { duration: 350 }));
        const timeout = setTimeout(() => setGain(0), 4500);
        return () => { clearTimeout(timeout); cancelAnimation(celebrate); };
    }, [plant?.id, plant?.growth_minutes, animations, reduce, celebrate]);
    const style = useAnimatedStyle(() => ({ transform: [{ scale: breathe.value * celebrate.value }] }));
    const batch = plant ? previewGrowthBatch(plant, sessionOnly && session ? { ...session, growth_baseline: 0 } : session, now) : { minutes: 0, ready: 0, pending: false };
    const visualMinutes = batch.minutes;
    const stage = plant ? growthStage(visualMinutes, plant.required_minutes) : 0;
    const pending = batch.pending;
    return <Pressable accessibilityRole="button" accessibilityLabel={sessionOnly ? 'Your beautiful tree is growing with this focus session. View your garden.' : plant ? `${plantName(plant)}, ${plant.growth_minutes} of ${plant.required_minutes} focus minutes. View its garden spot.` : running ? 'View your garden.' : 'Choose your first plant.'} onPress={onPress} onLayout={e => {
            if (scenic)
                setSpace(e.nativeEvent.layout.height);
        }} style={({ pressed }) => scenic ? { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingVertical: 12, opacity: pressed ? .8 : 1 } : { width: size + 12, alignItems: 'center', paddingVertical: 5, borderRadius: 12, backgroundColor: pressed ? '#f2efdf' : '#f6f5e9' }}>
 <Animated.View style={style}><PlantArt kind={(plant?.catalog_id || 'sunflower') as PlantKind} stage={stage} size={artSize}/></Animated.View>
 <Text style={{ fontSize: scenic ? 15 : 10, fontWeight: '700', color: palette.ink, textAlign: 'center', paddingHorizontal: 4 }}>{plant ? (mature ? 'Your beautiful tree is fully grown' : 'Your beautiful tree is growing') : 'Your little focus garden'}</Text>
 <Text style={{ fontSize: 9, color: palette.muted, marginTop: 4, textAlign: 'center' }}>{sessionOnly ? `This session · ${['Seed', 'Sprout', 'Young tree', 'Growing', 'Mature'][stage]}` : plant ? (mature ? `${plantName(plant)} · View garden ↗` : `${plantName(plant)} · ${['Seed', 'Sprout', 'Young plant', 'Growing', 'Mature'][stage]} · View ↗`) : 'A little focus, a little growth.'}</Text>
 {scenic && <View style={{ width: '72%', maxWidth: 340, marginTop: 9 }}><Progress value={plant ? visualMinutes / plant.required_minutes : 0} label={sessionOnly && plant ? `${Math.floor(visualMinutes)}/${plant.required_minutes} focus minutes · Growing for your garden` : plant ? `${Math.floor(visualMinutes)}/${plant.required_minutes} focus minutes${pending ? ' · Live growth preview' : ' saved'}` : 'Focus time helps your garden grow'}/></View>}
 {batch.ready > 0 && <Text style={{ fontSize: 11, color: palette.ink, fontWeight: '700', marginTop: 6 }}>{batch.ready} {batch.ready === 1 ? 'plant' : 'plants'} ready · Saved when this session finishes</Text>}
 {pending && <Text style={{ fontSize: 10, color: palette.ink, marginTop: 5 }}>{sessionOnly ? 'Finish this session to plant it in your garden.' : 'Finish this session to save this growth.'}</Text>}
 {gain > 0 && <View accessibilityLiveRegion="polite" style={{ position: 'absolute', top: -10, left: -12, right: -12, alignItems: 'center' }}><Text style={{ fontSize: 10, fontWeight: '700', backgroundColor: '#e5efdb', color: '#527344', padding: 6, borderRadius: 9 }}>+{gain} min growth</Text></View>}
 </Pressable>;
}
