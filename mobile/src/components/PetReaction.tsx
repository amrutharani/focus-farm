import React, { useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, type AudioPlayer } from 'expo-audio';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { G, Path, Circle } from 'react-native-svg';
import { useFarm } from '../state/useFarm';
// Expo Audio players expose an imperative native volume setter.
function playQuietly(player: AudioPlayer) { player.volume = .4; player.play(); }
/** Deliberately gives no coins, XP, or food: affection is an optional break activity. */
export function usePetting() {
    const [petted, setPetted] = useState<string | null>(null);
    const purr = useAudioPlayer(require('../../assets/sounds/purr.wav'));
    const dog = useAudioPlayer(require('../../assets/sounds/happy-dog.wav'));
    const enabled = useFarm(s => s.snapshot?.settings.pet_sounds !== 'off');
    const running = useFarm(s => s.snapshot?.session?.status === 'running');
    const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
    const request = useRef(0);
    useEffect(() => { if (!enabled || running) {
        request.current++;
        purr.pause();
        dog.pause();
    } }, [enabled, running, purr, dog]);
    useEffect(() => {
        const invalidate = () => { request.current++; };
        const sub = AppState.addEventListener('change', state => { if (state !== 'active') {
            request.current++;
            purr.pause();
            dog.pause();
            setPetted(null);
        } });
        return () => { sub.remove(); invalidate(); if (timeout.current)
            clearTimeout(timeout.current); };
    }, [purr, dog]);
    const pet = (id: string, species: 'cat' | 'dog') => {
        if (running)
            return;
        const token = ++request.current;
        setPetted(id);
        if (timeout.current)
            clearTimeout(timeout.current);
        timeout.current = setTimeout(() => { setPetted(null); }, 3200);
        purr.pause();
        dog.pause();
        if (!enabled)
            return;
        const player = species === 'dog' ? dog : purr;
        void (async () => {
            try {
                await setAudioModeAsync({ playsInSilentMode: false, shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' });
                if (request.current !== token)
                    return;
                await player.seekTo(0);
                if (request.current !== token)
                    return;
                playQuietly(player);
            }
            catch { /* Affection and captions still work when the audio device is unavailable. */ }
        })();
    };
    return { petted: running ? null : petted, pet };
}
export function PetReaction({ dog = false, still = false }: {
    dog?: boolean;
    still?: boolean;
}) {
    const reduced = useReducedMotion();
    const float = useSharedValue(0);
    useEffect(() => { if (!reduced && !still)
        float.value = withRepeat(withTiming(1, { duration: 650 }), -1, true); return () => cancelAnimation(float); }, [float, reduced, still]);
    const pose = useAnimatedStyle(() => ({ transform: [{ translateY: -float.value * 7 }, { rotate: `${float.value * 9 - 4}deg` }] }));
    return <View pointerEvents="none" style={{ position: 'absolute', top: -22, left: 0, right: 0, alignItems: 'center' }}>
        <Animated.View style={pose}><Svg width={90} height={48} viewBox="0 0 90 48"><G fill="#f28b9c" stroke="#bf5872" strokeWidth={1.5}><Path d="M14 25L5 16Q0 5 9 5Q14 5 15 10Q18 3 24 6Q31 12 24 18Z"/><Path d="M71 17L65 10Q63 3 69 3Q73 3 74 6Q77 1 82 4Q87 8 81 13Z"/></G><G fill="#ffe8d4" stroke="#936947" strokeWidth={1.8}><Path d="M35 39Q31 29 41 27L48 27Q59 29 54 39Z"/><Circle cx={34} cy={23} r={3}/><Circle cx={41} cy={20} r={3}/><Circle cx={49} cy={20} r={3}/><Circle cx={56} cy={24} r={3}/></G></Svg></Animated.View>
        <Text style={{ fontSize: 12, fontWeight: '800', color: '#784e46', backgroundColor: '#fff8ef', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>{dog ? 'Happy woof!' : 'Prrrrr…'}</Text>
    </View>;
}
