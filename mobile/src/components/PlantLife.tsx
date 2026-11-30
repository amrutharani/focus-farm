import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { palette } from './ui';
export function Butterfly({ color, offset, animated }: {
    color: string;
    offset: number;
    animated: boolean;
}) {
    const flight = useSharedValue(offset);
    useEffect(() => {
        if (animated)
            flight.value = withRepeat(withTiming(offset + Math.PI * 2, { duration: 11000 + offset * 1000, easing: Easing.linear }), -1, false);
        return () => cancelAnimation(flight);
    }, [animated, flight, offset]);
    const pose = useAnimatedStyle(() => ({ transform: [{ translateX: Math.cos(flight.value) * 75 }, { translateY: Math.sin(flight.value * 2) * 23 }, { rotate: `${Math.sin(flight.value) * 18}deg` }, { scaleX: .7 + Math.abs(Math.cos(flight.value * 8)) * .3 }] }));
    return <Animated.View style={[{ position: 'absolute', left: '50%', top: 18 + offset * 12 }, pose]}><Svg width={29} height={25} viewBox="0 0 40 34"><G fill={color} stroke="#985462" strokeWidth={1.3}><Path d="M20 18Q-4-10 3 15Q2 27 20 18Q37-11 38 13Q40 29 20 18Z"/><Path d="M20 19Q1 18 9 30Q18 37 20 19Q38 18 32 30Q22 38 20 19Z"/></G><Path d="M20 13V26M20 13L16 8M20 13L24 8" stroke="#6f5141" strokeWidth={2} strokeLinecap="round"/></Svg></Animated.View>;
}
export function PlantLife({ running, animations, hasGrowingPlant }: {
    running: boolean;
    animations: boolean;
    hasGrowingPlant: boolean;
}) {
    const reduced = useReducedMotion();
    const animated = animations && !reduced;
    const [watering, setWatering] = useState(false);
    useEffect(() => {
        if (!running || !animated || !hasGrowingPlant)
            return;
        const id = setInterval(() => setWatering(true), 45000);
        return () => clearInterval(id);
    }, [running, animated, hasGrowingPlant]);
    useEffect(() => {
        if (!watering)
            return;
        const id = setTimeout(() => setWatering(false), 3000);
        return () => clearTimeout(id);
    }, [watering]);
    const pour = useSharedValue(0);
    useEffect(() => {
        if (watering && animated)
            pour.value = withRepeat(withTiming(1, { duration: 650, easing: Easing.linear }), -1, false);
        else {
            cancelAnimation(pour);
            pour.value = 0;
        }
        return () => cancelAnimation(pour);
    }, [watering, animated, pour]);
    const drops = useAnimatedStyle(() => ({ opacity: watering ? 1 - pour.value * .7 : 0, transform: [{ translateY: pour.value * 36 }] }));
    const can = useAnimatedStyle(() => ({ transform: [{ rotate: watering ? '-24deg' : '0deg' }] }));
    return <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 52 }}>
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}><Butterfly color="#ffba57" offset={0} animated={animated}/><Butterfly color="#f28daa" offset={2} animated={animated}/></View>
        <View pointerEvents="box-none" style={{ position: 'absolute', left: '55%', top: '34%', alignItems: 'center' }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Automatic watering" accessibilityHint="Waters automatically during focus. You can also tap to water now." disabled={!hasGrowingPlant || watering} onPress={() => setWatering(true)} style={{ padding: 8, alignItems: 'center', opacity: hasGrowingPlant ? 1 : .45 }}>
                <Animated.View style={can}><Svg width={65} height={53} viewBox="0 0 85 70"><Path d="M55 23Q88 8 75 45L62 47" fill="none" stroke="#a45e46" strokeWidth={6}/><Path d="M26 32L8 21L3 28L27 52" fill="#e9a269" stroke="#a45e46" strokeWidth={2}/><Path d="M27 22H60L66 59Q48 69 23 59Z" fill="#edb16d" stroke="#a45e46" strokeWidth={2}/><Ellipse cx={44} cy={23} rx={17} ry={5} fill="#fbd39b" stroke="#a45e46" strokeWidth={2}/><Path d="M34 34V54M41 34V55" stroke="#fbd39b" strokeWidth={3}/></Svg></Animated.View>
                <Text style={{ fontSize: 11, fontWeight: '700', color: palette.ink, backgroundColor: '#fff8e6', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 9 }}>Automatic watering</Text>
                <Text style={{ fontSize: 10, color: palette.ink, textAlign: 'center', marginTop: 4, maxWidth: 110 }}>{!animated ? 'Animations paused' : watering ? 'Watering…' : running && hasGrowingPlant ? 'No tapping needed' : 'Automatic during focus'}</Text>
            </Pressable>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -15, top: 36 }, drops]}><Svg width={45} height={54} viewBox="0 0 45 54"><G fill="#70b7ce"><Path d="M10 5Q0 20 10 21Q20 20 10 5M29 17Q19 32 29 33Q39 32 29 17M16 32Q6 47 16 48Q26 47 16 32"/></G></Svg></Animated.View>
        </View>
    </View>;
}
