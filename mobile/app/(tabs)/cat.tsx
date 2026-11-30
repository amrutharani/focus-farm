import React, { useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { useFarm } from '../../src/state/useFarm';
import { Button, Card, Label, Progress, Screen, common, palette } from '../../src/components/ui';
import { KittenArt, ItemArt } from '../../src/components/Art';
import { feedingPose, mealSurface } from '../../src/domain/ambience';
import { DogDrawing, FarmAnimal } from '../../src/components/FarmAnimals';
import { PetReaction, usePetting } from '../../src/components/PetReaction';
import { localDay, newId, petCare, type FarmPet } from '../../src/domain/rules';
import { CARE, PETS, itemById } from '../../src/domain/catalog';
function PetCareCard({ pet }: {
    pet: FarmPet;
}) {
    const data = useFarm(s => s.snapshot)!, now = useFarm(s => s.now), busy = useFarm(s => s.busy), act = useFarm(s => s.act);
    const { petted, pet: petting } = usePetting();
    const fedAt = useFarm(s => s.feedingEvents[pet.id]);
    const eating = feedingPose(fedAt, now), bowl = mealSurface(data.ownedItems) === 'bowl';
    const reduced = useReducedMotion();
    const [name, setName] = useState(pet.name);
    const vacation = data.settings.vacation === 'true', status = petCare(pet, localDay(now), vacation ? data.settings.vacation_started : null);
    const houseId = pet.species === 'cat' ? 'luxury-house' : 'dog-house';
    const ownsHouse = data.areaDecorations.some(d => d.area_id === pet.area_id && d.item_id === houseId);
    const fed = pet.last_fed_day === localDay(now);
    return <>
        <View style={{ height: 230, borderRadius: 24, backgroundColor: pet.species === 'dog' ? '#f8e5bf' : '#f3e2d4', alignItems: 'center', justifyContent: 'center' }}><View>{petted && <PetReaction dog={pet.species === 'dog'} still={data.settings.motion === 'off'}/>}{eating ? <FarmAnimal kind={pet.appearance} displayName={pet.name} size={220} pose={eating} moving={!reduced && data.settings.motion !== 'off'} bowl={bowl} onPress={() => petting(pet.id, pet.species)}/> : pet.species === 'dog' ? <DogDrawing size={220} happy={!!petted} still={!!reduced || data.settings.motion === 'off'}/> : <KittenArt size={220} happy={!!petted} color={pet.appearance === 'olive' ? '#b7c4d4' : '#fffdf6'}/>}</View></View>
        {eating && <Label>{eating === 'wake' ? `${pet.name} is waking up…` : `${pet.name} is enjoying ${bowl ? 'a meal in the bowl' : 'food on the ground'}.`}</Label>}
        <Button title={`Pet ${pet.name}`} secondary onPress={() => petting(pet.id, pet.species)}/>
        {petted && <Label>{pet.species === 'dog' ? 'Happy woof! A wag just for you.' : 'Prrrrr… That feels lovely.'}</Label>}
        <Card><Text style={common.label}>{vacation ? 'Vacation · Care paused' : status.sick ? 'Ready for gentle care' : fed ? 'Fed and comfortable' : 'Ready for a meal'}</Text><Label muted>{pet.food_stock} {pet.species}-food servings in your shared pantry</Label><Label muted>{bowl ? 'Meals served in your ceramic bowl.' : 'Meals served on the ground until you buy a bowl.'}</Label><Progress value={(100 - status.hunger) / 100} label={`Fullness · ${100 - status.hunger}/100`}/><Progress value={status.health / 100} label={`Health · ${status.health}/100`}/><Progress value={status.happiness / 100} label={`Happiness · ${status.happiness}/100`}/>
        {status.sick ? <Button disabled={busy || vacation} title={data.balance >= CARE.vetCost ? 'Veterinary treatment · 100 coins' : 'Basic recovery · Free'} onPress={() => Alert.alert(`Help ${pet.name} recover?`, data.balance >= CARE.vetCost ? 'Treatment costs 100 Farm Coins and includes a meal.' : 'Basic recovery is free because coins are low.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Recover', onPress: () => void act(repo => repo.treatPet(pet.id), 'Your pet is healthy again.') }])}/> : <Button disabled={busy || vacation || fed} title={fed ? 'Already fed today' : pet.food_stock ? `Feed ${pet.name} · Use food` : 'Feed · 20 coins'} onPress={() => Alert.alert(`Feed ${pet.name}?`, `${pet.food_stock ? 'Use one saved serving?' : 'One serving costs 20 Farm Coins.'} ${bowl ? 'Served in your ceramic bowl.' : 'Served on the ground.'}`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Feed', onPress: () => void act(repo => repo.feedPet(pet.id), `${pet.name}: Thanks a lot!`) }])}/>}
        <Label muted>Each pet eats once per calendar day. Food is shared across lands by animal type. Pets never die or disappear.</Label></Card>
        <Card><Text style={common.label}>Their little corner</Text><View style={common.row}>{['bowl', 'toy', 'bed'].map(id => <View key={id} style={{ flex: 1, alignItems: 'center', opacity: data.ownedItems.includes(id) ? 1 : .4 }}><ItemArt id={id} size={68}/><Label muted>{data.ownedItems.includes(id) ? 'Owned' : 'In shop'}</Label></View>)}</View><Button title="Buy pet food & accessories" secondary onPress={() => router.push({ pathname: '/shop', params: { category: 'Pet Essentials' } })}/></Card>
        <Card><View style={common.row}><ItemArt id={houseId} size={85}/><View style={{ flex: 1, gap: 5 }}><Label>{itemById(houseId)?.name}</Label><Label muted>{ownsHouse ? 'Owned on this land · A cozy place to rest.' : 'An optional home for this land. Your pets are safe without it.'}</Label></View></View><Button title={ownsHouse ? 'House owned' : 'See pet houses'} secondary disabled={ownsHouse} onPress={() => router.push({ pathname: '/shop', params: { category: 'Pet Essentials', area: String(pet.area_id) } })}/></Card>
        <Card><Label muted>Rename {pet.name}</Label><TextInput accessibilityLabel="Pet name" value={name} onChangeText={setName} maxLength={24} style={common.input}/><Button title="Save name" disabled={busy} secondary onPress={() => void act(repo => repo.renamePet(pet.id, name), 'Name saved.')}/></Card>
    </>;
}
function PetsScreen() {
    const data = useFarm(s => s.snapshot)!, act = useFarm(s => s.act), busy = useFarm(s => s.busy);
    const params = useLocalSearchParams<{
        petId?: string;
        area?: string;
    }>();
    const [areaId, setAreaId] = useState(Number(params.area ?? data.settings.garden_area ?? 0));
    const [selectedId, setSelectedId] = useState<string | null>(params.petId ?? null), [adding, setAdding] = useState(false), [name, setName] = useState('');
    const pets = data.pets.filter(p => p.area_id === areaId), selected = pets.find(p => p.id === selectedId) ?? pets[0];
    if (data.session?.status === 'running')
        return <Screen title="Your pets are safe" subtitle="Finish or pause focus before pet care."><Button title="Back to focus" onPress={() => router.replace('/')}/></Screen>;
    const cats = pets.filter(p => p.species === 'cat').length, dogs = pets.filter(p => p.species === 'dog').length;
    const buy = (species: 'cat' | 'dog') => {
        const request = newId(), price = species === 'cat' ? PETS.catPrice : PETS.dogPrice;
        Alert.alert(`Buy a ${species} for this land?`, `${price} Farm Coins. Food comes from your shared pantry.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Buy', onPress: () => void act(repo => repo.buyPet(species, areaId, name, request), 'Your new friend is home.').then(() => {
                    if (useFarm.getState().snapshot?.pets.some(p => p.id === `pet:${request}`)) {
                        setSelectedId(`pet:${request}`);
                        setAdding(false);
                        setName('');
                    }
                }) }]);
    };
    return <Screen title="My Pets" subtitle="Two cats and Pip start in the Cottage garden. New lands begin empty.">
        <View style={[common.row, { flexWrap: 'wrap' }]}>{data.areas.map(area => <Pressable key={area.id} accessibilityRole="button" accessibilityState={{ selected: area.id === areaId }} onPress={() => { setAreaId(area.id); setSelectedId(null); setAdding(false); }} style={{ padding: 10, borderRadius: 10, backgroundColor: areaId === area.id ? '#e8c9be' : '#efe9dd' }}><Text style={common.label}>{area.name}</Text></Pressable>)}</View>
        <View style={[common.row, { justifyContent: 'space-between' }]}><Label>{cats}/{PETS.maxCats} cats · {dogs}/{PETS.maxDogs} dogs</Label><Button title={adding ? 'Close' : '+ New pet'} secondary onPress={() => setAdding(!adding)}/></View>
        {adding && <Card><Label>Choose a friend for {data.areas.find(a => a.id === areaId)?.name}.</Label><TextInput accessibilityLabel="New pet name" placeholder="Name (optional)" value={name} onChangeText={setName} maxLength={24} style={common.input}/><Button title={cats >= PETS.maxCats ? 'Cat limit reached' : `Buy cat · ${PETS.catPrice} coins`} disabled={busy || cats >= PETS.maxCats} onPress={() => buy('cat')}/><Button title={dogs >= PETS.maxDogs ? 'Dog limit reached' : `Buy dog · ${PETS.dogPrice} coins`} disabled={busy || dogs >= PETS.maxDogs} onPress={() => buy('dog')}/><Label muted>Up to {PETS.maxCats} cats and {PETS.maxDogs} dogs per land. Purchases use earned Farm Coins.</Label></Card>}
        <View style={[common.row, { flexWrap: 'wrap' }]}>{pets.map(p => <Button key={p.id} title={p.name} secondary={selected?.id !== p.id} onPress={() => setSelectedId(p.id)}/>)}</View>
        <View style={common.row}><Text style={[common.sub, { flex: 1 }]}>Cat food: {data.pantry.cat} · Dog food: {data.pantry.dog}</Text><Switch accessibilityLabel="Pet sounds" value={data.settings.pet_sounds !== 'off'} disabled={busy} onValueChange={v => void act(repo => repo.setSetting('pet_sounds', v ? 'on' : 'off'))} trackColor={{ true: palette.rose, false: palette.line }}/></View>
        {selected ? <PetCareCard key={selected.id} pet={selected}/> : <Card><Label>This land is waiting for its first animal.</Label><Button title="Choose a pet" onPress={() => setAdding(true)}/></Card>}
    </Screen>;
}
export default function MyPets() {
    const params = useLocalSearchParams<{
        petId?: string;
        area?: string;
    }>();
    return <PetsScreen key={`${params.area ?? ''}:${params.petId ?? ''}`}/>;
}
