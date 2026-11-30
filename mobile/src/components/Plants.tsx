import React from 'react';
import Svg, { G, Path, Ellipse, Circle } from 'react-native-svg';
import { MorePlant } from './MorePlants';
import type { PlantKind } from '../domain/catalog';
// Original, reusable vector artwork. SVG units share one garden coordinate system.
export function PlantDrawing({ kind, stage = 4 }: {
    kind: PlantKind;
    stage?: number;
}) {
    if (stage === 0)
        return <G><Ellipse cy={0} rx={17} ry={6} fill="#b5946b"/><Path d="M-2-4Q-11-18 2-21Q12-11 2-4" fill="#8e6e49"/></G>;
    if (stage === 1)
        return <G><Path d="M0 0V-29" stroke="#55933d" strokeWidth={4}/><Path d="M0-13Q-31-15-22-34Q-5-37 0-13M0-24Q20-48 29-31Q24-13 0-24" fill="#8bc961"/></G>;
    if (!['sunflower', 'tulip', 'rose', 'apple', 'cherry'].includes(kind))
        return <MorePlant kind={kind} stage={stage}/>;
    const tree = kind === 'apple' || kind === 'cherry';
    if (tree && stage === 2)
        return <G><Path d="M0 0L0-56M0-20L-17-36M0-33L14-46" fill="none" stroke="#a7825c" strokeWidth={5} strokeLinecap="round"/><Path d="M-17-36Q-42-33-31-54Q-9-56-17-36M14-46Q35-64 36-42Q24-30 14-46M0-53Q-14-73 4-77Q20-64 0-53" fill="#8bc961" stroke="#55933d" strokeWidth={1.5}/></G>;
    if (tree && stage === 3)
        return <G><Path d="M-4 0L-3-85H4L6 0M0-34L-23-57M0-48L25-69" fill="#a7825c" stroke="#a7825c" strokeWidth={4} strokeLinecap="round"/><Path d="M-25-50Q-49-53-38-76Q-43-92-17-95Q-4-113 13-99Q38-105 38-82Q54-61 29-53Q13-41 0-53Q-12-44-25-50" fill={kind === 'cherry' ? '#a1cd70' : '#82bd56'} stroke="#55933d" strokeWidth={2}/></G>;
    const scale = stage === 2 ? .55 : stage === 3 ? .8 : 1;
    return <G transform={`scale(${scale})`}>{tree ? <G><Path d="M-7 0L-6-82H7L9 0Z" fill="#a7825c"/><Path d="M0-26L-23-51M0-44L28-64" stroke="#a7825c" strokeWidth={7} strokeLinecap="round"/><Path d="M-44-56Q-67-68-47-91Q-57-121-22-121Q-5-147 20-127Q49-135 51-106Q74-82 47-65Q24-46 0-60Q-25-44-44-56" fill={kind === 'cherry' ? '#f5a9b6' : '#76b94f'} stroke={kind === 'cherry' ? '#c9758d' : '#497c32'} strokeWidth={2}/>{stage === 4 && (kind === 'apple' ? <G fill="#ed7556"><Circle cx={-26} cy={-91} r={7}/><Circle cx={26} cy={-102} r={7}/><Circle cx={9} cy={-69} r={7}/></G> : <G fill="#fff0dd"><Circle cx={-25} cy={-101} r={7}/><Circle cx={25} cy={-96} r={7}/><Circle cx={0} cy={-121} r={7}/><Circle cx={9} cy={-70} r={7}/></G>)}</G> : <G><Path d="M0 0L1-65" stroke="#55933d" strokeWidth={4}/><Path d="M0-15Q-34-13-25-38Q-5-43 0-15M0-34Q27-57 33-35Q25-20 0-34" fill="#82bd56"/>{kind === 'sunflower' ? <G fill="#ffcf48">{Array.from({ length: 9 }, (_, i) => <Ellipse key={i} cx={0} cy={-84} rx={7} ry={15} transform={`rotate(${i * 40} 0 -65)`}/>)}<Circle cy={-65} r={12} fill="#93663b"/><Circle cx={-3} cy={-69} r={3} fill="#c69552"/></G> : kind === 'tulip' ? <Path d="M0-53Q-23-57-19-86L-7-78L0-92L9-78L21-86Q23-57 0-53" fill="#f68faa" stroke="#b9677f" strokeWidth={2}/> : <G fill="#ed7995" stroke="#b5526f" strokeWidth={2}><Circle cy={-67} r={20}/><Path d="M-15-71Q5-90 15-66Q7-51-6-58Q-19-68 0-77Q13-74 3-65" fill="none"/></G>}</G>}</G>;
}
export function PlantArt({ kind = 'sunflower', stage = 4, size = 96 }: {
    kind?: PlantKind;
    stage?: number;
    size?: number;
}) { return <Svg width={size} height={size} viewBox="-78 -156 156 170"><Ellipse cy={1} rx={43} ry={8} fill="#d8d7bb" opacity={.4}/><PlantDrawing kind={kind} stage={stage}/></Svg>; }
