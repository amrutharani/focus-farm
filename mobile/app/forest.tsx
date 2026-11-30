import React from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { G, Path, Ellipse, Circle } from 'react-native-svg';
import { useFarm } from '../src/state/useFarm';
import { Button, Card, Label, Screen, common } from '../src/components/ui';
import { PlantArt, PlantDrawing } from '../src/components/Art';
import { itemById, type PlantKind } from '../src/domain/catalog';
export default function GreatForest() {
    const data = useFarm(s => s.snapshot)!;
    const groups = [...new Set(data.forest.map(p => p.catalog_id))].map(id => ({ id, count: data.forest.filter(p => p.catalog_id === id).length }));
    // A bounded grove keeps the screen responsive even after years of sessions.
    const grove = data.forest.slice(0, 40);
    return <Screen title="Great Forest" subtitle="A permanent home for the plants your focus has grown.">
 <Button title="Back to garden" secondary onPress={() => router.replace('/garden')}/>
 <Card><Text style={common.label}>{data.forest.length} plants · {groups.length} varieties</Text><Label muted>These plants stay here forever. They cannot be moved back, sold, or used to fill another land. Your earned coins and XP stay with you.</Label></Card>
 <View accessibilityLabel={`${data.forest.length} plants preserved in your Great Forest`} style={{ height: 340, borderRadius: 24, overflow: 'hidden', backgroundColor: '#e8f2e2' }}><Svg width="100%" height="100%" viewBox="0 0 400 340"><Circle cx={335} cy={52} r={25} fill="#ffda6c"/><Path d="M0 144Q100 93 210 149Q330 101 400 151V340H0Z" fill="#c3dfa0"/><Path d="M0 206Q139 149 264 215Q340 175 400 200V340H0Z" fill="#8fbe68"/><Path d="M0 283Q186 211 400 279V340H0Z" fill="#72a957"/>{[...grove].reverse().map((plant, i) => { const row = Math.floor(i / 8), col = i % 8; return <G key={plant.id} transform={`translate(${26 + col * 49 + (row % 2) * 9} ${170 + row * 36}) scale(.42)`}><Ellipse rx={32} ry={8} fill="#527f39" opacity={.3}/><PlantDrawing kind={plant.catalog_id as PlantKind} stage={4}/></G>; })}</Svg></View>
 {!groups.length ? <Card><Label>Your forest starts with its first plant.</Label><Label muted>In Garden, choose a fully grown plant and tap Move to Great Forest to make room for a new variety.</Label></Card> : <><Label muted>{data.forest.length > 40 ? 'The grove shows your 40 most recently moved plants. Every plant is included in the totals below.' : 'Every plant here grew through completed focus.'}</Label>{groups.map(group => <Card key={group.id}><View style={common.row}><PlantArt kind={group.id as PlantKind} size={76}/><View style={{ flex: 1, gap: 6 }}><Text style={common.label}>{itemById(group.id)?.name ?? 'Saved plant'}</Text><Label muted>{group.count} permanently planted</Label></View></View></Card>)}</>}
 </Screen>;
}
