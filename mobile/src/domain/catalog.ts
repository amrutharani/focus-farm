export type PlantKind = 'sunflower' | 'tulip' | 'rose' | 'apple' | 'cherry' | 'orange' | 'lemon' | 'pear' | 'peach' | 'mango' | 'coconut' | 'carrot' | 'pumpkin' | 'tomato' | 'strawberry' | 'lavender' | 'daisy' | 'hibiscus';
export type Category = 'Plants' | 'Pet Essentials' | 'Decorations' | 'Premium';
export interface ShopItem {
    id: string;
    name: string;
    category: Category;
    price: number;
    minutes: number;
    days: number;
    kind: 'plant' | 'food' | 'accessory' | 'decoration' | 'preview';
    plant?: PlantKind;
    growth?: number;
    description: string;
}
export const PLANT_GROWTH_MINUTES = 25;
export const PETS = { maxCats: 3, maxDogs: 2, catPrice: 150, dogPrice: 200, starterFood: 3 } as const;
export const CARE = { dailyFoodCost: 20, starterServings: 3, vetCost: 100, hungryDay: 1, unhappyDay: 2, sickDay: 3, activeMinutes: 60, kittenMinutes: 60 } as const;
export const CATALOG: ShopItem[] = [
    { id: 'sunflower', name: 'Sunflower', category: 'Plants', price: 50, minutes: 0, days: 0, kind: 'plant', plant: 'sunflower', growth: PLANT_GROWTH_MINUTES, description: 'A little sunshine. Grows in 25 focus minutes.' },
    { id: 'tulip', name: 'Tulip', category: 'Plants', price: 100, minutes: 120, days: 0, kind: 'plant', plant: 'tulip', growth: PLANT_GROWTH_MINUTES, description: 'Pink petals for your garden. Grows in 25 focus minutes.' },
    { id: 'rose', name: 'Rose', category: 'Plants', price: 300, minutes: 300, days: 0, kind: 'plant', plant: 'rose', growth: PLANT_GROWTH_MINUTES, description: 'A warm blush bloom. Grows in 25 focus minutes.' },
    { id: 'apple', name: 'Apple tree', category: 'Plants', price: 150, minutes: 0, days: 0, kind: 'plant', plant: 'apple', growth: PLANT_GROWTH_MINUTES, description: 'One tree to keep. Grows in 25 focus minutes.' },
    { id: 'orange', name: 'Orange tree', category: 'Plants', price: 180, minutes: 150, days: 0, kind: 'plant', plant: 'orange', growth: PLANT_GROWTH_MINUTES, description: 'Grows in 25 focus minutes. Unlock once, grow again for free.' },
    { id: 'peach', name: 'Peach tree', category: 'Plants', price: 250, minutes: 250, days: 0, kind: 'plant', plant: 'peach', growth: PLANT_GROWTH_MINUTES, description: 'Grows in 25 focus minutes. Unlock once, grow again for free.' },
    { id: 'mango', name: 'Mango tree', category: 'Plants', price: 350, minutes: 400, days: 0, kind: 'plant', plant: 'mango', growth: PLANT_GROWTH_MINUTES, description: 'Grows in 25 focus minutes. Unlock once, grow again for free.' },
    { id: 'carrot', name: 'Carrot patch', category: 'Plants', price: 50, minutes: 0, days: 0, kind: 'plant', plant: 'carrot', growth: PLANT_GROWTH_MINUTES, description: 'Grows in 25 focus minutes. Unlock once, grow again for free.' },
    { id: 'pumpkin', name: 'Pumpkin patch', category: 'Plants', price: 120, minutes: 100, days: 0, kind: 'plant', plant: 'pumpkin', growth: PLANT_GROWTH_MINUTES, description: 'Grows in 25 focus minutes. Unlock once, grow again for free.' },
    { id: 'tomato', name: 'Tomato plant', category: 'Plants', price: 80, minutes: 60, days: 0, kind: 'plant', plant: 'tomato', growth: PLANT_GROWTH_MINUTES, description: 'Grows in 25 focus minutes. Unlock once, grow again for free.' },
    { id: 'food', name: 'Daily cat food', category: 'Pet Essentials', price: 20, minutes: 0, days: 0, kind: 'food', description: 'One daily serving. Safe to save for later.' },
    { id: 'dog-food', name: 'Daily dog food', category: 'Pet Essentials', price: 20, minutes: 0, days: 0, kind: 'food', description: 'One daily serving for your dog. Separate from cat food.' },
    { id: 'bowl', name: 'Ceramic bowl', category: 'Pet Essentials', price: 40, minutes: 60, days: 0, kind: 'accessory', description: 'A cream bowl with a little fish motif.' },
    { id: 'toy', name: 'Yarn toy', category: 'Pet Essentials', price: 60, minutes: 60, days: 0, kind: 'accessory', description: 'Something to pounce on between naps.' },
    { id: 'bed', name: 'Cushion bed', category: 'Pet Essentials', price: 120, minutes: 60, days: 0, kind: 'accessory', description: 'A soft place to curl up.' },
    { id: 'dog-house', name: 'Dog house', category: 'Pet Essentials', price: 400, minutes: 300, days: 0, kind: 'decoration', description: 'A sunny little home for the dogs on one land.' },
    { id: 'cottage', name: 'Meadow cottage', category: 'Decorations', price: 500, minutes: 0, days: 0, kind: 'decoration', description: 'An optional warm little home for one new land. Your first cottage is free.' },
    { id: 'lantern', name: 'Garden lantern', category: 'Decorations', price: 80, minutes: 0, days: 0, kind: 'decoration', description: 'Warm light beside the cottage.' },
    { id: 'bench', name: 'Wooden bench', category: 'Decorations', price: 150, minutes: 120, days: 0, kind: 'decoration', description: 'A quiet seat among your plants.' },
    { id: 'kitten-two', name: 'Seasonal cat outfit', category: 'Premium', price: 500, minutes: 0, days: 5, kind: 'preview', description: 'Coming later. A preview, not a purchase.' },
    { id: 'luxury-house', name: 'Luxury cat house', category: 'Pet Essentials', price: 2000, minutes: 1800, days: 0, kind: 'decoration', description: 'A grand pink home for the cats on one land.' },
    { id: 'seasonal', name: 'Seasonal garden set', category: 'Premium', price: 0, minutes: 0, days: 0, kind: 'preview', description: 'Cosmetic preview. No real-money payments in this version.' }
];
// Retained only to display gardens and sessions saved by earlier app versions.
export const RETIRED_PLANTS: ShopItem[] = [
    { id: 'cherry', name: 'Cherry blossom', category: 'Plants', price: 1000, minutes: 900, days: 0, kind: 'plant', plant: 'cherry', growth: PLANT_GROWTH_MINUTES, description: 'A cloud of spring blossoms. Grows in 25 focus minutes.' },
    { id: 'lemon', name: 'Lemon tree', category: 'Plants', price: 180, minutes: 150, days: 0, kind: 'plant', plant: 'lemon', growth: PLANT_GROWTH_MINUTES, description: 'Grows in 25 focus minutes. Unlock once, grow again for free.' },
    { id: 'pear', name: 'Pear tree', category: 'Plants', price: 200, minutes: 200, days: 0, kind: 'plant', plant: 'pear', growth: PLANT_GROWTH_MINUTES, description: 'Grows in 25 focus minutes. Unlock once, grow again for free.' },
    { id: 'coconut', name: 'Coconut palm', category: 'Plants', price: 450, minutes: 600, days: 0, kind: 'plant', plant: 'coconut', growth: PLANT_GROWTH_MINUTES, description: 'Grows in 25 focus minutes. Unlock once, grow again for free.' },
    { id: 'strawberry', name: 'Strawberry patch', category: 'Plants', price: 100, minutes: 90, days: 0, kind: 'plant', plant: 'strawberry', growth: PLANT_GROWTH_MINUTES, description: 'Grows in 25 focus minutes. Unlock once, grow again for free.' },
    { id: 'lavender', name: 'Lavender', category: 'Plants', price: 150, minutes: 180, days: 0, kind: 'plant', plant: 'lavender', growth: PLANT_GROWTH_MINUTES, description: 'Grows in 25 focus minutes. Unlock once, grow again for free.' },
    { id: 'daisy', name: 'Daisy', category: 'Plants', price: 60, minutes: 25, days: 0, kind: 'plant', plant: 'daisy', growth: PLANT_GROWTH_MINUTES, description: 'Grows in 25 focus minutes. Unlock once, grow again for free.' },
    { id: 'hibiscus', name: 'Hibiscus', category: 'Plants', price: 200, minutes: 240, days: 0, kind: 'plant', plant: 'hibiscus', growth: PLANT_GROWTH_MINUTES, description: 'Grows in 25 focus minutes. Unlock once, grow again for free.' },
];
export const itemById = (id: string) => CATALOG.find(i => i.id === id) ?? RETIRED_PLANTS.find(i => i.id === id);
export const AREA_ITEMS: string[] = ['cottage', 'luxury-house', 'dog-house'];
export type PlantGroup = 'All' | 'Fruit trees' | 'Vegetables' | 'Flowers';
export function plantGroup(id: string): PlantGroup {
    if (['apple', 'orange', 'peach', 'mango'].includes(id))
        return 'Fruit trees';
    if (['carrot', 'pumpkin', 'tomato'].includes(id))
        return 'Vegetables';
    return 'Flowers';
}
