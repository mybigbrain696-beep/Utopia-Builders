/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { BuildingConfig, BuildingType, CraftingRecipe, ResourceType } from './types';

// Map Settings
export const INITIAL_GRID_SIZE = 15;

// Game Settings
export const TICK_RATE_MS = 5000; 
export const INITIAL_MONEY = 1500;

export function getBuildingDimensions(type: BuildingType): { width: number, height: number } {
  switch (type) {
    case BuildingType.MegaForest:
    case BuildingType.GrandWaterfall:
      return { width: 2, height: 3 };
    case BuildingType.SwimmingPool:
      return { width: 2, height: 3 };
    case BuildingType.AncientTemple:
      return { width: 2, height: 2 };
    case BuildingType.HighSpeedway:
      return { width: 1, height: 1 };
    case BuildingType.ImmersedPark:
      return { width: 5, height: 5 };
    case BuildingType.CityZoo:
      return { width: 5, height: 6 };
    case BuildingType.Hotel:
      return { width: 3, height: 3 };
    case BuildingType.Villa:
      return { width: 2, height: 2 };
    case BuildingType.NetherPortal:
      return { width: 3, height: 1 };
    case BuildingType.LavaWaterfall:
      return { width: 2, height: 3 };
    case BuildingType.CrimsonForest:
      return { width: 2, height: 2 };
    case BuildingType.NetherFortress:
      return { width: 3, height: 3 };
    case BuildingType.BastionBridge:
      return { width: 5, height: 2 };
    case BuildingType.BastionStables:
      return { width: 4, height: 4 };
    case BuildingType.BastionHousing:
      return { width: 3, height: 5 };
    case BuildingType.BastionTreasure:
      return { width: 4, height: 5 };
    default:
      return { width: 1, height: 1 };
  }
}

export const BUILDINGS: Record<BuildingType, BuildingConfig> = {
  [BuildingType.None]: {
    type: BuildingType.None,
    cost: 0,
    name: 'Bulldoze',
    description: 'Clear a tile',
    color: '#ef4444',
    popGen: 0,
    incomeGen: 0,
  },
  [BuildingType.Road]: {
    type: BuildingType.Road,
    cost: 10,
    name: 'Green Path',
    description: 'Permeable road surface.',
    color: '#475569', 
    popGen: 0,
    incomeGen: 0,
    impact: { sustainability: 1 }
  },
  [BuildingType.Residential]: {
    type: BuildingType.Residential,
    cost: 120,
    name: 'Eco-Housing',
    description: '+1.6 Pop/day. High comfort.',
    color: '#e2e8f0', 
    popGen: 0.2, // Reduced from 1.6
    incomeGen: 0,
    impact: { wellbeing: 2, sustainability: 1 }
  },
  [BuildingType.EcoPower]: {
    type: BuildingType.EcoPower,
    cost: 250,
    name: 'Wind/Solar',
    description: 'Clean energy.',
    color: '#38bdf8', 
    popGen: 0,
    incomeGen: 0, // Manual/Service based now
    impact: { sustainability: 10 }
  },
  [BuildingType.CommunityCenter]: {
    type: BuildingType.CommunityCenter,
    cost: 200,
    name: 'Community Center',
    description: 'Reduces loneliness.',
    color: '#f472b6', 
    popGen: 0,
    incomeGen: 0,
    impact: { equity: 8, wellbeing: 5 }
  },
  [BuildingType.UrbanFarm]: {
    type: BuildingType.UrbanFarm,
    cost: 150,
    name: 'Urban Farm',
    description: 'Local food source.',
    color: '#4ade80', 
    popGen: 0.05, // Reduced from 0.4
    incomeGen: 0, // Output sold manually?
    impact: { sustainability: 5, wellbeing: 3 }
  },
  [BuildingType.InclusivePlayground]: {
    type: BuildingType.InclusivePlayground,
    cost: 100,
    name: 'Inclusive Play',
    description: 'For all abilities.',
    color: '#fbbf24', 
    popGen: 0,
    incomeGen: 0,
    impact: { equity: 10, wellbeing: 2 }
  },
  [BuildingType.PublicLibrary]: {
    type: BuildingType.PublicLibrary,
    cost: 300,
    name: 'Public Library',
    description: 'Lifelong learning.',
    color: '#818cf8', 
    popGen: 0,
    incomeGen: 0,
    impact: { equity: 5, wellbeing: 8 }
  },
  [BuildingType.Office]: {
    type: BuildingType.Office,
    cost: 400,
    name: 'Green Office',
    description: 'Fair wage jobs.',
    color: '#94a3b8', 
    popGen: 0,
    incomeGen: 0,
    impact: { equity: 2, sustainability: 2 }
  },
  [BuildingType.ShoppingMall]: {
    type: BuildingType.ShoppingMall,
    cost: 600,
    name: 'Ethical Mall',
    description: 'Buy community upgrades.',
    color: '#c084fc',
    popGen: 0,
    incomeGen: 0,
    impact: { wellbeing: 4, equity: -2 } // Malls have tradeoffs
  },
  [BuildingType.SellingPlace]: {
    type: BuildingType.SellingPlace,
    cost: 200,
    name: 'Trading Post',
    description: 'Sell city resources for cash.',
    color: '#facc15',
    popGen: 0,
    incomeGen: 0,
    impact: { equity: 5 }
  },
  [BuildingType.School]: {
    type: BuildingType.School,
    cost: 350,
    name: 'Eco-School',
    description: 'Educating for the future.',
    color: '#fb7185',
    popGen: 0,
    incomeGen: 0,
    impact: { equity: 5, wellbeing: 5, sustainability: 2 }
  },
  [BuildingType.QuizCenter]: {
    type: BuildingType.QuizCenter,
    cost: 300,
    name: 'Knowledge Hub',
    description: 'Answer questions to earn rewards.',
    color: '#2dd4bf',
    popGen: 0,
    incomeGen: 0,
    impact: { wellbeing: 2 }
  },
  [BuildingType.TrafficLight]: {
    type: BuildingType.TrafficLight,
    cost: 50,
    name: 'Auto-Traffic Signal',
    description: 'Optimizes flow and safety.',
    color: '#64748b',
    popGen: 0,
    incomeGen: 0,
    impact: { sustainability: 2, wellbeing: 1 }
  },
  [BuildingType.PoliceStation]: {
    type: BuildingType.PoliceStation,
    cost: 400,
    name: 'Peace Office',
    description: 'Ensures community safety and trust.',
    color: '#1e3a8a',
    popGen: 0,
    incomeGen: 0,
    impact: { wellbeing: 5, equity: 3 }
  },
  [BuildingType.Hospital]: {
    type: BuildingType.Hospital,
    cost: 500,
    name: 'Utopia Wellness',
    description: 'Free healthcare for all.',
    color: '#ef4444',
    popGen: 0.1,
    incomeGen: 0,
    impact: { wellbeing: 15, equity: 10 }
  },
  [BuildingType.MegaForest]: {
    type: BuildingType.MegaForest,
    cost: 800,
    name: 'Ancient Forest',
    description: 'A massive 2x3 block of pristine nature. Attracts tourists.',
    color: '#064e3b',
    popGen: 0,
    incomeGen: 0,
    impact: { sustainability: 20, wellbeing: 15 }
  },
  [BuildingType.GrandWaterfall]: {
    type: BuildingType.GrandWaterfall,
    cost: 1200,
    name: 'Grand Waterfall',
    description: 'A towering natural waterfall stretching 2x3 blocks.',
    color: '#0284c7',
    popGen: 0,
    incomeGen: 0,
    impact: { sustainability: 15, wellbeing: 20 }
  },
  [BuildingType.AncientTemple]: {
    type: BuildingType.AncientTemple,
    cost: 1500,
    name: 'Ancient Temple',
    description: 'A 2x2 spiritual sanctuary.',
    color: '#fbbf24',
    popGen: 0,
    incomeGen: 0,
    impact: { wellbeing: 25, equity: 10 }
  },
  [BuildingType.SwimmingPool]: {
    type: BuildingType.SwimmingPool,
    cost: 700,
    name: 'Public Pool',
    description: 'A 2x3 swimming pool for recreation.',
    color: '#38bdf8',
    popGen: 0,
    incomeGen: 0,
    impact: { wellbeing: 15 }
  },
  [BuildingType.SignalSender]: {
    type: BuildingType.SignalSender,
    cost: 2500,
    name: 'Signal Sender',
    description: 'A grand communication tower sending waves.',
    color: '#94a3b8',
    popGen: 0,
    incomeGen: 0,
    impact: { equity: 20 }
  },
  [BuildingType.RiverPier]: {
    type: BuildingType.RiverPier,
    cost: 500,
    name: 'River Pier',
    description: 'A constructed pier separating a river section.',
    color: '#78350f',
    popGen: 0,
    incomeGen: 0,
    impact: { sustainability: 10, wellbeing: 5 }
  },
  [BuildingType.CityZoo]: {
    type: BuildingType.CityZoo,
    cost: 4000,
    name: 'City Zoo',
    description: 'A massive 5x6 animal conservation park.',
    color: '#65a30d',
    popGen: 0,
    incomeGen: 0,
    impact: { sustainability: 10, wellbeing: 30, equity: 5 }
  },
  [BuildingType.Hotel]: {
    type: BuildingType.Hotel,
    cost: 3500,
    name: 'Luxury Hotel',
    description: 'A 3x3 grand hotel for tourists and visitors.',
    color: '#8b5cf6',
    popGen: 10,
    incomeGen: 50,
    impact: { wellbeing: 20, equity: -5 }
  },
  [BuildingType.Villa]: {
    type: BuildingType.Villa,
    cost: 1200,
    name: 'Private Villa',
    description: 'A 2x2 luxury home.',
    color: '#f43f5e',
    popGen: 4,
    incomeGen: 10,
    impact: { wellbeing: 10, equity: -10 }
  },
  [BuildingType.HighSpeedway]: {
    type: BuildingType.HighSpeedway,
    cost: 250,
    name: 'High Speedway',
    description: 'An elevated speedway for rapid transit. Auto-connects to form highways and crossroads.',
    color: '#52525b',
    popGen: 0,
    incomeGen: 0,
    impact: { sustainability: -5, wellbeing: 10, equity: 10 }
  },
  [BuildingType.ImmersedPark]: {
    type: BuildingType.ImmersedPark,
    cost: 3000,
    name: 'Immersed Park',
    description: 'A massive 5x5 immersive park with a flowing river and bridges.',
    color: '#10b981',
    popGen: 0,
    incomeGen: 0,
    impact: { sustainability: 30, wellbeing: 35 }
  },
  [BuildingType.NetherPortal]: {
    type: BuildingType.NetherPortal,
    cost: 500,
    name: 'Nether Portal',
    description: 'A shimmering gateway. Click it in Architect mode or walk through in First Person mode.',
    color: '#7e22ce',
    popGen: 0,
    incomeGen: 0,
  },
  [BuildingType.LavaWaterfall]: {
    type: BuildingType.LavaWaterfall,
    cost: 1000,
    name: 'Lava Waterfall',
    description: 'A scorching flow of molten rock.',
    color: '#ea580c',
    popGen: 0,
    incomeGen: 0,
  },
  [BuildingType.CrimsonForest]: {
    type: BuildingType.CrimsonForest,
    cost: 500,
    name: 'Crimson Forest',
    description: 'A dense, red-hued fungal forest.',
    color: '#991b1b',
    popGen: 0,
    incomeGen: 0,
  },
  [BuildingType.NetherFortress]: {
    type: BuildingType.NetherFortress,
    cost: 2000,
    name: 'Nether Fortress',
    description: 'An imposing dark-red brick fortress.',
    color: '#450a0a',
    popGen: 5,
    incomeGen: 20,
  },
  [BuildingType.BastionBridge]: {
    type: BuildingType.BastionBridge,
    cost: 8000,
    name: 'Bastion Bridge',
    description: 'A massive blackstone bridge guard.',
    color: '#1c1917',
    popGen: 0,
    incomeGen: 50,
  },
  [BuildingType.BastionStables]: {
    type: BuildingType.BastionStables,
    cost: 12000,
    name: 'Hoglin Stables',
    description: 'Large enclosures for breeding hoglins.',
    color: '#292524',
    popGen: 10,
    incomeGen: 30,
  },
  [BuildingType.BastionHousing]: {
    type: BuildingType.BastionHousing,
    cost: 15000,
    name: 'Housing Units',
    description: 'High-rise residential units for piglins.',
    color: '#44403c',
    popGen: 50,
    incomeGen: -10,
  },
  [BuildingType.BastionTreasure]: {
    type: BuildingType.BastionTreasure,
    cost: 25000,
    name: 'Treasure Room',
    description: 'The heart of the bastion, filled with riches.',
    color: '#78350f',
    popGen: 2,
    incomeGen: 200,
  },
  [BuildingType.MultiPart]: {
    type: BuildingType.MultiPart,
    cost: 0,
    name: 'Structure Part',
    description: 'Part of a larger structure.',
    color: 'transparent',
    popGen: 0,
    incomeGen: 0,
  },
};

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    result: BuildingType.EcoPower,
    ingredients: [
      { resource: 'Metal', amount: 5 },
      { resource: 'Glass', amount: 3 }
    ],
    description: 'Advanced renewable energy requires high-tech components.'
  },
  {
    result: BuildingType.UrbanFarm,
    ingredients: [
      { resource: 'Wood', amount: 10 },
      { resource: 'Stone', amount: 5 }
    ],
    description: 'Raised beds and irrigation paths.'
  },
  {
    result: BuildingType.Residential,
    ingredients: [
      { resource: 'Wood', amount: 15 },
      { resource: 'Stone', amount: 10 },
      { resource: 'Glass', amount: 2 }
    ],
    description: 'Modular housing for the citizens.'
  },
  {
    result: BuildingType.EcoPower,
    ingredients: [
      { resource: 'Metal', amount: 10 },
      { resource: 'Glass', amount: 5 }
    ],
    description: 'Industrial scale clean energy.'
  }
];

export const MARKET_ITEMS = {
  buy: [
    { name: 'Wood Bundle', resource: 'Wood', amount: 10, cost: 50 },
    { name: 'Stone Crate', resource: 'Stone', amount: 10, cost: 80 },
    { name: 'Metal Ingot', resource: 'Metal', amount: 5, cost: 150 },
    { name: 'Glass Sheet', resource: 'Glass', amount: 5, cost: 120 },
    { name: 'Fabric Bolt', resource: 'Fabric', amount: 5, cost: 100 },
  ],
  sell: [
    { name: 'Surplus Crops', type: 'Organic Produce', amount: 120, icon: '🥕', requiredResource: 'Wood', requiredAmount: 2 }, // Representing crates/packaging
    { name: 'Recycled Glass', type: 'Glass', amount: 40, icon: '♻️', requiredResource: 'Glass', requiredAmount: 1 },
    { name: 'Scrap Metal', type: 'Metal', amount: 60, icon: '⛓️', requiredResource: 'Metal', requiredAmount: 1 },
    { name: 'Compost Bag', type: 'Fertilizer', amount: 30, icon: '🪱', requiredResource: 'Wood', requiredAmount: 1 },
    { name: 'Solar Cells', type: 'Tech', amount: 250, icon: '☀️', requiredResource: 'Metal', requiredAmount: 2 },
  ]
};
