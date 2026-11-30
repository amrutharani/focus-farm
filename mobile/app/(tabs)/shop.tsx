import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useFarm } from '../../src/state/useFarm';
import { AREA_ITEMS, CATALOG, plantGroup, type PlantGroup, type Category } from '../../src/domain/catalog';
import { hasCottage } from '../../src/domain/ambience';
import { newId } from '../../src/domain/rules';
import { PlantArt, ItemArt, KittenArt } from '../../src/components/Art';
import { Button, Card, Icon, Label, Screen, common, palette } from '../../src/components/ui';
function ShopScreen() {
    const data = useFarm(s => s.snapshot)!, act = useFarm(s => s.act), busy = useFarm(s => s.busy);
    const params = useLocalSearchParams<{
        category?: string;
        area?: string;
    }>();
    const [category, setCategory] = useState<Category>(params.category === 'Pet Essentials' ? 'Pet Essentials' : params.category === 'Decorations' ? 'Decorations' : 'Plants');
    const [group, setGroup] = useState<PlantGroup>('All');
    const [areaId, setAreaId] = useState(Number(params.area ?? data.settings.garden_area ?? 0));
    if (data.session?.status === 'running')
        return <Screen title="The shop can wait" subtitle="Finish or pause your focus before shopping."><Button title="Back to focus" onPress={() => router.replace('/')}/></Screen>;
    return <Screen title="The little shop" subtitle="Earned through focus. No real-money purchases.">
 <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><View style={common.row}><Icon name="coin" color={palette.gold}/><Text style={common.label}>{data.balance} Farm Coins</Text></View><Text style={{ fontSize: 11, color: palette.muted }}>XP can’t be bought.</Text></Card>
 <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>{(['Plants', 'Pet Essentials', 'Decorations', 'Premium'] as Category[]).map(c => <Pressable accessibilityRole="button" accessibilityState={{ selected: category === c }} key={c} onPress={() => setCategory(c)} style={{ paddingHorizontal: 13, paddingVertical: 11, borderRadius: 11, backgroundColor: category === c ? '#e8c9be' : '#efe9dd' }}><Text style={{ fontSize: 11, fontWeight: '600', color: palette.ink }}>{c}</Text></Pressable>)}</View>
 {(category === 'Decorations' || category === 'Pet Essentials') && <Card><Label>Choose the land for a house</Label><View style={[common.row, { flexWrap: 'wrap' }]}>{data.areas.map(a => <Button key={a.id} title={a.name} secondary={areaId !== a.id} onPress={() => setAreaId(a.id)}/>)}</View><Label muted>Houses belong to the selected land. Food and small accessories are shared across lands. The first cottage is included.</Label></Card>}
 {category === 'Plants' && <><Card><Label>Land goal: 10 varieties + 5 favorites</Label><Label muted>Plant one of every variety in the shop, then fill the other five plots with any repeats. All 15 must be fully grown. The 15 active days and 1,000 XP milestones also apply.</Label></Card><Label muted>Unlock a variety once, then grow it again for free. Every plant takes 25 completed focus minutes.</Label><View style={[common.row, { flexWrap: 'wrap' }]}>{(['All', 'Fruit trees', 'Vegetables', 'Flowers'] as PlantGroup[]).map(g => <Pressable key={g} accessibilityRole="button" accessibilityState={{ selected: group === g }} onPress={() => setGroup(g)} style={{ padding: 10, borderRadius: 12, backgroundColor: group === g ? '#e8c9be' : '#efe9dd' }}><Text style={common.label}>{g}</Text></Pressable>)}</View></>}
 {CATALOG.filter(i => i.category === category && (category !== 'Plants' || group === 'All' || plantGroup(i.id) === group)).map(item => {
            const unlocked = data.unlocks.includes(item.id);
            const owned = AREA_ITEMS.includes(item.id) ? (item.id === 'cottage' ? hasCottage(areaId, data.areaDecorations) : data.areaDecorations.some(d => d.area_id === areaId && d.item_id === item.id)) : item.kind === 'plant' ? [...data.plants, ...data.forest].some(p => p.catalog_id === item.id) : ['accessory', 'decoration'].includes(item.kind) && data.ownedItems.includes(item.id);
            const preview = item.kind === 'preview';
            return <Card key={item.id}><View style={common.row}><View style={{ width: 94, height: 100, borderRadius: 14, backgroundColor: '#f3efe2', alignItems: 'center', justifyContent: 'center' }}>{item.plant ? <PlantArt kind={item.plant} size={91}/> : item.id === 'kitten-two' ? <KittenArt size={91} color="#acb4bb"/> : <ItemArt id={item.id} size={88}/>}</View><View style={{ flex: 1, gap: 5 }}><Text style={{ fontSize: 16, fontWeight: '800', color: palette.ink }}>{item.name}</Text><Text style={{ fontSize: 11, lineHeight: 17, color: palette.muted }}>{item.description}</Text>{item.kind === 'food' && <Label muted>In stock: {item.id === 'dog-food' ? data.pantry.dog : data.pantry.cat} servings</Label>}<Text style={{ fontSize: 12, fontWeight: '700', color: palette.ink }}>{owned && item.plant ? 'Variety owned · Regrow free' : item.price ? `${item.price} Farm Coins` : preview ? 'Preview' : 'Free'}</Text><Text style={{ fontSize: 11, fontWeight: '600', color: palette.rose }}>{item.minutes ? `${item.minutes} total focus min` : item.days ? `${item.days} active days` : 'Available from the start'}</Text></View></View>
 {!unlocked && <View style={common.row}><Icon name="lock" size={15} color={palette.muted}/><Label muted>{item.days ? `${data.activeDays.length}/${item.days} active days` : `${Math.min(data.stats.total_minutes, item.minutes)}/${item.minutes} focus minutes`}</Label></View>}
 <Button title={preview ? 'Preview only' : owned ? (AREA_ITEMS.includes(item.id) ? 'Owned on this land' : 'Owned') : !unlocked ? 'Keep focusing' : `Buy · ${item.price} coins`} secondary={preview || owned} disabled={busy || !unlocked || owned || preview} onPress={() => { const requestId = newId(); Alert.alert(`Buy ${item.name}?`, `Spend ${item.price} Farm Coins?${AREA_ITEMS.includes(item.id) ? ` For ${data.areas.find(a => a.id === areaId)?.name}.` : ''}${item.kind === 'plant' ? ' Your plant grows on Home and joins a garden plot when fully grown.' : ''}`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Buy', onPress: () => void act(repo => repo.purchase(item.id, requestId, undefined, AREA_ITEMS.includes(item.id) ? areaId : undefined), `${item.name} is yours.`) }]); }}/>
 {owned && item.plant && <Button title="Grow again · Free" secondary disabled={busy || !!data.session} onPress={() => void act(repo => repo.growAgain(item.id), `${item.name} selected. Start focus to grow it.`)}/>}
 </Card>;
        })}
 {category === 'Premium' && <Label muted>Future paid items will be cosmetic only. Essential care, XP, and focus milestones will never require real money.</Label>}
 </Screen>;
}
export default function Shop() {
    const params = useLocalSearchParams<{
        category?: string;
        area?: string;
    }>();
    return <ShopScreen key={`${params.category ?? 'Plants'}:${params.area ?? ''}`}/>;
}
