import { PetHome } from './PetHomes';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useReducedMotion } from 'react-native-reanimated';
import { router } from 'expo-router';
import { CARE, type PlantKind } from '../domain/catalog';
import type { OwnedPlant, FarmPet } from '../domain/rules';
import { growthStage, localDay, petCare } from '../domain/rules';
import { PlantDrawing } from './Plants';
import { usePetting } from './PetReaction';
import { useFarm } from '../state/useFarm';
import { Button } from './ui';
import { FriendSpeech } from './FarmAnimals';
import { FarmResident } from './FarmResident';
import { FarmAtmosphere } from './FarmAtmosphere';
import { Butterfly } from './PlantLife';
import { farmLight, feedingPose, friendship, hasCottage, mealSurface } from '../domain/ambience';
const spots = Array.from({ length: 15 }, (_, i) => ({ x: 245 + (i % 5 - Math.floor(i / 5)) * 50, y: 385 + (i % 5 + Math.floor(i / 5)) * 25 }));
function Cottage({ night }: {
    night: boolean;
}) {
    return <G stroke="#865535" strokeWidth={2.8} strokeLinejoin="round" strokeLinecap="round">
 {/* Two warm walls and a pitched roof, drawn on the garden's isometric grid. */}
 <Path d="M179 245L287 300L287 367L179 312Z" fill="#ffedc0"/>
 <Path d="M287 300L405 241L405 309L287 367Z" fill="#edc478"/>
 <Path d="M167 246L226 147L303 314Z" fill="#fff2ca"/>
 <Path d="M226 147L340 90L419 249L303 314Z" fill="#ef865a"/>
 <Path d="M226 147L340 90L419 249L303 314Z" fill="none" stroke="#a35036" strokeWidth={4}/>
 <Path d="M177 246L226 163L294 306" fill="none" stroke="#d27345" strokeWidth={7}/>
 <Path d="M303 314L419 249L418 261L305 326Z" fill="#c86a41"/>
 <Path d="M238 171L350 116M251 198L363 144M265 226L378 172M278 254L391 199M290 282L405 227" stroke="#ffba7b" strokeWidth={2} fill="none"/>
 <Path d="M341 125V79L363 68L379 76V132L363 141Z" fill="#e6aa68"/>
 <Path d="M336 80L360 67L382 77L359 90Z" fill="#fff1c8"/>
 <Path d="M359 90V140L379 132V77Z" fill="#c8884f"/>
 <Path d="M216 285Q217 273 230 282L249 291V347L216 329Z" fill="#b87745"/>
 <Path d="M221 289L244 301M221 309L244 321" stroke="#dca46d" strokeWidth={2}/>
 <Circle cx={240} cy={317} r={2.4} fill="#ffe078" stroke="none"/>
 <Path d="M321 280L362 259V294L321 315Z" fill={night ? '#ffda80' : '#91d3de'} stroke="#a16d3b" strokeWidth={3.5}/>
 <Path d="M342 270V304M322 298L362 277" stroke="#fff5d5" strokeWidth={3}/>
 <Path d="M318 315L365 292V302L319 326Z" fill="#b77b47"/>
 <G stroke="#4e8537" strokeWidth={2}><Path d="M329 312V303M344 305V295M357 298V290"/></G>
 <G stroke="none"><Circle cx={329} cy={300} r={5} fill="#f57893"/><Circle cx={344} cy={292} r={5} fill="#ffd14c"/><Circle cx={357} cy={287} r={5} fill="#f57893"/></G>
 <Ellipse cx={230} cy={237} rx={15} ry={19} fill={night ? '#ffdf8d' : '#95d6e0'} stroke="#b47d48" strokeWidth={3}/>
 <Path d="M230 219V255M216 233L244 241" stroke="#fff3cc" strokeWidth={2.5}/>
 <Path d="M210 331L250 351L262 345L222 324Z" fill="#c9ae7f" strokeWidth={2}/>
 </G>;
}
export function FarmScene({ plants, still = false, decorations = [], areaId = 0, highlightedPlantId }: {
    plants: OwnedPlant[];
    still?: boolean;
    decorations?: string[];
    areaId?: number;
    highlightedPlantId?: string;
}) {
    const { petted, pet } = usePetting();
    const now = useFarm(s => s.now), feedingEvents = useFarm(s => s.feedingEvents), areaDecorations = useFarm(s => s.snapshot!.areaDecorations);
    const light = farmLight(now), cottage = hasCottage(areaId, areaDecorations), bowl = mealSurface(decorations) === 'bowl';
    const allPets = useFarm(s => s.snapshot!.pets);
    const pets = allPets.filter(p => p.area_id === areaId);
    const vacation = useFarm(s => s.snapshot?.settings.vacation === 'true');
    const busy = useFarm(s => s.busy), act = useFarm(s => s.act);
    const focusing = useFarm(s => s.snapshot?.session?.status === 'running');
    const reduce = useReducedMotion();
    const moving = !still && !reduce;
    const [frame, setFrame] = useState({ width: 360, height: 600 });
    const [speech, setSpeech] = useState<{
        id: string;
        name: string;
        action: string;
    } | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(() => () => {
        if (timer.current)
            clearTimeout(timer.current);
    }, []);
    const size = frame.height < 400 ? 78 : Math.min(116, frame.width * .29);
    const sayHello = (pet: FarmPet) => {
        setSpeech({ id: pet.id, name: pet.name, action: friendship(pet, pets, now).action });
        if (timer.current)
            clearTimeout(timer.current);
        timer.current = setTimeout(() => setSpeech(null), 12000);
    };
    const socialPlay = pets.some(p => friendship(p, pets, now).pose === 'play');
    const ownedPet = pets.find(p => p.id === speech?.id);
    const eatingPhase = ownedPet ? feedingPose(feedingEvents[ownedPet.id], now) : null;
    const fedToday = ownedPet?.last_fed_day === localDay();
    const foodStock = ownedPet?.food_stock ?? 0;
    const sick = ownedPet ? petCare(ownedPet, localDay()).sick : false;
    const feed = () => {
        if (!ownedPet)
            return;
        Alert.alert(`Feed ${ownedPet.name}?`, `${foodStock ? `Use one saved serving? ${foodStock} in stock.` : `A serving costs ${CARE.dailyFoodCost} Farm Coins.`} ${bowl ? 'Food will go in your ceramic bowl.' : 'Food will be placed on the ground.'}`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Feed', onPress: () => void act(repo => repo.feedPet(ownedPet.id), `${ownedPet.name}: Thanks for dinner!`) }]);
    };
    return <View onLayout={event => { const { width, height } = event.nativeEvent.layout; setFrame(old => old.width === width && old.height === height ? old : { width, height }); }} style={{ flex: 1, backgroundColor: light.hillFront, overflow: 'hidden' }}>
 <Svg width="100%" height="100%" viewBox="0 0 600 700" preserveAspectRatio={frame.height > frame.width ? 'xMidYMid slice' : 'xMidYMid meet'}><Defs><LinearGradient id="farmSky" x2="0" y2="1"><Stop stopColor={light.skyTop}/><Stop offset="1" stopColor={light.skyBottom}/></LinearGradient></Defs><Rect width={600} height={700} fill="url(#farmSky)"/>
 <G fill="#fffdf5" opacity={light.night ? .12 : 1}><Path d="M79 135Q66 116 88 107Q103 81 124 104Q152 94 159 119Q182 131 163 139Z"/><Path d="M414 227Q401 209 421 201Q433 179 451 201Q476 190 483 213Q503 224 486 231Z"/></G>
 <Path d="M0 287Q130 194 294 268Q463 191 600 254V700H0Z" fill={light.hillBack}/><Path d="M0 355Q159 260 320 335Q460 277 600 342V700H0Z" fill={light.hillFront}/>
 <Path d="M300 283L574 420L301 566L27 425Z" fill={light.grass} stroke="#688e46" strokeWidth={3}/><Path d="M27 425L301 566L574 420V444L301 591L27 448Z" fill={light.edge} stroke="#628b40" strokeWidth={2}/>
 <Path d="M298 287V563M79 398L352 541M133 370L405 511M188 342L461 481M243 314L515 451" stroke="#b2d98a" strokeWidth={2}/>
 <Path d="M147 368Q180 317 242 313L277 329Q203 350 207 394Z" fill="#edcf92" stroke="#cfac6e" strokeWidth={1.5}/>
 {cottage ? <Cottage night={light.night}/> : <G><Ellipse cx={295} cy={310} rx={83} ry={32} fill={light.night ? '#668f91' : '#a4d9d2'} stroke="#8eb393" strokeWidth={5}/><Path d="M244 310Q290 297 337 310M263 321Q294 315 316 319" stroke="#d7eee0" strokeWidth={2} fill="none"/><Ellipse cx={329} cy={305} rx={12} ry={5} fill="#7dad57"/></G>}
 {areaDecorations.filter(d => d.area_id === areaId && ['luxury-house', 'dog-house'].includes(d.item_id)).map(d => <G key={d.item_id} transform={`translate(${d.item_id === 'luxury-house' ? 58 : 470} 370) scale(.65)`}><PetHome cat={d.item_id === 'luxury-house'}/></G>)}
 {spots.map((spot, i) => <G key={i}><Path d={`M${spot.x} ${spot.y - 10}l25 13 -25 13 -25 -13Z`} fill={light.plot} stroke="#7fad54" strokeWidth={1.5}/>{plants.filter(p => p.slot === i && p.growth_minutes >= p.required_minutes).map(p => <G key={p.id} transform={`translate(${spot.x} ${spot.y + 15}) scale(.46)`}>{p.id === highlightedPlantId && <Ellipse cy={0} rx={47} ry={24} fill="#fff4a5" fillOpacity={.4} stroke="#d9a538" strokeWidth={4}/>}<Ellipse cy={0} rx={30} ry={9} fill="#5d893d" opacity={.3}/><PlantDrawing kind={p.catalog_id as PlantKind} stage={growthStage(p.growth_minutes, p.required_minutes)}/></G>)}</G>)}
 <G fill="none" strokeLinecap="round"><Path d="M69 323V375M96 310V360M123 296V347M62 349L131 316M62 366L131 333" stroke="#b39457" strokeWidth={8}/><Path d="M69 323V375M96 310V360M123 296V347M62 349L131 316M62 366L131 333" stroke="#fff0bb" strokeWidth={5}/></G>
 <G stroke="#5f963c" strokeWidth={2}><Path d="M86 471V455M463 393V375M415 567V550M126 505V488M482 479V462"/></G><G fill="#f57e9b" stroke="#cf537a" strokeWidth={1.5}><Circle cx={86} cy={455} r={6}/><Circle cx={463} cy={375} r={6}/><Circle cx={415} cy={550} r={6}/></G><G fill="#ffe065" stroke="#d3ab36" strokeWidth={1.5}><Circle cx={126} cy={488} r={6}/><Circle cx={482} cy={462} r={6}/></G>
 <G fill="#e7d7ae"><Ellipse cx={186} cy={463} rx={8} ry={4}/><Ellipse cx={354} cy={566} rx={7} ry={4}/><Ellipse cx={468} cy={527} rx={8} ry={4}/></G>
 {decorations.includes('lantern') && <G transform="translate(167 328)"><Path d="M0 0V56" stroke="#8f6e3e" strokeWidth={5}/><Rect x={-9} y={0} width={18} height={24} rx={4} fill="#ffda69" stroke="#956a35" strokeWidth={2}/></G>}
 {decorations.includes('bench') && <Path d="M398 344L456 316L480 331L423 359ZM406 352V377M467 338V363" fill="#d2a064" stroke="#8e6037" strokeWidth={4}/>}<G transform="translate(416 333)"><Path d="M0 0Q-18-29-26-13Q-26 4 0 0Q17-26 25-10Q25 7 0 0Q-13 18-3 15Q0 11 0 0Q12 19 16 10Q15 3 0 0" fill="#f09aaa" stroke="#bd6a83" strokeWidth={1.5}/></G>
 </Svg>
 <FarmAtmosphere now={now} moving={moving} compact={frame.height < 400}/>
 {socialPlay && <View pointerEvents="none" style={{ position: 'absolute', top: '55%', left: 0, right: 0, height: 60 }}><Butterfly color="#ffba57" offset={0} animated={moving}/><Butterfly color="#ef8bad" offset={2} animated={moving}/></View>}
 {pets.map(p => <FarmResident key={p.id} pet={p} neighbors={pets} frame={frame} size={size} moving={moving} now={now} fedAt={feedingEvents[p.id]} bowl={bowl} petted={petted === p.id} onPress={() => sayHello(p)}/>)}
 {!cottage && !focusing && <View style={{ position: 'absolute', top: 12, left: 12 }}><Button title="Add cottage · 500 coins" secondary onPress={() => router.push({ pathname: '/shop', params: { category: 'Decorations', area: String(areaId) } })}/></View>}
 {!pets.length && <View style={{ position: 'absolute', bottom: '25%', left: 20, right: 20, alignItems: 'center', gap: 8 }}><FriendSpeech name="Room for new friends" action="This land starts empty. Choose cats and dogs for it in My Pets."/>{!focusing && <Button title="Buy pets for this land" secondary onPress={() => router.push({ pathname: '/cat', params: { area: String(areaId) } })}/>}</View>}
 {speech && <View style={{ position: 'absolute', left: 16, right: 16, bottom: frame.height < 400 ? '38%' : '29%', alignItems: 'center' }}><FriendSpeech name={speech.name} action={eatingPhase ? (eatingPhase === 'wake' ? `${speech.name} is waking up for dinner…` : `Nom nom… Eating ${bowl ? 'from the bowl' : 'food on the ground'}. Thank you!`) : petted === speech.id ? (ownedPet?.species === 'dog' ? `Happy woof! ${speech.name} leans into your hand.` : 'Prrrrr… That feels lovely. Thank you!') : speech.action}/>{!focusing && <Button title={`Pet ${speech.name}`} secondary onPress={() => {
                    pet(speech.id, ownedPet?.species === 'dog' ? 'dog' : 'cat');
                    if (timer.current)
                        clearTimeout(timer.current);
                    timer.current = setTimeout(() => setSpeech(null), 5000);
                }}/>} 
 {!focusing && <View style={{ gap: 5, marginTop: 6, alignItems: 'center' }}><Text style={{ fontSize: 11, color: '#554331', backgroundColor: '#fffdf4', padding: 5, borderRadius: 7 }}>{foodStock} {ownedPet?.species === 'dog' ? 'dog' : 'cat'}-food servings saved</Text>{sick ? <Button title="Visit pet care" secondary onPress={() => router.push({ pathname: '/cat', params: { petId: speech.id, area: String(areaId) } })}/> : <Button disabled={busy || vacation || fedToday} title={vacation ? 'Care paused · Vacation' : fedToday ? 'Already fed today' : foodStock ? `Feed ${speech.name} · Use food` : `Feed · ${CARE.dailyFoodCost} coins`} onPress={feed}/>}</View>}

 </View>}
 </View>;
}
