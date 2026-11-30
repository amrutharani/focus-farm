import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { GardenArea, OwnedPlant } from '../domain/rules';
import { areaName } from '../domain/rules';
import { FarmScene } from './FarmScene';
import { LAND_PLANT_TYPES, LAND_UNLOCK, landProgress } from '../domain/land';
import { CARE, itemById } from '../domain/catalog';
import { useFarm } from '../state/useFarm';
import { Icon, Label, Progress, common, palette } from './ui';
export function GardenPager({ areas, plants, initialAreaId = 0, onAreaChange, still, decorations, highlightedPlantId, fullScreen = false }: {
    areas: GardenArea[];
    plants: OwnedPlant[];
    initialAreaId?: number;
    onAreaChange?: (id: number | null) => void;
    still?: boolean;
    decorations?: string[];
    highlightedPlantId?: string;
    fullScreen?: boolean;
}) {
    const xp = useFarm(s => s.snapshot!.stats.xp), days = useFarm(s => s.snapshot!.activeDays.length);
    const next = landProgress(areas[areas.length - 1], plants, xp, days);
    const [width, setWidth] = useState(0);
    const initialIndex = Math.max(0, areas.findIndex(a => a.id === initialAreaId));
    const [page, setPage] = useState(initialIndex);
    const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
    const change = useRef(onAreaChange);
    useEffect(() => { change.current = onAreaChange; }, [onAreaChange]);
    const position = useRef(initialIndex);
    useEffect(() => { position.current = page; }, [page]);
    // Only an external destination change should reset the user's swipe position.
    useEffect(() => { scroll.current?.scrollTo({ x: position.current * width, animated: false }); }, [width]);
    const areaId = areas[page]?.id ?? null;
    useEffect(() => { change.current?.(areaId); }, [areaId]);
    const go = (index: number) => { const next = Math.max(0, Math.min(areas.length, index)); setPage(next); scroll.current?.scrollTo({ x: next * width, animated: true }); };
    const area = areas[page];
    const localPlants = plants.filter(p => p.area_id === (area?.id ?? areas[areas.length - 1].id));
    const grown = localPlants.filter(p => p.slot !== null && p.growth_minutes >= p.required_minutes).length;
    return <View style={{ flex: 1, backgroundColor: palette.sky }} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        <View style={{ paddingTop: fullScreen ? 75 : 12, paddingHorizontal: 10, paddingBottom: 10, gap: 6, backgroundColor: '#fffaf0ed' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Pressable accessibilityRole="button" accessibilityLabel="Previous garden area" disabled={page === 0} onPress={() => go(page - 1)} style={{ padding: 10, opacity: page === 0 ? .25 : 1 }}><Icon name="back" size={18}/></Pressable>
                <View style={{ flex: 1, alignItems: 'center', gap: 3 }}><Text style={common.label}>{area?.name ?? areaName(areas[areas.length - 1].id + 1)}</Text><Text style={{ fontSize: 11, color: palette.muted }}>{area ? `${grown}/${LAND_UNLOCK.plots} fully grown · Area ${page + 1}` : 'Next area · Locked'}</Text></View>
                <Pressable accessibilityRole="button" accessibilityLabel="Next garden area" disabled={page === areas.length} onPress={() => go(page + 1)} style={{ padding: 10, opacity: page === areas.length ? .25 : 1, transform: [{ rotate: '180deg' }] }}><Icon name="back" size={18}/></Pressable>
            </View><Text style={{ textAlign: 'center', fontSize: 10, color: palette.muted }}>Swipe to explore · 15 grown plots · All 10 varieties · XP & active days</Text>
        </View>
        {width > 0 && <ScrollView ref={scroll} horizontal pagingEnabled nestedScrollEnabled showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ height: '100%' }} onMomentumScrollEnd={e => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
            {areas.map(a => <View key={a.id} style={{ width, height: '100%' }}><FarmScene plants={plants.filter(p => p.area_id === a.id)} still={still || page !== areas.findIndex(v => v.id === a.id)} decorations={decorations} areaId={a.id} highlightedPlantId={highlightedPlantId}/></View>)}
            <View style={{ width, height: '100%', backgroundColor: '#f5ebd8' }}><ScrollView nestedScrollEnabled contentContainerStyle={{ padding: 22, gap: 13, alignItems: 'center' }}>
                <Icon name="lock" size={28} color={palette.rose}/><Text style={common.label}>Your next land awaits</Text><Label muted>Complete every milestone in {areas[areas.length - 1].name}.</Label>
                <View style={{ width: '100%', gap: 13, maxWidth: 360 }}><Progress value={next.grown / LAND_UNLOCK.plots} label={`${Math.min(LAND_UNLOCK.plots, next.grown)}/${LAND_UNLOCK.plots} fully grown planted plots`}/><Progress value={next.xpProgress / LAND_UNLOCK.focusXp} label={`${Math.min(next.xpProgress, LAND_UNLOCK.focusXp)}/${LAND_UNLOCK.focusXp} new Focus XP`}/><Progress value={next.daysProgress / LAND_UNLOCK.activeDays} label={`${Math.min(next.daysProgress, LAND_UNLOCK.activeDays)}/${LAND_UNLOCK.activeDays} new active focus days`}/></View>
                <Label muted>Fill all 15 plots: one of each variety below, plus five of your favorites. Repeats count toward the five extra plots.</Label><Text style={common.label}>Plant one of each of these 10 varieties</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 7 }}>{LAND_PLANT_TYPES.map(id => <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, padding: 8, borderRadius: 9, backgroundColor: next.present.includes(id) ? '#e2ebd4' : '#fff7e8' }}><Icon name={next.present.includes(id) ? 'check' : 'garden'} size={13}/><Text style={{ fontSize: 11, color: palette.ink }}>{itemById(id)?.name} · {next.present.includes(id) ? 'Planted' : 'Needed'}</Text></View>)}</View>
                <Label muted>An active day means at least {CARE.activeMinutes} completed focus minutes. Every land needs 15 additional active days and 1,000 additional XP after the previous unlock. XP is kept, not spent.</Label><Label muted>Swap fully grown collection plants into your plots to complete the set. Extra plants and all growth stay saved.</Label>
            </ScrollView></View>
        </ScrollView>}
    </View>;
}
