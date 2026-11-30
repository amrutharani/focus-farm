import React from 'react';
import { Tabs } from 'expo-router';
import { Icon, palette } from '../../src/components/ui';
import { useFarm } from '../../src/state/useFarm';
export default function TabLayout() {
    const running = useFarm(s => s.snapshot?.session?.status === 'running');
    return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: palette.rose, tabBarInactiveTintColor: '#9b9386', tabBarStyle: { backgroundColor: palette.white, borderTopColor: palette.line }, tabBarLabelStyle: { fontSize: 10, fontWeight: '600' }, sceneStyle: { backgroundColor: palette.cream } }}>
 <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ focused }) => <Icon name="clock" color={focused ? palette.rose : palette.muted}/> }}/>
 <Tabs.Screen name="garden" options={{ title: 'Garden', tabBarIcon: ({ focused }) => <Icon name="garden" color={focused ? palette.rose : palette.muted}/> }}/>
 <Tabs.Screen name="cat" options={{ title: 'My Pets', tabBarIcon: ({ focused }) => <Icon name="cat" color={focused ? palette.rose : palette.muted}/> }} listeners={{ tabPress: e => {
                if (running) {
                    e.preventDefault();
                    useFarm.setState({ notice: 'Your pets are safe. Finish or pause focus to visit.' });
                }
            } }}/>
 <Tabs.Screen name="shop" options={{ title: 'Shop', tabBarIcon: ({ focused }) => <Icon name="shop" color={focused ? palette.rose : palette.muted}/> }} listeners={{ tabPress: e => {
                if (running) {
                    e.preventDefault();
                    useFarm.setState({ notice: 'The shop can wait. Finish or pause your focus first.' });
                }
            } }}/>
 <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ focused }) => <Icon name="profile" color={focused ? palette.rose : palette.muted}/> }}/>
 </Tabs>;
}
