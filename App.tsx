/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Grid, TileData, BuildingType, CityStats, AIGoal, NewsItem, GameMode, ResourceType, CraftingRecipe, Dimension } from './types';
import { INITIAL_GRID_SIZE, BUILDINGS, TICK_RATE_MS, INITIAL_MONEY, CRAFTING_RECIPES, MARKET_ITEMS, getBuildingDimensions } from './constants';
import IsoMap from './components/IsoMap';
import UIOverlay from './components/UIOverlay';
import StartScreen from './components/StartScreen';
import { generateCityGoal, generateNewsEvent, generateCitizenCall, getCitizenResponse, generateQuizQuestion, generateCommunityPulse } from './services/geminiService';
import { CitizenCall, QuizQuestion } from './types';

// Initialize empty grid with island shape generation for 3D visual interest
const createInitialGrid = (size: number, isNether: boolean = false): Grid => {
  const grid: Grid = [];
  for (let y = 0; y < size; y++) {
    const row: TileData[] = [];
    for (let x = 0; x < size; x++) {
      row.push({ x, y, buildingType: BuildingType.None });
    }
    grid.push(row);
  }

  if (isNether) {
    // Seed some Nether structures
    const structures = [BuildingType.CrimsonForest, BuildingType.NetherFortress];
    
    for (let i = 0; i < 8; i++) {
        const type = structures[Math.floor(Math.random() * structures.length)];
        const rx = Math.floor(Math.random() * (size - 6)) + 3;
        const ry = Math.floor(Math.random() * (size - 6)) + 3;
        
        const dims = getBuildingDimensions(type);
        // Basic obstruction check
        let canPlace = true;
        for(let dy=0; dy<dims.height; dy++) {
            for(let dx=0; dx<dims.width; dx++) {
                if(ry+dy < size && rx+dx < size && grid[ry+dy][rx+dx].buildingType !== BuildingType.None) canPlace = false;
            }
        }
        
        if (canPlace) {
            for(let dy=0; dy<dims.height; dy++) {
                for(let dx=0; dx<dims.width; dx++) {
                    if(dx === 0 && dy === 0) grid[ry][rx].buildingType = type;
                    else grid[ry+dy][rx+dx] = { ...grid[ry+dy][rx+dx], buildingType: BuildingType.MultiPart, rootX: rx, rootY: ry };
                }
            }
        }
    }
  }

  return grid;
};

function App() {
  // --- Game State ---
  const [gameStarted, setGameStarted] = useState(false);
  const [gameMode, setGameMode] = useState<GameMode>(GameMode.Main);
  const [spawnPoint, setSpawnPoint] = useState<[number, number, number]>([INITIAL_GRID_SIZE / 2, -0.12, INITIAL_GRID_SIZE / 2]);
  const [isChoosingSpawn, setIsChoosingSpawn] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [dimension, setDimension] = useState<Dimension>(Dimension.Overworld);

  const [overworldGrid, setOverworldGrid] = useState<Grid>(() => createInitialGrid(INITIAL_GRID_SIZE));
  const [netherGrid, setNetherGrid] = useState<Grid>(() => createInitialGrid(INITIAL_GRID_SIZE, true));

  const grid = dimension === Dimension.Overworld ? overworldGrid : netherGrid;
  const setGrid = dimension === Dimension.Overworld ? setOverworldGrid : setNetherGrid;

  const [stats, setStats] = useState<CityStats>({ 
    money: INITIAL_MONEY, 
    population: 0, 
    day: 1,
    sustainability: 50,
    equity: 50,
    wellbeing: 50,
    inventory: { Wood: 5, Stone: 5, Metal: 0, Glass: 0, Fabric: 0 }
  });
  const [selectedTool, setSelectedTool] = useState<BuildingType>(BuildingType.Road);
  
  useEffect(() => {
    if (dimension === Dimension.Nether) {
        // Switch to Nether-appropriate tool if they leave Overworld
        setSelectedTool(BuildingType.CrimsonForest);
    } else if (dimension === Dimension.Overworld && (selectedTool === BuildingType.BastionBridge || selectedTool === BuildingType.BastionStables || selectedTool === BuildingType.BastionHousing || selectedTool === BuildingType.BastionTreasure)) {
        // Switch back to overworld tool if nether-only tool selected
        setSelectedTool(BuildingType.Road);
    }
  }, [dimension]);

  // --- AI State ---
  const [currentGoal, setCurrentGoal] = useState<AIGoal | null>(null);
  const [isGeneratingGoal, setIsGeneratingGoal] = useState(false);
  const [newsFeed, setNewsFeed] = useState<NewsItem[]>([]);
  const [activeCall, setActiveCall] = useState<CitizenCall | null>(null);
  const [isCalibratingCall, setIsCalibratingCall] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<QuizQuestion | null>(null);
  const [activePulse, setActivePulse] = useState<any | null>(null);
  const [celebrationProgress, setCelebrationProgress] = useState(0);
  const [reachedThirtyMilestone, setReachedThirtyMilestone] = useState(false);
  const [gameOverReason, setGameOverReason] = useState<string | null>(null);

  // Refs for accessing state inside intervals without dependencies
  const gridRef = useRef(grid);
  const statsRef = useRef(stats);
  const goalRef = useRef(currentGoal);
  const aiEnabledRef = useRef(aiEnabled);
  const activeCallRef = useRef(activeCall);
  const activePulseRef = useRef(activePulse);
  const milestoneRef = useRef(reachedThirtyMilestone);
  const activeQuizRef = useRef(activeQuiz);
  const gameModeRef = useRef(gameMode);
  const lastCallTimeRef = useRef(0);

  // Sync refs
  useEffect(() => { gridRef.current = grid; }, [grid]);
  useEffect(() => { statsRef.current = stats; }, [stats]);
  useEffect(() => { goalRef.current = currentGoal; }, [currentGoal]);
  useEffect(() => { aiEnabledRef.current = aiEnabled; }, [aiEnabled]);
  useEffect(() => { activeCallRef.current = activeCall; }, [activeCall]);
  useEffect(() => { activePulseRef.current = activePulse; }, [activePulse]);
  useEffect(() => { milestoneRef.current = reachedThirtyMilestone; }, [reachedThirtyMilestone]);
  useEffect(() => { activeQuizRef.current = activeQuiz; }, [activeQuiz]);
  useEffect(() => { gameModeRef.current = gameMode; }, [gameMode]);

  const netherHostility = React.useMemo(() => {
    if (dimension !== Dimension.Nether) return 0;
    return netherGrid.flat().filter(tile => tile.buildingType !== BuildingType.None && tile.buildingType !== BuildingType.MultiPart).length;
  }, [netherGrid, dimension]);

  // Keyboard controls for Menu
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!gameStarted) return;
      
      // Don't toggle menu if user is typing in an input field (chat, etc)
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

      if (e.key.toLowerCase() === 'm' || e.key === 'Escape') {
        setGameMode(prev => prev === GameMode.Menu ? GameMode.Main : GameMode.Menu);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameStarted]);

  // --- AI Logic Wrappers ---

  const addNewsItem = useCallback((item: NewsItem) => {
    setNewsFeed(prev => [...prev.slice(-12), item]); // Keep last few
  }, []);

  const fetchNewGoal = useCallback(async () => {
    if (isGeneratingGoal || !aiEnabledRef.current) return;
    setIsGeneratingGoal(true);
    // Short delay for visual effect
    await new Promise(r => setTimeout(r, 500));
    
    const newGoal = await generateCityGoal(statsRef.current, gridRef.current);
    if (newGoal) {
      setCurrentGoal(newGoal);
    } else {
      // Retry soon if failed, but only if AI still enabled
      if(aiEnabledRef.current) setTimeout(fetchNewGoal, 5000);
    }
    setIsGeneratingGoal(false);
  }, [isGeneratingGoal]); 

  const fetchNews = useCallback(async () => {
    // chance to fetch news per tick
    if (!aiEnabledRef.current || Math.random() > 0.15) return; 
    const news = await generateNewsEvent(statsRef.current, null);
    if (news) addNewsItem(news);
  }, [addNewsItem]);

  const triggerCall = useCallback(async () => {
    // Only trigger calls if: 
    // 1. No active call
    // 2. AI is enabled
    // 3. Minimum population of 10
    // 4. At least 3 minutes have passed since last call
    const now = Date.now();
    const threeMinutesInMs = 3 * 60 * 1000;
    
    if (activeCallRef.current || !aiEnabledRef.current || statsRef.current.population < 10) return;
    if (now - lastCallTimeRef.current < threeMinutesInMs) return;
    
    // Always trigger if bankrupt, otherwise random chance to ensure variety
    const isBankrupt = statsRef.current.money <= 0;
    if (!isBankrupt && Math.random() > 0.5) return;

    const call = await generateCitizenCall(statsRef.current, gridRef.current, dimension);
    if (call) {
      setActiveCall(call);
      lastCallTimeRef.current = now;
    }
  }, [dimension]);

  const triggerPulse = useCallback(async () => {
    // Rare event: 2% chance per tick (slower)
    // Only trigger if population > 10 (citizens exist)
    if (activePulseRef.current || !aiEnabledRef.current || statsRef.current.population < 10 || Math.random() > 0.02) return;
    const pulse = await generateCommunityPulse(statsRef.current);
    if (pulse) setActivePulse(pulse);
  }, []);


  // --- Initial Setup ---
  useEffect(() => {
    if (!gameStarted) return;

    addNewsItem({ id: Date.now().toString(), text: "Utopia online. Monitoring social equity...", type: 'positive' });
    
    if (aiEnabled) {
      fetchNewGoal();
    }
  }, [gameStarted]);


  // --- Game Loop ---
  useEffect(() => {
    if (!gameStarted) return;

    const intervalId = setInterval(() => {
      // Pause simulation if not in Main mode
      if (gameModeRef.current !== GameMode.Main) return;
      let dailyPopGrowth = 0;
      let buildingCounts: Record<string, number> = {};
      
      let totalSus = 0;
      let totalEq = 0;
      let totalWb = 0;
      let totalBuildings = 0;

      gridRef.current.flat().forEach(tile => {
        if (tile.buildingType !== BuildingType.None && tile.buildingType !== BuildingType.MultiPart) {
          const config = BUILDINGS[tile.buildingType];
          dailyPopGrowth += config.popGen;
          buildingCounts[tile.buildingType] = (buildingCounts[tile.buildingType] || 0) + 1;
          
          if (config.impact) {
            totalSus += (config.impact.sustainability || 0);
            totalEq += (config.impact.equity || 0);
            totalWb += (config.impact.wellbeing || 0);
          }
          totalBuildings++;
        }
      });

      // Cap population growth by residential count
      const resCount = buildingCounts[BuildingType.Residential] || 0;
      const maxPop = resCount * 50; 

      // 2. Update Stats
      setStats(prev => {
        let newPop = prev.population + dailyPopGrowth;
        if (newPop > maxPop) newPop = maxPop; 
        if (resCount === 0 && prev.population > 0) newPop = Math.max(0, prev.population - 5); 

        // Average out scores slightly towards active building impacts
        const targetSustainability = totalBuildings > 0 ? (totalSus / totalBuildings) * 10 + 30 : 50;
        const targetEquity = totalBuildings > 0 ? (totalEq / totalBuildings) * 10 + 30 : 50;
        
        let targetWellbeing = totalBuildings > 0 ? (totalWb / totalBuildings) * 10 + 30 : 50;
        if (dimension === Dimension.Overworld) {
          // Standard logic
        } else {
          // Increase hostility (decrease wellbeing) as structures increase in the Nether
          targetWellbeing = Math.max(0, 100 - (netherHostility * 4));
        }

        const lerp = (v0: number, v1: number, t: number) => v0 * (1 - t) + v1 * t;

        const nextDay = prev.day + 1;
        let taxIncome = 0;
        
        // Tax System: Every 30 days, citizens pay taxes
        // Base rate: $15 per citizen, boosted by city wellbeing
        if (nextDay % 30 === 0 && prev.population > 0) {
          const wellbeingMultiplier = 0.5 + (prev.wellbeing / 100); // 0.5x to 1.5x
          taxIncome = Math.floor(prev.population * 15 * wellbeingMultiplier);
        }

        const newStats: CityStats = {
          money: prev.money + taxIncome, 
          population: Math.floor(newPop), // Ensure whole number
          day: nextDay,
          inventory: { ...prev.inventory },
          sustainability: Math.min(100, Math.max(0, lerp(prev.sustainability, targetSustainability, 0.1))),
          equity: Math.min(100, Math.max(0, lerp(prev.equity, targetEquity, 0.1))),
          wellbeing: Math.min(100, Math.max(0, lerp(prev.wellbeing, targetWellbeing, 0.1))),
        };

        // 3. Side effects and news
        if (taxIncome > 0) {
          // Wrap in timeout to avoid state update warning or just let the next tick handle it if needed
          // But since this is inside setInterval, we can just call it (though better to do outside setStats)
          setTimeout(() => {
            addNewsItem({ 
              id: Date.now().toString(), 
              text: `📅 TAX DAY: Collected $${taxIncome} from ${prev.population} citizens. (City Wellbeing: ${Math.floor(prev.wellbeing)}%)`, 
              type: 'positive' 
            });
          }, 0);
        }

        // 4. Check Population Game Over Rule
        if (newPop >= 30 && !milestoneRef.current) {
          setReachedThirtyMilestone(true);
          // Set local news item manually inside state update or shortly after
        }
        
        if (milestoneRef.current && newPop < 30) {
          setGameOverReason("Population dropped below 30 after your community reached its peak. The societal collapse is absolute.");
          setGameMode(GameMode.GameOver);
        }
        
        // 3.5 Check Goal Completion
        const goal = goalRef.current;
        if (aiEnabledRef.current && goal && !goal.completed) {
          let isMet = false;
          if (goal.targetType === 'money' && newStats.money >= goal.targetValue) isMet = true;
          if (goal.targetType === 'population' && newStats.population >= goal.targetValue) isMet = true;
          if (goal.targetType === 'sustainability' && newStats.sustainability >= goal.targetValue) isMet = true;
          if (goal.targetType === 'equity' && newStats.equity >= goal.targetValue) isMet = true;
          if (goal.targetType === 'wellbeing' && newStats.wellbeing >= goal.targetValue) isMet = true;
          
          if (goal.targetType === 'building_count' && goal.buildingType) {
            if ((buildingCounts[goal.buildingType] || 0) >= goal.targetValue) isMet = true;
          }

          if (isMet) {
            setCurrentGoal({ ...goal, completed: true });
          }
        }

        return newStats;
      });

      // 4. Trigger AI events
      fetchNews();
      triggerCall();
      triggerPulse();

    }, TICK_RATE_MS);

    return () => clearInterval(intervalId);
  }, [fetchNews, triggerCall, triggerPulse, gameStarted]);


  // --- Interaction Logic ---

  const handleTileClick = useCallback((x: number, y: number) => {
    if (!gameStarted) return; 

    const currentGrid = gridRef.current;
    const currentStats = statsRef.current;
    const tool = selectedTool; 
    const gridSize = currentGrid.length;
    
    if (x < 0 || x >= gridSize || y < 0 || y >= gridSize) return;

    // Handle spawn point selection
    if (isChoosingSpawn) {
        setSpawnPoint([x, -0.12, y]);
        setGameMode(GameMode.FirstPerson);
        setIsChoosingSpawn(false);
        addNewsItem({ id: Date.now().toString(), text: "Entering street level view at selected location...", type: 'positive' });
        return;
    }

    const currentTile = currentGrid[y][x];
    const buildingConfig = BUILDINGS[tool];

    // Special Building Click (Open Menus or Portals)
    if (tool === BuildingType.None && (currentTile.buildingType === BuildingType.ShoppingMall || currentTile.buildingType === BuildingType.SellingPlace)) {
      setGameMode(GameMode.Menu);
      return;
    }
    if (tool === BuildingType.None && currentTile.buildingType === BuildingType.QuizCenter) {
      handleOpenQuiz();
      return;
    }
    if (tool === BuildingType.None && (currentTile.buildingType === BuildingType.NetherPortal || (currentTile.buildingType === BuildingType.MultiPart && currentGrid[currentTile.rootY!][currentTile.rootX!].buildingType === BuildingType.NetherPortal))) {
      handleDimensionChange(dimension === Dimension.Overworld ? Dimension.Nether : Dimension.Overworld);
      return;
    }

    // Bulldoze logic
    if (tool === BuildingType.None) {
      if (currentTile.buildingType !== BuildingType.None) {
        let isMultiPart = currentTile.buildingType === BuildingType.MultiPart;
        let rootTile = isMultiPart ? currentGrid[currentTile.rootY!][currentTile.rootX!] : currentTile;
        let bType = rootTile.buildingType;
        
        const demolishCost = 5;
        if (currentStats.money >= demolishCost) {
            const newGrid = currentGrid.map(row => [...row]);
            
            const dims = getBuildingDimensions(bType);
            if (dims.width > 1 || dims.height > 1) {
               let rx = rootTile.x;
               let ry = rootTile.y;
               for (let dy = 0; dy < dims.height; dy++) {
                  for (let dx = 0; dx < dims.width; dx++) {
                     if (ry + dy < gridSize && rx + dx < gridSize) {
                         newGrid[ry + dy][rx + dx] = { ...newGrid[ry + dy][rx + dx], buildingType: BuildingType.None, rootX: undefined, rootY: undefined };
                     }
                  }
               }
            } else {
               newGrid[y][x] = { ...currentTile, buildingType: BuildingType.None };
            }
            
            setGrid(newGrid);
            setStats(prev => ({ ...prev, money: prev.money - demolishCost }));
        } else {
            addNewsItem({id: Date.now().toString(), text: "Cannot afford demolition.", type: 'negative'});
        }
      }
      return;
    }

    // Placement Logic
    if (currentTile.buildingType === BuildingType.None) {
      const dims = getBuildingDimensions(tool);
      const isMultiTile = dims.width > 1 || dims.height > 1;
      
      if (isMultiTile) {
          let canPlace = true;
          for (let dy = 0; dy < dims.height; dy++) {
              for (let dx = 0; dx < dims.width; dx++) {
                  if (y + dy >= gridSize || x + dx >= gridSize) {
                      canPlace = false;
                      break;
                  }
                  if (currentGrid[y + dy][x + dx].buildingType !== BuildingType.None) {
                      canPlace = false;
                      break;
                  }
              }
          }
          
          if (!canPlace) {
              addNewsItem({id: Date.now().toString(), text: `Not enough space for this structure (${dims.width}x${dims.height}).`, type: 'negative'});
              return;
          }
          
          if (currentStats.money >= buildingConfig.cost) {
             setStats(prev => ({ ...prev, money: prev.money - buildingConfig.cost }));
             const newGrid = currentGrid.map(row => [...row]);
             for (let dy = 0; dy < dims.height; dy++) {
                 for (let dx = 0; dx < dims.width; dx++) {
                     if (dx === 0 && dy === 0) {
                         newGrid[y][x] = { ...currentGrid[y][x], buildingType: tool };
                     } else {
                         newGrid[y + dy][x + dx] = { ...currentGrid[y + dy][x + dx], buildingType: BuildingType.MultiPart, rootX: x, rootY: y };
                     }
                 }
             }
             setGrid(newGrid);
          } else {
             addNewsItem({id: Date.now().toString() + Math.random(), text: `Treasury insufficient for ${buildingConfig.name}.`, type: 'negative'});
          }
      } else {
          if (currentStats.money >= buildingConfig.cost) {
            setStats(prev => ({ ...prev, money: prev.money - buildingConfig.cost }));
            const newGrid = currentGrid.map(row => [...row]);
            newGrid[y][x] = { ...currentTile, buildingType: tool };
            setGrid(newGrid);
          } else {
            addNewsItem({id: Date.now().toString() + Math.random(), text: `Treasury insufficient for ${buildingConfig.name}.`, type: 'negative'});
          }
      }
    }
  }, [selectedTool, addNewsItem, gameStarted, dimension, setOverworldGrid, setNetherGrid]);

  const handleOpenQuiz = async () => {
    if (activeQuiz) return;
    const quiz = await generateQuizQuestion();
    if (quiz) setActiveQuiz(quiz);
  };

  const handleQuizAnswer = (correct: boolean) => {
    if (correct && activeQuiz) {
      setStats(prev => ({ ...prev, money: prev.money + activeQuiz.reward }));
      addNewsItem({ id: Date.now().toString(), text: `Quiz completed! Earned $${activeQuiz.reward}.`, type: 'positive' });
    }
    setActiveQuiz(null);
  };

  const handlePulseDismiss = (accepted: boolean) => {
    if (accepted && activePulse) {
      setStats(prev => ({
        ...prev,
        equity: Math.min(100, prev.equity + activePulse.equityImpact),
        wellbeing: Math.min(100, prev.wellbeing + activePulse.wellbeingImpact),
      }));
      addNewsItem({ id: Date.now().toString(), text: `Community accomplishment recognized: ${activePulse.title}.`, type: 'positive' });
      setGameMode(GameMode.Event); // Enter Event scene
      setCelebrationProgress(0);
      
      // Automatic progress
      const interval = setInterval(() => {
        setCelebrationProgress(prev => {
          if (prev >= 100) {
            clearInterval(interval);
            return 100;
          }
          return prev + 1;
        });
      }, 150); // Takes ~15 seconds
    } else {
      setActivePulse(null);
    }
  };

  const handleCelebrateBoost = useCallback(() => {
    setCelebrationProgress(prev => Math.min(100, prev + 2)); 
  }, []);

  const handleReturnToCity = () => {
    setActivePulse(null);
    setGameMode(GameMode.Main);
  };

  const handleGameOver = (reason: string) => {
    setGameOverReason(reason);
    setGameMode(GameMode.GameOver);
  };

  const handleSendAnnouncement = (text: string) => {
    addNewsItem({
      id: Date.now().toString(),
      text: `📢 ANNOUNCEMENT: ${text}`,
      type: 'announcement'
    });
    // Small boost to wellbeing for keeping people informed
    setStats(prev => ({ ...prev, wellbeing: Math.min(100, prev.wellbeing + 1) }));
  };

  const handleClaimReward = () => {
    if (currentGoal && currentGoal.completed) {
      setStats(prev => ({ ...prev, money: prev.money + currentGoal.reward }));
      addNewsItem({id: Date.now().toString(), text: `Goal achieved! $${currentGoal.reward} reward.`, type: 'positive'});
      setCurrentGoal(null);
      fetchNewGoal();
    }
  };

  const handleDimensionChange = (dim: Dimension) => {
    if (dim !== dimension) {
      setDimension(dim);
      addNewsItem({
        id: Date.now().toString(),
        text: dim === Dimension.Nether ? "⚠️ WARNING: You have entered the Nether. Watch your step." : "Welcome back to the Overworld.",
        type: dim === Dimension.Nether ? 'negative' : 'positive'
      });
    }
  };

  const handleCallResponse = async (msg: string) => {
    if (!activeCall) return;
    setIsCalibratingCall(true);
    
    const responseText = await getCitizenResponse(activeCall, msg);
    const isResolved = responseText.includes('[RESOLVED]');
    const isFailed = responseText.includes('[FAILED]');
    const cleanedText = responseText.replace('[RESOLVED]', '').replace('[FAILED]', '').trim();

    const updatedCall = {
      ...activeCall,
      resolved: isResolved,
      history: [
        ...activeCall.history,
        { role: 'player' as const, text: msg },
        { role: 'citizen' as const, text: cleanedText }
      ]
    };

    setActiveCall(updatedCall);
    setIsCalibratingCall(false);

    if (isResolved) {
      setStats(prev => ({ ...prev, wellbeing: Math.min(100, prev.wellbeing + 10), equity: Math.min(100, prev.equity + 5) }));
      addNewsItem({ id: Date.now().toString(), text: `Harmony restored! Conflict resolved with ${activeCall.callerName}.`, type: 'sel' });
      setTimeout(() => setActiveCall(null), 4000);
    } else if (isFailed || updatedCall.history.length > 10) {
      // Penalty for failing to resolve or dragging too long
      setStats(prev => ({ 
        ...prev, 
        population: Math.max(0, prev.population - 5),
        wellbeing: Math.max(0, prev.wellbeing - 10),
        equity: Math.max(0, prev.equity - 5)
      }));
      addNewsItem({ id: Date.now().toString(), text: `Failed to resolve conflict. ${activeCall.callerName} and others have left Utopia.`, type: 'negative' });
      setTimeout(() => setActiveCall(null), 4000);
    }
  };

  const handleHangUp = () => {
    if (!activeCall) return;
    if (!activeCall.resolved) {
      setStats(prev => ({ 
        ...prev, 
        population: Math.max(0, prev.population - 3), 
        wellbeing: Math.max(0, prev.wellbeing - 5)
      }));
      addNewsItem({ 
        id: Date.now().toString(), 
        text: `You hung up on ${activeCall.callerName}. Abandoning their concerns has led to a population drop.`, 
        type: 'negative' 
      });
    }
    setActiveCall(null);
  };

  const handleSaveGame = (slot: number) => {
    const saveData = {
      overworldGrid,
      netherGrid,
      stats,
      day: stats.day,
      population: stats.population,
      money: stats.money
    };
    localStorage.setItem(`utopia_save_${slot}`, JSON.stringify(saveData));
    addNewsItem({ id: Date.now().toString(), text: `Game saved to Slot ${slot}.`, type: 'positive' });
  };

  const handleLoadGame = (slot: number) => {
    const dataStr = localStorage.getItem(`utopia_save_${slot}`);
    if (dataStr) {
      try {
        const data = JSON.parse(dataStr);
        setOverworldGrid(data.overworldGrid);
        setNetherGrid(data.netherGrid);
        setStats(data.stats);
        setGameMode(GameMode.Main);
        setDimension(Dimension.Overworld);
        addNewsItem({ id: Date.now().toString(), text: `Game loaded from Slot ${slot}.`, type: 'positive' });
      } catch (err) {
        addNewsItem({ id: Date.now().toString(), text: `Error loading save from Slot ${slot}.`, type: 'negative' });
      }
    }
  };

  const handleNewGame = (slot: number) => {
    setOverworldGrid(createInitialGrid(INITIAL_GRID_SIZE));
    setNetherGrid(createInitialGrid(INITIAL_GRID_SIZE, true));
    setStats({ 
      money: INITIAL_MONEY, 
      population: 0, 
      day: 1,
      sustainability: 50,
      equity: 50,
      wellbeing: 50,
      inventory: { Wood: 5, Stone: 5, Metal: 0, Glass: 0, Fabric: 0 }
    });
    setGameMode(GameMode.Main);
    setDimension(Dimension.Overworld);
    setCurrentGoal(null);
    setNewsFeed([]);
    setActiveCall(null);
    setActiveQuiz(null);
    setActivePulse(null);
    setCelebrationProgress(0);
    setReachedThirtyMilestone(false);
    setGameOverReason(null);
    
    // Save over the slot right away
    handleSaveGame(slot);
    addNewsItem({ id: Date.now().toString(), text: `Started new game in Slot ${slot}.`, type: 'positive' });
  };

  const handleCraftBuilding = (recipe: CraftingRecipe) => {
    const canCraft = recipe.ingredients.every(
      ing => (stats.inventory[ing.resource] || 0) >= ing.amount
    );

    if (canCraft) {
      setStats(prev => {
        const newInv = { ...prev.inventory };
        recipe.ingredients.forEach(ing => {
          newInv[ing.resource] -= ing.amount;
        });
        return { ...prev, inventory: newInv };
      });
      
      setSelectedTool(recipe.result);
      setGameMode(GameMode.Main);
      addNewsItem({ id: Date.now().toString(), text: `${BUILDINGS[recipe.result].name} crafted! Ready to place.`, type: 'positive' });
    } else {
      addNewsItem({ id: Date.now().toString(), text: "Missing required materials.", type: 'negative' });
    }
  };

  const handleStart = (enabled: boolean) => {
    setAiEnabled(enabled);
    setGameStarted(true);
  };

  const handleExpandCity = useCallback(() => {
    if (statsRef.current.money >= 5000) {
      setStats(prev => ({ ...prev, money: prev.money - 5000 }));
      
      setGrid(prev => {
        const oldSize = prev.length;
        const increase = 40;
        const offset = increase / 2;
        const newSize = oldSize + increase;
        const newGrid: Grid = [];
        for (let y = 0; y < newSize; y++) {
          const row: TileData[] = [];
          for (let x = 0; x < newSize; x++) {
            if (y >= offset && y < oldSize + offset && x >= offset && x < oldSize + offset) {
              const oldTile = prev[y - offset][x - offset];
              row.push({ 
                ...oldTile, 
                x, 
                y, 
                rootX: oldTile.rootX !== undefined ? oldTile.rootX + offset : undefined, 
                rootY: oldTile.rootY !== undefined ? oldTile.rootY + offset : undefined 
              });
            } else {
              row.push({ x, y, buildingType: BuildingType.None });
            }
          }
          newGrid.push(row);
        }
        return newGrid;
      });
      addNewsItem({id: Date.now().toString(), text: "City boundaries expanded. The frontier awaits!", type: 'positive'});
    }
  }, [addNewsItem]);

  return (
    <div className="relative w-screen h-screen overflow-hidden selection:bg-transparent selection:text-transparent bg-sky-900">
      <IsoMap 
        grid={grid} 
        onTileClick={handleTileClick} 
        hoveredTool={selectedTool}
        population={stats.population}
        gameMode={gameMode}
        onReturn={handleReturnToCity}
        onCelebrateBoost={handleCelebrateBoost}
        onGameOver={handleGameOver}
        dimension={dimension}
        onDimensionChange={handleDimensionChange}
        spawnPoint={spawnPoint}
        isChoosingSpawn={isChoosingSpawn}
      />
      
      {!gameStarted && (
        <StartScreen onStart={handleStart} />
      )}

      {gameStarted && (
        <UIOverlay 
          stats={stats}
          gameMode={gameMode}
          setGameMode={setGameMode}
          isChoosingSpawn={isChoosingSpawn}
          setIsChoosingSpawn={setIsChoosingSpawn}
          selectedTool={selectedTool}
          onSelectTool={setSelectedTool}
          currentGoal={currentGoal}
          newsFeed={newsFeed}
          onClaimReward={handleClaimReward}
          isGeneratingGoal={isGeneratingGoal}
          aiEnabled={aiEnabled}
          activeCall={activeCall}
          onCallResponse={handleCallResponse}
          onHangUp={handleHangUp}
          isCalibratingCall={isCalibratingCall}
          onSell={() => {}}
          onBuy={() => {}}
          onBuyResource={() => {}}
          onCraft={handleCraftBuilding}
          onSaveGame={handleSaveGame}
          onLoadGame={handleLoadGame}
          onNewGame={handleNewGame}
          activeQuiz={activeQuiz}
          onQuizAnswer={handleQuizAnswer}
          activePulse={activePulse}
          celebrationProgress={celebrationProgress}
          gameOverReason={gameOverReason}
          onPulseDismiss={handlePulseDismiss}
          onReturn={handleReturnToCity}
          onSendAnnouncement={handleSendAnnouncement}
          onExpandCity={handleExpandCity}
          dimension={dimension}
        />
      )}

      {/* CSS for animations and utility */}
      <style>{`
        @keyframes fade-in { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: translateX(0); } }
        .animate-fade-in { animation: fade-in 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        
        .mask-image-b { -webkit-mask-image: linear-gradient(to bottom, transparent 0%, black 15%); mask-image: linear-gradient(to bottom, transparent 0%, black 15%); }
        
        /* Vertical text for toolbar label */
        .writing-mode-vertical { writing-mode: vertical-rl; text-orientation: mixed; }
        
        /* Custom scrollbar for news */
        ::-webkit-scrollbar { width: 6px; height: 10px; }
        ::-webkit-scrollbar-track { background: rgba(0,0,0,0.2); }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.2); border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.4); background-clip: padding-box; border: 2px solid transparent; }
      `}</style>
    </div>
  );
}

export default App;