import React from 'react';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
export function PetMeal({ bowl, size = 76 }: {
    bowl: boolean;
    size?: number;
}) {
    return <Svg width={size} height={size * .5} viewBox="0 0 100 50" accessibilityLabel={bowl ? 'Food in an owned ceramic bowl' : 'Food placed on the ground'}>
        <Ellipse cx={50} cy={39} rx={40} ry={7} fill="#67583b" opacity={.18}/>
        {bowl && <G stroke="#ad845b" strokeWidth={2}><Path d="M10 19H90L81 40Q50 48 19 40Z" fill="#f6d4af"/><Ellipse cx={50} cy={19} rx={40} ry={12} fill="#fff7e8"/></G>}
        <G fill="#b7793e" stroke="#89572d" strokeWidth={1}>{[[25, 25], [37, 20], [49, 27], [60, 20], [73, 27], [39, 31], [61, 32]].map(([x, y], i) => <Circle key={i} cx={x} cy={bowl ? y - 5 : y + 7} r={4.5}/>)}</G>
    </Svg>;
}
