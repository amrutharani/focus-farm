import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Text as SvgText } from 'react-native-svg';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import type { PetPose } from '../domain/ambience';
import { PetMeal } from './PetMeal';
import { PetReaction } from './PetReaction';
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);
const AnimatedG = Animated.createAnimatedComponent(G);
const OUTLINE = '#70503c';
export const farmFriends = [
    { id: 'butter', name: 'Butter', action: 'Walking through the flowers.', rest: 'Watching the butterflies.' },
    { id: 'olive', name: 'Olive', action: 'Chasing her ball of yarn.', rest: 'Keeping her yarn company.' },
    { id: 'miso', name: 'Miso', action: 'Sleeping in a sunny spot. Shhh…', rest: 'Sleeping in a sunny spot. Shhh…' },
    { id: 'pip', name: 'Pip', action: 'Patrolling the farm and wagging his tail.', rest: 'Keeping watch over the garden.' }
] as const;
export type FriendId = typeof farmFriends[number]['id'];
export function SittingKitten({ size = 180, happy = false, color = '#fffdf6' }: {
    size?: number;
    happy?: boolean;
    color?: string;
}) {
    return <Svg width={size} height={size * .8} viewBox="0 0 180 145"><Ellipse cx={90} cy={132} rx={57} ry={7} fill="#61824b" opacity={.17}/><G stroke={OUTLINE} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><Path d="M53 99Q17 106 24 78Q27 64 35 69Q39 73 32 84Q34 94 57 88" fill={color}/><Ellipse cx={92} cy={100} rx={40} ry={31} fill={color}/><Ellipse cx={95} cy={106} rx={21} ry={18} fill="#fffdfa" stroke="none"/><Path d="M52 57L51 19Q52 14 57 18L79 34Q96 29 112 35L135 19Q141 15 140 23L137 61Q134 89 96 91Q58 89 52 57Z" fill={color}/><Path d="M58 27L61 46L75 39M133 27L117 41L134 48" fill="#f2aaa8" stroke="none"/><Path d="M89 33L91 42M101 33L100 40" stroke="#bdc7ce" strokeWidth={3}/><Ellipse cx={69} cy={69} rx={8} ry={4} fill="#f7bfaf" stroke="none"/><Ellipse cx={123} cy={69} rx={8} ry={4} fill="#f7bfaf" stroke="none"/>{happy ? <Path d="M69 57Q76 49 83 57M108 57Q115 49 122 57" fill="none"/> : <G><Ellipse cx={76} cy={56} rx={5} ry={7} fill="#493d33" stroke="none"/><Ellipse cx={115} cy={56} rx={5} ry={7} fill="#493d33" stroke="none"/><Circle cx={77} cy={53} r={1.8} fill="#fff" stroke="none"/><Circle cx={116} cy={53} r={1.8} fill="#fff" stroke="none"/></G>}<Path d="M91 66Q96 63 101 66L96 71Z" fill="#e78f91" stroke="none"/><Path d="M96 71Q91 79 86 73M96 71Q103 79 108 72M62 68L43 64M62 74L44 78M131 67L151 63M131 74L150 78" fill="none" strokeWidth={1.7}/><Path d="M69 114V127Q77 134 87 128M105 114V128Q116 133 124 125" fill={color}/></G></Svg>;
}
export function DogDrawing({ size = 110, gait, tail, happy = false, still = false }: {
    size?: number;
    gait?: number;
    tail?: number;
    happy?: boolean;
    still?: boolean;
}) {
    const wagValue = useSharedValue(0);
    useEffect(() => {
        if (happy && !still)
            wagValue.value = withRepeat(withTiming(Math.PI * 2, { duration: 450, easing: Easing.linear }), -1, false);
        else {
            cancelAnimation(wagValue);
            wagValue.value = 0;
        }
        return () => cancelAnimation(wagValue);
    }, [happy, still, wagValue]);
    const tailPose = useAnimatedProps(() => { const angle = Math.sin(wagValue.value) * .25, c = Math.cos(angle), s = Math.sin(angle); return { opacity: 1, matrix: [c, s, -s, c, 47 - 47 * c + 78 * s, 78 - 47 * s - 78 * c] }; });
    return <Svg width={size} height={size * .8} viewBox="0 0 170 135"><Ellipse cx={90} cy={124} rx={65} ry={7} fill="#62854d" opacity={.2}/><G stroke={OUTLINE} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round"><AnimatedG animatedProps={tailPose}><Path d={`M47 78Q17 ${62 + (tail || 0)} 25 ${39 + (tail || 0)}Q30 28 37 39Q32 57 54 64`} fill="#efb350"/></AnimatedG><Ellipse cx={83} cy={84} rx={44} ry={27} fill="#f1ba59"/><Ellipse cx={81} cy={91} rx={26} ry={17} fill="#fff4d9" stroke="none"/><Path d={`M51 ${93 + (gait || 0)}V119Q58 125 67 119V94M104 ${94 - (gait || 0)}V119Q114 125 122 119V92`} fill="#fff9e9"/><Path d="M98 52Q100 27 126 29Q151 30 149 58L162 64Q168 77 152 83L121 86Q99 80 98 52Z" fill="#fff9e9"/><Path d="M111 32Q84 24 89 54Q94 76 107 63L116 40Z" fill="#c78336"/><Ellipse cx={134} cy={53} rx={4.5} ry={6} fill="#44362e" stroke="none"/><Circle cx={135} cy={51} r={1.5} fill="white" stroke="none"/><Ellipse cx={127} cy={69} rx={7} ry={4} fill="#f4b3a1" stroke="none"/><Path d="M155 62H162Q168 69 159 72Z" fill="#584537"/><Path d="M154 77Q146 83 140 76" fill="none" strokeWidth={2}/><Path d="M145 80Q149 94 155 80" fill="#ed8f9b" strokeWidth={1.5}/><Path d="M114 88L139 85" stroke="#27a6b7" strokeWidth={6}/><Circle cx={130} cy={94} r={5} fill="#ffce50" stroke="#c79625" strokeWidth={1.5}/></G></Svg>;
}
function SleepingDog({ size }: {
    size: number;
}) {
    return <Svg width={size} height={size * .84} viewBox="0 0 170 140"><Ellipse cx={83} cy={120} rx={62} ry={7} fill="#60814a" opacity={.2}/><G stroke={OUTLINE} strokeWidth={3} strokeLinecap="round"><Ellipse cx={87} cy={90} rx={58} ry={30} fill="#f4bc56"/><Path d="M129 87Q154 113 100 112" fill="none" stroke="#d4943e" strokeWidth={10}/><Ellipse cx={58} cy={85} rx={31} ry={26} fill="#fff8e8"/><Path d="M38 65Q16 57 24 92Q31 112 42 91Z" fill="#bd7c31"/><Path d="M72 65Q94 58 91 90Q86 110 76 91Z" fill="#bd7c31"/><Path d="M44 82Q49 88 54 82M65 82Q70 88 75 82" fill="none"/><Ellipse cx={60} cy={95} rx={7} ry={4} fill="#584331"/><Path d="M60 100Q56 107 51 101M60 100Q65 106 70 100" fill="none" strokeWidth={1.6}/></G><SvgText x={115} y={49} fill="#fff4cf" fontSize={16}>z</SvgText><SvgText x={134} y={33} fill="#d6e2bf" fontSize={12}>z</SvgText></Svg>;
}
export function FarmAnimal({ kind, size, moving, onPress, displayName, roamWidth = 0, roamHeight = 0, petted = false, pose, bowl = false, action }: {
    kind: FriendId;
    size: number;
    moving: boolean;
    onPress: () => void;
    displayName?: string;
    roamWidth?: number;
    roamHeight?: number;
    petted?: boolean;
    pose?: PetPose;
    bowl?: boolean;
    action?: string;
}) {
    const step = useSharedValue(0), journey = useSharedValue(0), breath = useSharedValue(1);
    const mode = pose ?? (kind === 'miso' ? 'sleep' : 'wander');
    const walks = mode === 'wander' || mode === 'play';
    const sleeping = mode === 'sleep' || mode === 'snuggle';
    const eating = mode === 'eat';
    useEffect(() => {
        if (!moving || petted || !walks) {
            cancelAnimation(step);
            cancelAnimation(journey);
            cancelAnimation(breath);
            step.value = 0;
            if (!moving)
                journey.value = 0;
            breath.value = 1;
            if (mode === 'snuggle' && moving)
                journey.value = withTiming(0, { duration: 900 });
            if (mode === 'wake' && moving)
                breath.value = withSequence(withTiming(1.075, { duration: 450 }), withTiming(1, { duration: 400 }));
            if (sleeping && moving)
                breath.value = withRepeat(withTiming(1.025, { duration: 2300 }), -1, true);
            if ((petted || eating) && moving) {
                breath.value = withRepeat(withTiming(1.04, { duration: 400 }), -1, true);
                step.value = withRepeat(withTiming(Math.PI * 2, { duration: 500, easing: Easing.linear }), -1, false);
            }
            return () => { cancelAnimation(step); cancelAnimation(journey); cancelAnimation(breath); };
        }
        step.value = withRepeat(withTiming(Math.PI * 2, { duration: kind === 'pip' ? 650 : 850, easing: Easing.linear }), -1, false);
        if (walks)
            journey.value = withRepeat(withTiming(2, { duration: mode === 'play' ? 8000 : kind === 'pip' ? 24000 : kind === 'olive' ? 36000 : 32000, easing: Easing.linear }), -1, false);
        breath.value = withRepeat(withTiming(1.025, { duration: kind === 'miso' ? 2600 : 1700 }), -1, true);
        return () => { cancelAnimation(step); cancelAnimation(journey); cancelAnimation(breath); };
    }, [moving, petted, walks, kind, step, journey, breath, mode, sleeping, eating]);
    const style = useAnimatedStyle(() => { const position = journey.value < 1 ? journey.value : 2 - journey.value; return { transform: [{ translateX: position * roamWidth }, { translateY: Math.sin(position * Math.PI) * -roamHeight - (walks && !petted ? Math.abs(Math.sin(step.value)) * 1.8 : 0) }, { scaleX: journey.value >= 1 ? -1 : 1 }, { scale: sleeping || mode === 'wake' || petted ? breath.value : 1 }] }; });
    const back = useAnimatedProps(() => ({ cx: 57 + (petted || !walks ? 0 : Math.sin(step.value) * 4), cy: 102 - (petted || !walks ? 0 : Math.cos(step.value) * 1.5) }));
    const front = useAnimatedProps(() => ({ cx: 103 - (petted || !walks ? 0 : Math.sin(step.value) * 4), cy: 102 + (petted || !walks ? 0 : Math.cos(step.value) * 1.5) }));
    const wag = useAnimatedProps(() => { const angle = Math.sin(step.value) * .18, c = Math.cos(angle), s = Math.sin(angle); return { opacity: 1, matrix: [c, s, -s, c, 45 - 45 * c + 70 * s, 70 - 45 * s - 70 * c] }; });
    const ear = useAnimatedProps(() => { const angle = Math.sin(step.value * .5) * .055, c = Math.cos(angle), s = Math.sin(angle); return { opacity: 1, matrix: [c, s, -s, c, 113 - 113 * c + 38 * s, 38 - 113 * s - 38 * c] }; });
    const head = useAnimatedProps(() => {
        const angle = eating ? .22 + Math.sin(step.value) * .045 : 0, c = Math.cos(angle), s = Math.sin(angle);
        return { opacity: 1, matrix: [c, s, -s, c, 100 - 100 * c + 65 * s, 65 - 100 * s - 65 * c + (eating ? 8 : 0)] };
    });
    const friend = farmFriends.find(f => f.id === kind)!;
    return <Animated.View style={style}>{petted && <PetReaction dog={kind === 'pip'} still={!moving}/>}<Pressable accessibilityRole="button" accessibilityLabel={`${displayName || friend.name}. ${action || (moving ? friend.action : friend.rest)} Tap to say hello.`} onPress={onPress} hitSlop={5} style={{ width: size, height: size * .84, justifyContent: 'center' }}>
 {sleeping && kind === 'pip' ? <SleepingDog size={size}/> : sleeping ? <Svg width={size} height={size * .84} viewBox="0 0 170 140"><Ellipse cx={80} cy={118} rx={62} ry={8} fill="#60814a" opacity={.18}/><G stroke={OUTLINE} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><Path d="M25 94Q18 53 68 56Q115 36 139 75Q155 120 96 119L58 119Q29 119 25 94Z" fill={kind === 'olive' ? '#b7c4d4' : '#fffdf3'}/><Path d="M39 86L35 53L58 65L81 61L104 51L101 89Q95 111 70 109Q44 109 39 86Z" fill={kind === 'olive' ? '#b7c4d4' : '#fffdf3'}/><Path d="M41 62L43 76L52 68M96 60L85 68L98 74" fill="#f2aaa8" stroke="none"/><Path d="M49 84Q56 92 63 84M79 84Q86 92 93 84" fill="none"/><Path d="M67 92L74 92L71 96Z" fill="#e99d9b" stroke="none"/><Path d="M41 96L25 92M100 94L115 90" strokeWidth={1.5}/><Path d="M127 87Q152 112 102 111" fill="none" stroke="#b7c1cd" strokeWidth={9}/></G><SvgText x={114} y={46} fill="#5c8261" fontSize={17} fontWeight="700">z</SvgText><SvgText x={137} y={30} fill="#73977a" fontSize={12}>z</SvgText></Svg> : kind === 'pip' ? <Svg width={size} height={size * .84} viewBox="0 0 170 135"><Ellipse cx={85} cy={123} rx={62} ry={7} fill="#60814a" opacity={.18}/><G stroke={OUTLINE} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round"><AnimatedG animatedProps={wag}><Path d="M46 75Q17 63 25 39Q30 28 37 39Q31 57 52 64" fill="#f4b544"/></AnimatedG><Ellipse cx={83} cy={83} rx={43} ry={27} fill="#f4bc56"/><Ellipse cx={81} cy={89} rx={25} ry={16} fill="#fff4db" stroke="none"/><AnimatedEllipse animatedProps={back} rx={7} ry={17} fill="#fff8e5"/><AnimatedEllipse animatedProps={front} rx={7} ry={17} fill="#fff8e5"/><AnimatedG animatedProps={head}><Path d="M98 51Q100 27 125 29Q149 29 148 58L160 64Q168 76 151 83L120 85Q98 78 98 51Z" fill="#fff8e8"/><AnimatedG animatedProps={ear}><Path d="M110 32Q84 23 89 54Q94 75 107 62L116 40Z" fill="#c9802e"/></AnimatedG><Ellipse cx={132} cy={53} rx={4} ry={6} fill="#46372e" stroke="none"/><Circle cx={133} cy={51} r={1.5} fill="white" stroke="none"/><Path d="M154 62H160Q168 68 159 71Z" fill="#554132"/><Path d="M151 77Q144 82 138 76" fill="none" strokeWidth={2}/><Path d="M143 80Q149 94 154 80" fill="#ef92a2" strokeWidth={1.5}/><Path d="M111 86L138 84" stroke="#25a8ba" strokeWidth={6}/><Circle cx={127} cy={93} r={5} fill="#ffd34e" stroke="#bc8b24" strokeWidth={1.5}/></AnimatedG></G></Svg> : <View><Svg width={size} height={size * .84} viewBox="0 0 170 140"><Ellipse cx={80} cy={126} rx={60} ry={7} fill="#60814a" opacity={.18}/><G stroke={OUTLINE} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><AnimatedG animatedProps={wag}><Path d="M44 80Q16 89 20 63Q21 51 29 53Q35 56 28 65Q27 75 47 69" fill={kind === 'olive' ? '#aebdce' : '#fffdf7'}/></AnimatedG><AnimatedEllipse animatedProps={back} rx={6} ry={16} fill={kind === 'olive' ? '#aebdce' : '#fffdf7'}/><Ellipse cx={76} cy={84} rx={37} ry={27} fill={kind === 'olive' ? '#aebdce' : '#fffdf7'}/><AnimatedEllipse animatedProps={front} rx={6} ry={16} fill={kind === 'olive' ? '#aebdce' : '#fffdf7'}/><AnimatedG animatedProps={head}><Path d="M88 61L86 27L109 40Q122 36 132 41L151 28L150 65Q145 88 120 88Q91 87 88 61Z" fill={kind === 'olive' ? '#b7c4d4' : '#fffdf7'}/><Path d="M92 36L94 50L103 44M145 37L135 46L146 52" fill="#f1a7a6" stroke="none"/><Path d="M111 40L113 48M123 40L122 47M66 59L63 68M78 59L76 67" stroke={kind === 'olive' ? '#7b91ad' : '#b6c3cd'} strokeWidth={3}/><Ellipse cx={104} cy={62} rx={4} ry={5.5} fill="#4a3a30" stroke="none"/><Ellipse cx={136} cy={62} rx={4} ry={5.5} fill="#4a3a30" stroke="none"/><Circle cx={105} cy={60} r={1.5} fill="white" stroke="none"/><Circle cx={137} cy={60} r={1.5} fill="white" stroke="none"/><Ellipse cx={97} cy={73} rx={6} ry={3} fill="#f4b6ac" stroke="none"/><Ellipse cx={144} cy={73} rx={6} ry={3} fill="#f4b6ac" stroke="none"/><Path d="M117 70L124 70L120 74Z" fill="#dc9295" stroke="none"/><Path d="M120 74Q114 80 111 75M120 74Q127 80 130 75M91 73L79 70M91 79L79 82M148 73L162 70M148 79L162 81" fill="none" strokeWidth={1.4}/></AnimatedG></G>{kind === 'olive' && <G><Circle cx={139} cy={117} r={12} fill="#ee97a8" stroke="#c66b83" strokeWidth={2}/><Path d="M130 112Q140 104 148 114M129 119Q140 111 150 120M133 126Q139 117 148 118" fill="none" stroke="#ffd6d5" strokeWidth={2}/></G>}</Svg></View>}
 {eating && <View pointerEvents="none" style={{ position: 'absolute', left: size * .58, top: size * .65 }}><PetMeal bowl={bowl} size={size * .48}/></View>}
 {mode === 'wake' && <Text style={{ position: 'absolute', top: -12, left: 0, right: 0, textAlign: 'center', fontSize: 10, color: '#69503d', backgroundColor: '#fff7e8', borderRadius: 8 }}>{kind === 'miso' ? 'Waking up…' : 'Dinner is here…'}</Text>}
 </Pressable></Animated.View>;
}
export function FriendSpeech({ name, action }: {
    name: string;
    action: string;
}) { return <View accessibilityLiveRegion="polite" style={{ paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, borderWidth: 1.5, borderColor: '#c6ab73', backgroundColor: '#fffdf4', shadowColor: '#775c33', shadowOpacity: .09, shadowRadius: 8, elevation: 3 }}><Text style={{ fontSize: 14, fontWeight: '800', color: '#554331', marginBottom: 4 }}>{name}</Text><Text style={{ fontSize: 12, lineHeight: 18, color: '#786044' }}>{action}</Text></View>; }
