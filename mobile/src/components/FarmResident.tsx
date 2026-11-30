import React, { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { feedingPose, friendship } from '../domain/ambience';
import type { FarmPet } from '../domain/rules';
import { FarmAnimal } from './FarmAnimals';
export function FarmResident({ pet, neighbors, frame, size, moving, now, fedAt, bowl, petted, onPress }: {
    pet: FarmPet;
    neighbors: FarmPet[];
    frame: {
        width: number;
        height: number;
    };
    size: number;
    moving: boolean;
    now: number;
    fedAt?: number;
    bowl: boolean;
    petted: boolean;
    onPress: () => void;
}) {
    const plan = friendship(pet, neighbors, now), feeding = feedingPose(fedAt, now);
    const index = neighbors.filter(p => p.species === pet.species).findIndex(p => p.id === pet.id);
    const baseX = pet.species === 'dog' ? .1 + index * .26 : pet.appearance === 'miso' ? .05 : .07 + index * .1;
    const baseY = pet.species === 'dog' ? .55 + index * .1 : pet.appearance === 'miso' ? .62 : .73 + index * .025;
    const targetX = plan.pose === 'snuggle' ? .17 + (plan.groupIndex ?? 0) * .15 : plan.pose === 'play' ? .12 + index * .2 : baseX;
    const targetY = plan.pose === 'snuggle' ? .7 : plan.pose === 'play' ? .66 + (pet.species === 'dog' ? -.08 : 0) : baseY;
    const x = useSharedValue(frame.width * baseX), y = useSharedValue(frame.height * baseY);
    useEffect(() => { if (feeding)
        return; x.value = withTiming(frame.width * targetX, { duration: moving ? 1800 : 0 }); y.value = withTiming(frame.height * targetY, { duration: moving ? 1800 : 0 }); }, [feeding, frame.width, frame.height, targetX, targetY, moving, x, y]);
    const position = useAnimatedStyle(() => ({ position: 'absolute', left: x.value, top: y.value }));
    const action = feeding === 'wake' ? 'Waking up for dinner.' : feeding === 'eat' ? `Eating happily ${bowl ? 'from the ceramic bowl' : 'from food on the ground'}.` : plan.action;
    return <Animated.View style={position}><FarmAnimal kind={pet.appearance} displayName={pet.name} action={action} pose={feeding ?? plan.pose} roamWidth={Math.max(0, frame.width * (pet.species === 'dog' ? .5 - index * .18 : .5 - index * .1) - size * .2)} roamHeight={frame.height * .08} bowl={bowl} petted={petted} size={pet.species === 'dog' ? size * 1.1 : size} moving={moving} onPress={onPress}/></Animated.View>;
}
