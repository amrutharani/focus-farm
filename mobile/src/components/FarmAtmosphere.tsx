import React, { useEffect } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { farmLight } from '../domain/ambience';
function Firefly({ index, moving }: {
    index: number;
    moving: boolean;
}) {
    const glow = useSharedValue(.25);
    useEffect(() => { if (moving)
        glow.value = withRepeat(withTiming(1, { duration: 1600 + index * 230 }), -1, true); return () => cancelAnimation(glow); }, [glow, index, moving]);
    const style = useAnimatedStyle(() => ({ opacity: glow.value, transform: [{ translateY: -glow.value * 14 }, { translateX: Math.sin(glow.value * Math.PI) * 9 }] }));
    return <Animated.View style={[{ position: 'absolute', left: `${10 + index * 13}%`, top: `${56 + (index % 3) * 11}%` }, style]}><Svg width={18} height={18}><Circle cx={9} cy={9} r={8} fill="#ffec9a" opacity={.15}/><Circle cx={9} cy={9} r={4.5} fill="#ffec9a" opacity={.3}/><Circle cx={9} cy={9} r={2} fill="#fff9b7"/></Svg></Animated.View>;
}
export function FarmAtmosphere({ now, moving, compact }: {
    now: number;
    moving: boolean;
    compact: boolean;
}) {
    const light = farmLight(now);
    return <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
        {light.night && <Svg width="100%" height="40%" viewBox="0 0 400 180" preserveAspectRatio="none"><G fill="#fff2cf">{[[25, 35], [74, 16], [129, 58], [176, 25], [218, 77], [252, 18], [370, 32], [339, 97]].map(([x, y], i) => <Path key={i} d={`M${x} ${y - 3}L${x + 1} ${y - 1}L${x + 4} ${y}L${x + 1} ${y + 1}L${x} ${y + 4}L${x - 1} ${y + 1}L${x - 4} ${y}L${x - 1} ${y - 1}Z`}/>)}</G></Svg>}
        <View style={{ position: 'absolute', right: '9%', top: compact ? 12 : '10%' }}><Svg width={72} height={72} viewBox="0 0 90 90" accessibilityLabel={light.night ? 'Moonlit farm' : 'Sunlit farm'}>{light.night ? <G><Circle cx={45} cy={45} r={30} fill="#fff5cd" opacity={.12}/><Path d="M60 19Q35 20 38 44Q40 64 62 66Q28 82 18 51Q12 26 38 16Q50 12 60 19Z" fill="#fff0b9"/><Circle cx={28} cy={44} r={4} fill="#e6d49e"/><Circle cx={34} cy={60} r={3} fill="#e6d49e"/></G> : <G><G stroke="#e5b740" strokeWidth={3} strokeLinecap="round"><Path d="M45 5V11M45 79V85M5 45H11M79 45H85M17 17L22 22M68 68L73 73M17 73L22 68M68 22L73 17"/></G><Circle cx={45} cy={45} r={25} fill="#ffcf4b"/><Circle cx={38} cy={37} r={12} fill="#ffdf78" opacity={.7}/></G>}</Svg></View>
        {light.night && Array.from({ length: 7 }, (_, i) => <Firefly key={i} index={i} moving={moving}/>)}
    </View>;
}
