import React, { useMemo, useState } from 'react';
import { PanResponder, Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useFarm } from '../src/state/useFarm';
import { GardenPager } from '../src/components/GardenPager';
import { Button, Label, Progress, common, palette } from '../src/components/ui';
import { itemById } from '../src/domain/catalog';
import { SafeAreaView } from 'react-native-safe-area-context';
export default function Farm() {
    const data = useFarm(s => s.snapshot)!, busy = useFarm(s => s.busy), act = useFarm(s => s.act);
    const { area } = useLocalSearchParams<{
        area?: string;
    }>();
    const [initialArea] = useState(Number(area ?? data.settings.garden_area ?? 0));
    const [areaId, setAreaId] = useState<number | null>(initialArea);
    const collapsed = data.settings.farmDockCollapsed === 'true';
    const drag = useMemo(() => PanResponder.create({ onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 16 && Math.abs(gesture.dy) > Math.abs(gesture.dx), onPanResponderRelease: (_, gesture) => {
            if (Math.abs(gesture.dy) > 25)
                void act(repo => repo.setSetting('farmDockCollapsed', String(gesture.dy > 0)));
        } }), [act]);
    const selected = data.plants.find(p => p.id === data.stats.selected_plant_id && p.area_id === areaId);
    return <SafeAreaView style={{ flex: 1, backgroundColor: '#e4f0e1' }} edges={['bottom']}><GardenPager fullScreen areas={data.areas} plants={data.plants} initialAreaId={initialArea} onAreaChange={id => { setAreaId(id); if (id !== null && data.session?.status !== 'running' && String(id) !== data.settings.garden_area)
        void act(repo => repo.setSetting('garden_area', String(id))); }} still={data.settings.motion === 'off'} decorations={data.ownedItems}/><View style={{ position: 'absolute', top: 16, left: 17 }}><Button secondary title="← Back to timer" onPress={() => router.back()}/></View><View style={{ position: 'absolute', bottom: 18, left: 17, right: 17, alignItems: collapsed ? 'flex-end' : 'stretch', gap: 6 }}><View {...drag.panHandlers}><Pressable accessibilityRole="button" accessibilityState={{ expanded: !collapsed }} disabled={busy} onPress={() => void act(repo => repo.setSetting('farmDockCollapsed', String(!collapsed)))} style={{ alignSelf: collapsed ? 'flex-end' : 'center', padding: 12, borderRadius: 12, backgroundColor: '#fffaf0ee' }}><Text style={common.label}>{collapsed ? 'Plants ↑' : 'Hide plant panel ↓'}</Text></Pressable></View>{!collapsed && <View style={{ padding: 16, borderRadius: 15, borderWidth: 1, borderColor: palette.line, backgroundColor: '#fffaf0ef', gap: 9 }}><Text style={common.label}>{selected ? itemById(selected.catalog_id)?.name : 'No plant selected in this area'}</Text>{selected ? <Progress value={selected.growth_minutes / selected.required_minutes} label={`${selected.growth_minutes}/${selected.required_minutes} completed focus minutes`}/> : <Label muted>Choose a plant for growth from this area in Garden.</Label>}</View>}</View></SafeAreaView>;
}
