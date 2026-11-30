import React from 'react';
import { G, Path, Rect, Circle } from 'react-native-svg';
export function PetHome({ cat = false }: {
    cat?: boolean;
}) {
    return <G stroke={cat ? '#b75a77' : '#a46a35'} strokeWidth={2.5} strokeLinejoin="round"><Path d="M15 42L50 18L85 42V83H15Z" fill={cat ? '#ffdbdf' : '#ffe2a1'}/><Path d="M7 44L50 8L93 44L84 49L50 23L16 49Z" fill={cat ? '#ee8ea7' : '#efac50'}/><Path d="M35 83V61Q50 38 65 61V83" fill={cat ? '#aa627c' : '#a16e46'}/><Rect x={24} y={79} width={52} height={8} rx={4} fill="#fff2d4"/>{cat ? <G><Path d="M33 28L32 16L42 23M57 23L68 16L67 28" fill="#fff1d9"/><Circle cx={50} cy={32} r={7} fill="#fff1d9"/></G> : <Path d="M41 31Q32 23 34 34Q27 41 39 40H61Q73 41 66 34Q68 23 59 31Z" fill="#fff5dd"/>}<Rect x={21} y={49} width={9} height={12} rx={3} fill="#fff3c7"/><Rect x={70} y={49} width={9} height={12} rx={3} fill="#fff3c7"/></G>;
}
