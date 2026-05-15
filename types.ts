/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
export enum BuildingType {
  None = 'None',
  Road = 'Road',
  Residential = 'Residential',
  EcoPower = 'EcoPower',
  CommunityCenter = 'CommunityCenter',
  UrbanFarm = 'UrbanFarm',
  InclusivePlayground = 'InclusivePlayground',
  PublicLibrary = 'PublicLibrary',
  Office = 'Office',
  ShoppingMall = 'ShoppingMall',
  SellingPlace = 'SellingPlace',
  School = 'School',
  QuizCenter = 'QuizCenter',
  TrafficLight = 'TrafficLight',
  PoliceStation = 'PoliceStation',
  Hospital = 'Hospital',
  MegaForest = 'MegaForest',
  GrandWaterfall = 'GrandWaterfall',
  AncientTemple = 'AncientTemple',
  SignalSender = 'SignalSender',
  SwimmingPool = 'SwimmingPool',
  RiverPier = 'RiverPier',
  CityZoo = 'CityZoo',
  Hotel = 'Hotel',
  Villa = 'Villa',
  HighSpeedway = 'HighSpeedway',
  ImmersedPark = 'ImmersedPark',
  MultiPart = 'MultiPart', 
  NetherPortal = 'NetherPortal',
  LavaWaterfall = 'LavaWaterfall',
  CrimsonForest = 'CrimsonForest',
  NetherFortress = 'NetherFortress',
  BastionBridge = 'BastionBridge',
  BastionStables = 'BastionStables',
  BastionHousing = 'BastionHousing',
  BastionTreasure = 'BastionTreasure',
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  reward: number;
}

export interface CitizenCall {
  id: string;
  callerName: string;
  scenario: string;
  community: 'LGBTQ+' | 'Low-Income' | 'Youth' | 'Elderly' | 'Nether Hostile';
  resolved: boolean;
  history: { role: 'citizen' | 'player', text: string }[];
}

export interface BuildingConfig {
  type: BuildingType;
  cost: number;
  name: string;
  description: string;
  color: string; // Main color for 3D material
  popGen: number; // Population generation per tick
  incomeGen: number; // Money generation per tick
  impact?: {
    sustainability?: number;
    equity?: number;
    wellbeing?: number;
  };
}

export interface TileData {
  x: number;
  y: number;
  buildingType: BuildingType;
  // Suggested by AI for visual variety later
  variant?: number;
  rootX?: number; // for multi-tile structures
  rootY?: number;
}

export type Grid = TileData[][];

export enum Dimension {
  Overworld = 'Overworld',
  Nether = 'Nether',
}

export enum GameMode {
  Main = 'Main',
  Menu = 'Menu',
  Event = 'Event',
  FirstPerson = 'FirstPerson',
  Spectator = 'Spectator',
  GameOver = 'GameOver',
}

export type ResourceType = 'Wood' | 'Stone' | 'Metal' | 'Glass' | 'Fabric';

export interface CraftingRecipe {
  result: BuildingType;
  ingredients: { resource: ResourceType, amount: number }[];
  description: string;
}

export interface CityStats {
  money: number;
  population: number;
  day: number;
  sustainability: number; // 0-100
  equity: number; // 0-100
  wellbeing: number; // 0-100
  inventory: Record<ResourceType, number>;
}

export interface AIGoal {
  description: string;
  targetType: 'population' | 'money' | 'building_count' | 'sustainability' | 'equity' | 'wellbeing';
  targetValue: number;
  buildingType?: BuildingType; // If target is building_count
  reward: number;
  completed: boolean;
}

export interface NewsItem {
  id: string;
  text: string;
  type: 'positive' | 'negative' | 'neutral' | 'sel' | 'announcement';
}