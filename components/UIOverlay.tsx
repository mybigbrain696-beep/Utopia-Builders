/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useEffect, useRef } from 'react';
import { BuildingType, CityStats, AIGoal, NewsItem, CitizenCall, QuizQuestion, GameMode, CraftingRecipe, ResourceType, Dimension } from '../types';
import { BUILDINGS, CRAFTING_RECIPES, MARKET_ITEMS } from '../constants';

interface UIOverlayProps {
  stats: CityStats;
  gameMode: GameMode;
  setGameMode: (mode: GameMode) => void;
  setIsChoosingSpawn: (val: boolean) => void;
  isChoosingSpawn: boolean;
  selectedTool: BuildingType;
  onSelectTool: (type: BuildingType) => void;
  currentGoal: AIGoal | null;
  newsFeed: NewsItem[];
  onClaimReward: () => void;
  isGeneratingGoal: boolean;
  aiEnabled: boolean;
  activeCall: CitizenCall | null;
  onCallResponse: (msg: string) => void;
  isCalibratingCall: boolean;
  onSell: (amount: number, type: string, resourceKey?: ResourceType, requiredAmount?: number) => void;
  onBuy: (cost: number, impact: Partial<CityStats>) => void;
  onBuyResource: (cost: number, type: ResourceType, amount: number) => void;
  onCraft: (recipe: CraftingRecipe) => void;
  activeQuiz: QuizQuestion | null;
  onQuizAnswer: (correct: boolean) => void;
  activePulse: any | null;
  celebrationProgress: number;
  gameOverReason: string | null;
  onPulseDismiss: (accepted: boolean) => void;
  onReturn: () => void;
  onSendAnnouncement: (text: string) => void;
  onHangUp: () => void;
  onExpandCity: () => void;
  dimension: Dimension;
  onSaveGame?: (slot: number) => void;
  onLoadGame?: (slot: number) => void;
  onNewGame?: (slot: number) => void;
}

const tools = [
  BuildingType.None,
  BuildingType.Road,
  BuildingType.Residential,
  BuildingType.EcoPower,
  BuildingType.CommunityCenter,
  BuildingType.UrbanFarm,
  BuildingType.InclusivePlayground,
  BuildingType.PublicLibrary,
  BuildingType.Office,
  BuildingType.School,
  BuildingType.QuizCenter,
  BuildingType.TrafficLight,
  BuildingType.PoliceStation,
  BuildingType.Hospital,
  BuildingType.MegaForest,
  BuildingType.GrandWaterfall,
  BuildingType.AncientTemple,
  BuildingType.SignalSender,
  BuildingType.SwimmingPool,
  BuildingType.CityZoo,
  BuildingType.Hotel,
  BuildingType.Villa,
  BuildingType.RiverPier,
  BuildingType.HighSpeedway,
  BuildingType.ImmersedPark,
  BuildingType.NetherPortal,
];

const StatMeter: React.FC<{ label: string, value: number, color: string, icon: string }> = ({ label, value, color, icon }) => (
  <div className="flex flex-col gap-0.5 min-w-[60px] md:min-w-[80px]">
    <div className="flex justify-between items-center text-[7px] md:text-[9px] font-bold uppercase tracking-widest text-gray-400">
      <span className="flex items-center gap-1"><span>{icon}</span> {label}</span>
      <span>{Math.round(value)}%</span>
    </div>
    <div className="h-1 md:h-1.5 bg-gray-800 rounded-full overflow-hidden border border-gray-700/50">
      <div 
        className={`h-full transition-all duration-1000 ease-out ${color}`} 
        style={{ width: `${value}%` }}
      ></div>
    </div>
  </div>
);

const ResourceSidebar: React.FC<{ inventory: Record<ResourceType, number> }> = ({ inventory }) => {
  const resourceIcons: Record<string, string> = {
    Wood: '🪵',
    Stone: '🪨',
    Metal: '⛓️',
    Glass: '💎',
    Fabric: '🧵'
  };

  return (
    <div className="fixed left-4 top-1/2 -translate-y-1/2 flex flex-col gap-3 z-30 pointer-events-auto">
      <div className="bg-gray-900/90 border-2 border-indigo-500/30 rounded-2xl p-3 shadow-2xl backdrop-blur-md flex flex-col gap-4">
        <div className="flex flex-col items-center">
          <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest writing-mode-vertical mb-2">Inventory</span>
          <div className="w-px h-8 bg-gradient-to-b from-indigo-500/50 to-transparent"></div>
        </div>
        
        {(Object.entries(inventory) as [ResourceType, number][]).map(([res, count]) => (
          <div key={res} className="group relative flex flex-col items-center gap-1 bg-gray-800/40 p-2 rounded-xl border border-white/5 hover:border-indigo-500/50 hover:bg-gray-800 transition-all cursor-help">
            <span className="text-2xl drop-shadow-lg scale-100 group-hover:scale-125 transition-transform">{resourceIcons[res]}</span>
            <span className="text-sm font-mono font-black text-white">{count}</span>
            
            {/* Tooltip */}
            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2 py-1 bg-gray-900 text-white text-[10px] font-bold uppercase tracking-widest rounded border border-gray-700 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 shadow-xl">
              {res} Supply
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const ToolButton: React.FC<{
  type: BuildingType;
  isSelected: boolean;
  onClick: () => void;
  money: number;
}> = ({ type, isSelected, onClick, money }) => {
  const config = BUILDINGS[type];
  const canAfford = money >= config.cost;
  const isBulldoze = type === BuildingType.None;
  
  const bgColor = config.color;

  return (
    <button
      onClick={onClick}
      disabled={!isBulldoze && !canAfford}
      className={`
        relative flex flex-col items-center justify-center rounded-lg border-2 transition-all shadow-lg backdrop-blur-sm flex-shrink-0
        w-20 h-20 md:w-24 md:h-24
        ${isSelected ? 'border-white bg-white/20 scale-105 z-10' : 'border-gray-600 bg-gray-900/80 hover:bg-gray-800'}
        ${!isBulldoze && !canAfford ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
      `}
      title={config.description}
    >
      <div className="w-8 h-8 md:w-10 md:h-10 rounded mb-1 border border-black/30 shadow-inner flex items-center justify-center overflow-hidden" style={{ backgroundColor: isBulldoze ? 'transparent' : bgColor }}>
        {isBulldoze && <div className="w-full h-full bg-red-600 text-white flex justify-center items-center font-bold text-lg md:text-xl">✕</div>}
        {type === BuildingType.Road && <div className="w-6 h-6 rounded-full border-2 border-dashed border-gray-400"></div>}
      </div>
      <span className="text-[9px] md:text-[11px] font-bold text-white uppercase tracking-tighter drop-shadow-md leading-none text-center px-1 break-words w-full h-8 flex items-center justify-center">{config.name}</span>
      {config.cost > 0 && (
        <span className={`text-[9px] md:text-[11px] font-mono leading-none ${canAfford ? 'text-green-300' : 'text-red-400'}`}>${config.cost}</span>
      )}
    </button>
  );
};

const UIOverlay: React.FC<UIOverlayProps> = ({
  stats,
  gameMode,
  setGameMode,
  selectedTool,
  onSelectTool,
  currentGoal,
  newsFeed,
  onClaimReward,
  isGeneratingGoal,
  aiEnabled,
  activeCall,
  onCallResponse,
  isCalibratingCall,
  onSell,
  onBuy,
  onBuyResource,
  onCraft,
  activeQuiz,
  onQuizAnswer,
  activePulse,
  celebrationProgress,
  gameOverReason,
  onPulseDismiss,
  onReturn,
  onSendAnnouncement,
  onHangUp,
  onExpandCity,
  dimension,
  isChoosingSpawn,
  setIsChoosingSpawn,
  onSaveGame,
  onLoadGame,
  onNewGame
}) => {
  const [activeMenuTab, setActiveMenuTab] = React.useState<'files' | 'crafting' | 'modes' | 'announcements'>('files');
  const [saveSlots, setSaveSlots] = React.useState<Record<number, boolean>>({});
  
  React.useEffect(() => {
    if (activeMenuTab === 'files') {
      const slots: Record<number, boolean> = {};
      for (let i = 1; i <= 3; i++) {
         slots[i] = localStorage.getItem(`utopia_save_${i}`) !== null;
      }
      setSaveSlots(slots);
    }
  }, [activeMenuTab]);
  
  const handleSave = (slot: number) => {
    if (onSaveGame) onSaveGame(slot);
    setSaveSlots(prev => ({...prev, [slot]: true}));
  };

  const newsRef = useRef<HTMLDivElement>(null);
  const [playerInput, setPlayerInput] = React.useState('');
  const [announcementText, setAnnouncementText] = React.useState('');
  
  // Draggable Call Window State
  // Initial position: Top-right corner
  const [callPos, setCallPos] = React.useState({ x: 400, y: -300 });
  const [isDragging, setIsDragging] = React.useState(false);
  const dragStart = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (newsRef.current) {
      newsRef.current.scrollTop = newsRef.current.scrollHeight;
    }
  }, [newsFeed]);

  // Hook up window listeners for robust dragging
  useEffect(() => {
    if (isDragging) {
      const handleMouseMove = (e: MouseEvent) => {
        setCallPos({
          x: e.clientX - dragStart.current.x,
          y: e.clientY - dragStart.current.y,
        });
      };
      
      const handleTouchMove = (e: TouchEvent) => {
        if (e.touches[0]) {
          setCallPos({
            x: e.touches[0].clientX - dragStart.current.x,
            y: e.touches[0].clientY - dragStart.current.y,
          });
        }
      };

      const handleMouseUp = () => setIsDragging(false);

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('touchend', handleMouseUp);

      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
        window.removeEventListener('touchmove', handleTouchMove);
        window.removeEventListener('touchend', handleMouseUp);
      };
    }
  }, [isDragging]);

  const handleCallSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (playerInput.trim() && !isCalibratingCall) {
      onCallResponse(playerInput);
      setPlayerInput('');
    }
  };

  // Draggable Handlers
  const onDragStart = (e: React.MouseEvent | React.TouchEvent) => {
    // Only drag from header
    const target = e.target as HTMLElement;
    if (!target.closest('.drag-handle')) return;

    const clientX = 'touches' in e ? (e as React.TouchEvent).touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? (e as React.TouchEvent).touches[0].clientY : (e as React.MouseEvent).clientY;
    
    dragStart.current = {
      x: clientX - callPos.x,
      y: clientY - callPos.y,
    };
    
    setIsDragging(true);
  };

  const activeTools = dimension === Dimension.Nether 
    ? [BuildingType.None, BuildingType.CrimsonForest, BuildingType.NetherFortress, BuildingType.BastionBridge, BuildingType.BastionStables, BuildingType.BastionHousing, BuildingType.BastionTreasure]
    : tools;

  return (
    <div 
      className={`absolute inset-0 pointer-events-none flex flex-col justify-between p-2 md:p-4 font-sans z-10 select-none transition-all duration-700 ${gameMode === GameMode.Event ? 'bg-indigo-950/40' : dimension === Dimension.Nether ? 'bg-red-950/20' : ''}`}
    >
      
      {/* Event UI: Return Button & Progress */}
      {gameMode === GameMode.Event && (
        <div className="absolute top-10 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-col items-center gap-6 z-[200] w-full max-w-2xl px-4">
           <p className="text-indigo-200 text-xl font-serif italic max-w-lg text-center bg-black/60 p-6 rounded-3xl backdrop-blur-md border border-white/10 shadow-2xl transition-all">
             "Watching the city transform through shared effort and compassion. This is what we built together."
           </p>
           
           <div className="w-full space-y-2">
             <div className="flex justify-between text-[10px] font-black text-indigo-300 uppercase tracking-[0.4em]">
               <span>Event Progress</span>
               <span>{celebrationProgress}%</span>
             </div>
             <div className="h-4 w-full bg-slate-900/80 rounded-full border-2 border-indigo-500/30 overflow-hidden backdrop-blur-md">
               <div 
                 className="h-full bg-gradient-to-r from-indigo-600 via-purple-500 to-pink-500 transition-all duration-300 shadow-[0_0_15px_rgba(99,102,241,0.5)]"
                 style={{ width: `${celebrationProgress}%` }}
               ></div>
             </div>
           </div>

           {celebrationProgress >= 100 ? (
             <button 
               onClick={onReturn}
               className="bg-white text-indigo-900 px-14 py-5 rounded-full font-black text-2xl hover:scale-110 transition-transform shadow-[0_0_50px_rgba(255,255,255,0.7)] cursor-pointer animate-fade-in group"
             >
               Return to City <span className="group-hover:translate-x-2 transition-transform inline-block">→</span>
             </button>
           ) : (
             <div className="text-white/40 font-black uppercase tracking-[0.5em] text-xs animate-pulse bg-indigo-950/40 px-6 py-2 rounded-full border border-white/5">
                Celebrating Achievements...
             </div>
           )}
        </div>
      )}

      {/* Resource Sidebar - Hide when pulse or event is active to prevent overlap */}
      {gameMode === GameMode.Main && !activePulse && <ResourceSidebar inventory={stats.inventory} />}

      {/* Spawn Point Selection Prompt */}
      {isChoosingSpawn && (
        <div className="fixed inset-0 z-[500] pointer-events-none flex flex-col items-center justify-start pt-32">
           <div className="bg-indigo-600 text-white px-8 py-4 rounded-full font-black text-xl shadow-[0_0_30px_rgba(79,70,229,0.6)] animate-bounce border-2 border-white/20 backdrop-blur-md pointer-events-auto flex items-center gap-4">
              <span className="text-2xl">📍</span>
              Select your spawn point on the map
              <button 
                onClick={() => setIsChoosingSpawn(false)}
                className="ml-4 bg-white/20 hover:bg-white/40 p-2 rounded-full transition-colors text-sm"
              >
                ✕
              </button>
           </div>
           <p className="mt-4 text-indigo-300 font-bold uppercase tracking-widest text-[10px] drop-shadow-lg">
             Click any tile to start your street-level journey
           </p>
        </div>
      )}

      {/* Game Over Screen */}
      {gameMode === GameMode.GameOver && (
        <div className="fixed inset-0 z-[1000] bg-black/95 flex items-center justify-center p-6 backdrop-blur-xl animate-fade-in">
           <div className="max-w-2xl w-full flex flex-col items-center text-center">
              <div className="text-red-500 text-6xl mb-6 font-black animate-pulse">GAME OVER</div>
              <h2 className="text-white text-3xl font-black mb-8 leading-tight">Your Utopia Has Fallen</h2>
              <div className="bg-red-950/30 p-8 rounded-[40px] border border-red-500/30 mb-10">
                 <p className="text-red-200 text-lg font-serif italic">"{gameOverReason || "The societal bonds have frayed beyond repair."}"</p>
              </div>
              <button 
                onClick={() => window.location.reload()}
                className="bg-white text-black px-12 py-5 rounded-full font-black text-2xl hover:bg-red-500 hover:text-white transition-all shadow-2xl"
              >
                Start Anew
              </button>
           </div>
        </div>
      )}

      {/* Modals & Dialogs */}
      <div className="pointer-events-auto">
        {/* Telephone Call UI */}
        {activeCall && (
          <div 
            className={`fixed top-1/2 left-1/2 w-full max-w-lg bg-slate-950 border-2 border-indigo-500 rounded-lg shadow-[0_0_50px_rgba(99,102,241,0.4)] overflow-hidden flex flex-col z-[100] animate-fade-in ${!isDragging ? 'transition-[opacity,transform] duration-300' : ''}`}
            style={{ 
              transform: `translate(calc(-50% + ${callPos.x}px), calc(-50% + ${callPos.y}px))`,
              opacity: 1
            }}
          >
            <div 
              className="bg-indigo-600 p-3 flex justify-between items-center cursor-grab active:cursor-grabbing drag-handle"
              onMouseDown={onDragStart}
              onTouchStart={onDragStart}
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-indigo-400 rounded-full flex items-center justify-center text-lg">{dimension === Dimension.Nether ? '👹' : '📞'}</div>
                <div>
                   <h3 className="text-white font-black text-sm leading-none uppercase tracking-tighter">{activeCall.callerName}</h3>
                   <span className="text-indigo-200 text-[8px] font-bold tracking-widest uppercase">{dimension === Dimension.Nether ? 'HOSTILE' : `${activeCall.community} Unit`}</span>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-[8px] font-bold text-indigo-200 tracking-widest uppercase">{dimension === Dimension.Nether ? 'HOSTILE CALL' : 'Live Link'}</div>
                  <div className="text-[10px] font-mono text-white animate-pulse">CH: 0{Math.floor(Math.random()*9)+1}</div>
                </div>
                <button 
                  onClick={onHangUp}
                  className="bg-red-600 hover:bg-red-500 text-white p-1.5 rounded-md transition-colors font-black text-[10px] px-3 border border-red-400/50 shadow-lg"
                  title={dimension === Dimension.Nether ? "IGNORING THE THREAT..." : "Hang Up (Citizens will leave if unresolved)"}
                >
                  {dimension === Dimension.Nether ? 'SILENCE' : 'DISCONNECT'}
                </button>
              </div>
            </div>
            
            <div className="flex-1 p-6 bg-slate-950/50 max-h-[400px] overflow-y-auto space-y-4">
              <div className="text-[10px] text-gray-500 font-bold mb-2">Situation: {activeCall.scenario}</div>
              {activeCall.history.map((h, i) => (
                <div key={i} className={`flex ${h.role === 'player' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] p-3 rounded-2xl text-xs md:text-sm font-medium ${h.role === 'player' ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-slate-800 text-slate-100 rounded-tl-none'}`}>
                    {h.text}
                  </div>
                </div>
              ))}
              {isCalibratingCall && <div className="text-[10px] text-indigo-400 animate-pulse font-bold tracking-widest text-center mt-4">Citizen is typing...</div>}
            </div>

            <form onSubmit={handleCallSubmit} className="p-4 bg-slate-900 border-t border-slate-800 flex gap-2">
              <input 
                value={playerInput}
                onChange={e => setPlayerInput(e.target.value)}
                placeholder={dimension === Dimension.Nether ? "State your terms..." : "Speak kindly and listen..."}
                className="flex-1 bg-slate-800 border-none rounded-full px-4 text-white text-xs md:text-sm focus:ring-2 focus:ring-indigo-500"
                disabled={activeCall.resolved || isCalibratingCall}
              />
              <button 
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2 rounded-full font-bold text-xs md:text-sm disabled:opacity-50"
                disabled={activeCall.resolved || isCalibratingCall}
              >
                Send
              </button>
            </form>
            {activeCall.resolved && (
              <div className={`${dimension === Dimension.Nether ? 'bg-red-600' : 'bg-emerald-600'} text-white text-center py-2 font-black text-xs animate-pulse`}>
                {dimension === Dimension.Nether ? 'Threat Neutralized - Hostility Suppressed!' : 'Call Resolved - Wellbeing Improved!'}
              </div>
            )}
          </div>
        )}

        {/* Main Menu Modal (Integrated Mall, Market, Crafting, Modes) */}
        {gameMode === GameMode.Menu && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-[150] backdrop-blur-xl pointer-events-auto">
             <div className="bg-slate-900 border-2 border-slate-700 w-full max-w-4xl h-[85vh] rounded-[40px] shadow-2xl flex flex-col overflow-hidden animate-fade-in">
                <div className="bg-slate-800 p-6 flex justify-between items-center border-b border-slate-700">
                  <div className="flex gap-4">
                    {(['files', 'crafting', 'announcements', 'modes'] as const).map(tab => (
                      <button
                        key={tab}
                        onClick={() => setActiveMenuTab(tab)}
                        className={`px-6 py-2 rounded-full font-bold text-sm uppercase tracking-widest transition-all ${activeMenuTab === tab ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
                      >
                        {tab === 'announcements' ? 'Town Hall' : tab}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => setGameMode(GameMode.Main)} className="bg-slate-700 hover:bg-red-500/20 text-white p-2 rounded-full transition-colors font-bold">✕</button>
                </div>

                <div className="flex-1 overflow-y-auto p-8 no-scrollbar bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.05),transparent)]">
                  {activeMenuTab === 'files' && (
                    <div className="space-y-6 animate-fade-in">
                       <section>
                         <h3 className="text-indigo-400 font-bold mb-4 uppercase tracking-[0.2em] text-xs flex items-center gap-2"><span>💾</span> Save & Load Game</h3>
                         <div className="grid grid-cols-1 gap-4">
                           {[1, 2, 3].map(slot => {
                             const hasSave = saveSlots[slot];
                             return (
                               <div key={slot} className="flex flex-col md:flex-row items-start md:items-center justify-between p-6 bg-slate-800/80 rounded-3xl border border-slate-700 gap-4">
                                  <div className="text-left">
                                    <div className="text-white font-black text-xl mb-1">Game File {slot}</div>
                                    <div className="text-xs text-slate-400">{hasSave ? 'Data present' : 'Empty Slot'}</div>
                                  </div>
                                  <div className="flex gap-3 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
                                    <button
                                      onClick={() => handleSave(slot)}
                                      className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl font-bold text-white text-sm transition-all shadow-lg whitespace-nowrap"
                                    >
                                      Save Game
                                    </button>
                                    <button
                                      disabled={!hasSave}
                                      onClick={() => onLoadGame && onLoadGame(slot)}
                                      className={`px-6 py-3 rounded-xl font-bold text-sm transition-all shadow-lg whitespace-nowrap ${hasSave ? 'bg-teal-600 hover:bg-teal-500 text-white' : 'bg-slate-700 text-slate-500 cursor-not-allowed'}`}
                                    >
                                      Load Game
                                    </button>
                                    <button
                                      onClick={() => onNewGame && onNewGame(slot)}
                                      className="px-6 py-3 bg-red-600/80 hover:bg-red-500 rounded-xl font-bold text-white text-sm transition-all shadow-lg whitespace-nowrap"
                                    >
                                      New Game
                                    </button>
                                  </div>
                               </div>
                             );
                           })}
                         </div>
                       </section>
                    </div>
                  )}

                  {activeMenuTab === 'crafting' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
                      {CRAFTING_RECIPES.map((recipe, i) => {
                        const canCraft = recipe.ingredients.every(ing => (stats.inventory[ing.resource] || 0) >= ing.amount);
                        return (
                          <div key={i} className="bg-slate-800/80 p-6 rounded-[32px] border border-slate-700 flex flex-col gap-6 shadow-xl hover:border-slate-500 transition-colors">
                             <div className="flex items-center gap-5">
                               <div className="w-16 h-16 rounded-2xl bg-slate-900/80 flex items-center justify-center text-4xl shadow-inner shadow-black border border-slate-700/50">
                                 {recipe.result === BuildingType.EcoPower ? '⚡' : recipe.result === BuildingType.Residential ? '🏠' : recipe.result === BuildingType.UrbanFarm ? '🌾' : '🏗️'}
                               </div>
                               <div>
                                 <h4 className="text-white font-black text-lg">{BUILDINGS[recipe.result].name}</h4>
                                 <p className="text-[11px] text-slate-400 leading-snug">{recipe.description}</p>
                               </div>
                             </div>
                             
                             <div className="bg-slate-950/40 p-5 rounded-2xl space-y-3">
                               {recipe.ingredients.map((ing, j) => (
                                 <div key={j} className="flex justify-between items-center text-xs tracking-wider">
                                   <span className="text-slate-500 font-bold uppercase">{ing.resource}</span>
                                   <div className="flex items-center gap-2">
                                     <span className={`font-mono font-black ${ (stats.inventory[ing.resource] || 0) >= ing.amount ? 'text-teal-400' : 'text-red-400 opacity-60'}`}>
                                       {stats.inventory[ing.resource] || 0}
                                     </span>
                                     <span className="text-slate-600">/</span>
                                     <span className="font-mono text-slate-300 font-bold">{ing.amount}</span>
                                   </div>
                                 </div>
                               ))}
                             </div>

                             <button 
                               onClick={() => onCraft(recipe)}
                               disabled={!canCraft}
                               className={`w-full py-4 rounded-2xl font-black text-sm uppercase tracking-[0.2em] transition-all shadow-xl ${canCraft ? 'bg-indigo-600 hover:bg-indigo-500 text-white hover:scale-[1.02] active:scale-95' : 'bg-slate-700 text-slate-500 cursor-not-allowed opacity-40'}`}
                             >
                               Craft & Build
                             </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {activeMenuTab === 'announcements' && (
                    <div className="flex flex-col items-center justify-center h-full max-w-2xl mx-auto space-y-8 animate-fade-in text-center">
                       <div className="bg-indigo-600/20 p-8 rounded-[40px] border border-indigo-500/30 w-full shadow-2xl">
                         <h2 className="text-3xl font-black text-white mb-4">📢 Town Hall Broadcast</h2>
                         <p className="text-indigo-300 mb-8">Make an announcement to every citizen in Utopia. Being transparent and communicative builds wellbeing!</p>
                         
                         <textarea 
                            value={announcementText}
                            onChange={(e) => setAnnouncementText(e.target.value)}
                            placeholder="What would you like to say to your citizens today?"
                            className="w-full h-40 bg-slate-800 rounded-3xl p-6 text-white placeholder:text-slate-500 border-2 border-slate-700 focus:border-indigo-500 outline-none transition-all resize-none shadow-inner"
                         />
                         
                         <button 
                           onClick={() => {
                             if (announcementText.trim()) {
                               onSendAnnouncement(announcementText);
                               setAnnouncementText('');
                               setGameMode(GameMode.Main);
                             }
                           }}
                           disabled={!announcementText.trim()}
                           className="mt-8 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white px-12 py-4 rounded-full font-black text-xl shadow-lg transition-all"
                         >
                           Broadcast Announcement
                         </button>
                       </div>
                    </div>
                  )}

                  {activeMenuTab === 'modes' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
                       {[
                         { id: GameMode.Spectator, name: "360° Cinematic", desc: "Automated rotation for high-level observation.", icon: "🔭" },
                         { id: GameMode.FirstPerson, name: "Street Level View", desc: "Walk through your creation. WASD to move.", icon: "👤" },
                         { id: GameMode.Main, name: "Architect Map", desc: "Standard grid-based construction interface.", icon: "🗺️" }
                       ].map(mode => (
                         <button
                           key={mode.id}
                           onClick={() => {
                             if (mode.id === GameMode.FirstPerson) {
                               setIsChoosingSpawn(true);
                               setGameMode(GameMode.Main);
                             } else {
                               setGameMode(mode.id);
                             }
                           }}
                           className={`p-10 rounded-[40px] border-2 text-left transition-all group relative overflow-hidden ${gameMode === mode.id ? 'border-indigo-500 bg-indigo-900/30' : 'border-slate-800 bg-slate-800/50 hover:border-slate-600'}`}
                         >
                            {gameMode === mode.id && <div className="absolute top-4 right-4 text-indigo-400 text-xs font-black uppercase tracking-widest">Active</div>}
                            <div className="text-5xl mb-6 group-hover:scale-110 group-hover:rotate-12 transition-transform duration-500">{mode.icon}</div>
                            <h4 className="text-white font-black text-2xl mb-2">{mode.name}</h4>
                            <p className="text-slate-400 text-sm font-medium leading-relaxed max-w-[80%]">{mode.desc}</p>
                         </button>
                       ))}
                    </div>
                  )}
                </div>
                
                <div className="bg-slate-950 p-6 flex justify-between items-center text-[10px] text-slate-600 font-black uppercase tracking-[0.3em] border-t border-slate-800/50">
                  <span>Utopia Builders - Simulation Paused</span>
                  <div className="flex gap-4">
                    <span>Alpha Build 2.4.0</span>
                    <span className="text-indigo-500/50">AIS-CORE-TRANSITION</span>
                  </div>
                </div>
             </div>
          </div>
        )}

        {/* Knowledge Hub Quiz Modal */}
        {activeQuiz && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-[110] backdrop-blur-xl pointer-events-auto">
            <div className="bg-slate-900 border-2 border-teal-500 w-full max-w-lg rounded-3xl shadow-[0_0_50px_rgba(45,212,191,0.3)] overflow-hidden">
               <div className="bg-teal-600 p-6">
                 <h2 className="text-white font-black text-2xl">Knowledge Hub Quiz</h2>
                 <p className="text-teal-100 text-sm">Earn rewards for the city by sharing your eco-knowledge!</p>
               </div>
               <div className="p-8">
                 <p className="text-white text-lg font-medium mb-6 leading-relaxed">
                   {activeQuiz.question}
                 </p>
                 <div className="grid grid-cols-1 gap-3">
                   {activeQuiz.options.map((option, i) => (
                     <button
                       key={i}
                       onClick={() => onQuizAnswer(i === activeQuiz.correctIndex)}
                       className="w-full p-4 text-left bg-slate-800 hover:bg-teal-900/40 border-2 border-slate-700 hover:border-teal-500 text-slate-200 rounded-2xl transition-all font-medium"
                     >
                       {i+1}. {option}
                     </button>
                   ))}
                 </div>
                 <button onClick={() => onQuizAnswer(false)} className="mt-6 text-slate-500 hover:text-white text-xs font-bold uppercase tracking-widest w-full text-center">Close Quiz</button>
               </div>
            </div>
          </div>
        )}

        {/* Community Pulse Big Notification */}
        {activePulse && gameMode !== GameMode.Event && (
          <div className="fixed inset-0 bg-indigo-950/80 flex items-center justify-center p-4 z-[120] backdrop-blur-xl animate-fade-in pointer-events-auto">
             <div className="bg-slate-900 border-4 border-indigo-400 w-full max-w-2xl rounded-[50px] shadow-[0_0_150px_rgba(129,140,248,0.7)] overflow-hidden scale-110 md:scale-100">
                <div className="relative h-64 bg-indigo-600 flex flex-col items-center justify-center overflow-hidden">
                  <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_white_1px,_transparent_1px)] bg-[size:30px_30px]"></div>
                  <div className="text-9xl animate-bounce drop-shadow-2xl">🏆</div>
                  <div className="absolute bottom-4 text-white/50 font-black tracking-[1em] uppercase text-xs">Achievement</div>
                </div>
                <div className="p-12 text-center">
                  <h2 className="text-indigo-400 font-black text-sm uppercase tracking-[0.5em] mb-4 font-mono">Citywide Milestone Reached</h2>
                  <h1 className="text-white text-5xl font-black mb-6 leading-none tracking-tighter drop-shadow-lg">{activePulse.title}</h1>
                  <p className="text-indigo-100 text-xl mb-10 leading-relaxed italic opacity-90">"{activePulse.description}"</p>
                  
                  <div className="bg-indigo-950/60 p-8 rounded-[40px] border-2 border-indigo-700/30 mb-10 shadow-inner">
                    <p className="text-indigo-300 text-xs font-black uppercase tracking-widest mb-3">Community Impact:</p>
                    <p className="text-white text-2xl font-serif italic text-indigo-100">{activePulse.accomplishment}</p>
                  </div>

                  <div className="flex gap-4">
                    <button 
                      onClick={() => onPulseDismiss(true)}
                      className="flex-1 bg-indigo-500 hover:bg-indigo-400 text-white font-black py-5 rounded-2xl transition-transform hover:scale-[1.02] active:scale-95 shadow-lg flex flex-col items-center"
                    >
                      <span className="text-lg leading-none">Visit Community & Celebrate</span>
                      <span className="text-[10px] font-bold opacity-70 mt-1">Impact: +{activePulse.equityImpact} Equity, +{activePulse.wellbeingImpact} Wellbeing</span>
                    </button>
                    <button 
                      onClick={() => onPulseDismiss(false)}
                      className="bg-slate-800 hover:bg-slate-700 text-slate-400 px-6 rounded-2xl font-bold text-sm"
                    >
                      Later
                    </button>
                  </div>
                </div>
             </div>
          </div>
        )}
      </div>
      
      {/* Top Bar: Stats & Goal */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-start pointer-events-auto gap-2 w-full max-w-full">
        
        {/* Expanded Stats */}
        <div className="bg-gray-900/90 text-white p-2 md:p-3 rounded-xl border border-gray-700 shadow-2xl backdrop-blur-md flex flex-col gap-2 w-full md:w-auto">
          <div className="flex gap-4 md:gap-6 items-center justify-between border-b border-gray-800 pb-2">
            <div className="flex flex-col">
              <span className="text-[8px] md:text-[10px] text-gray-400 uppercase font-bold tracking-widest">Treasury</span>
              <span className="text-lg md:text-2xl font-black text-green-400 font-mono drop-shadow-md">${stats.money.toLocaleString()}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[8px] md:text-[10px] text-gray-400 uppercase font-bold tracking-widest">{dimension === Dimension.Nether ? 'Hostile Citizens' : 'Citizens'}</span>
              <span className="text-base md:text-xl font-bold text-blue-300 font-mono drop-shadow-md">{stats.population.toLocaleString()}</span>
            </div>
            <div className="flex flex-col items-end">
               <span className="text-[8px] md:text-[10px] text-gray-400 uppercase font-bold tracking-widest">Day</span>
               <span className="text-base md:text-lg font-bold text-white font-mono">{stats.day}</span>
            </div>
          </div>
          
          <div className="grid grid-cols-3 gap-3">
             <StatMeter label="Sustainability" value={stats.sustainability} color="bg-emerald-500" icon="🌿" />
             <StatMeter label="Equality" value={stats.equity} color="bg-pink-500" icon="⚖️" />
             <StatMeter 
               label={dimension === Dimension.Nether ? "Hostility" : "Wellbeing"} 
               value={dimension === Dimension.Nether ? 100 - stats.wellbeing : stats.wellbeing} 
               color={dimension === Dimension.Nether ? "bg-red-600" : "bg-amber-500"} 
               icon={dimension === Dimension.Nether ? "💢" : "✨"} 
             />
          </div>
        </div>

        {/* AI Goal Panel */}
        <div className={`w-full md:w-80 bg-indigo-900/90 text-white rounded-xl border-2 border-indigo-500/50 shadow-[0_0_20px_rgba(99,102,241,0.4)] backdrop-blur-md overflow-hidden transition-all ${!aiEnabled ? 'opacity-80 grayscale-[0.5]' : ''}`}>
          <div className="bg-indigo-800/80 px-3 md:px-4 py-1.5 md:py-2 flex justify-between items-center border-b border-indigo-600">
            <span className="font-bold uppercase text-[10px] md:text-xs tracking-widest flex items-center gap-2 shadow-sm">
              {aiEnabled ? (
                <>
                  <span className={`w-2 h-2 rounded-full ${isGeneratingGoal ? 'bg-yellow-400 animate-ping' : 'bg-cyan-400 animate-pulse'}`}></span>
                  Social Impact Goal
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-green-400"></span>
                  Sandbox
                </>
              )}
            </span>
            {isGeneratingGoal && aiEnabled && <span className="text-[10px] animate-pulse text-yellow-300 font-mono">Simulating...</span>}
          </div>
          
          <div className="p-3 md:p-4">
            {aiEnabled ? (
              currentGoal ? (
                <>
                  <p className="text-xs md:text-sm font-medium text-indigo-100 mb-2 md:mb-3 leading-tight drop-shadow font-serif">"{currentGoal.description}"</p>
                  
                  <div className="flex justify-between items-center mt-1 md:mt-2 bg-indigo-950/60 p-1.5 md:p-2 rounded-lg border border-indigo-700/50">
                    <div className="text-[10px] md:text-xs text-gray-300 uppercase font-bold tracking-tighter">
                      Target: <span className="font-mono text-white">
                        {currentGoal.targetType === 'building_count' ? BUILDINGS[currentGoal.buildingType!].name : 
                         currentGoal.targetType === 'money' ? '$' : 
                         currentGoal.targetType === 'sustainability' ? '🌿' : 
                         currentGoal.targetType === 'equity' ? '⚖️' :
                         currentGoal.targetType === 'wellbeing' ? '✨' : 'Pop.'} {currentGoal.targetValue}{currentGoal.targetType.length > 5 ? '%' : ''}
                      </span>
                    </div>
                    <div className="text-[10px] md:text-xs text-yellow-300 font-bold font-mono bg-yellow-900/50 px-2 py-0.5 rounded border border-yellow-600/50">
                      +${currentGoal.reward}
                    </div>
                  </div>
  
                  {currentGoal.completed && (
                    <button
                      onClick={onClaimReward}
                      className="mt-2 md:mt-3 w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold py-1.5 md:py-2 px-4 rounded shadow-[0_0_15px_rgba(16,185,129,0.6)] transition-all animate-bounce text-xs md:text-sm uppercase tracking-wide border border-emerald-400/50"
                    >
                      Make an Impact
                    </button>
                  )}
                </>
              ) : (
                <div className="text-xs md:text-sm text-gray-400 py-2 italic flex items-center gap-2">
                  <svg className="animate-spin h-3 w-3 md:h-4 md:w-4 text-indigo-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Mapping societal needs...
                </div>
              )
            ) : (
              <div className="text-xs md:text-sm text-indigo-200/70 py-1">
                 <p className="mb-1">Community sandbox active.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Bar: Tools & News */}
      <div className="flex flex-col-reverse md:flex-row md:justify-between md:items-end pointer-events-auto mt-auto gap-2 w-full max-w-full">
        <div className="flex gap-1 md:gap-2 bg-gray-900/80 p-1 md:p-2 pl-3 pb-3 rounded-2xl border border-gray-600/50 backdrop-blur-xl shadow-2xl w-full md:w-auto overflow-x-auto justify-start md:justify-start">
          <div className="flex gap-1 md:gap-2 min-w-max px-1">
            {activeTools.map((type) => (
              <ToolButton
                key={type}
                type={type}
                isSelected={selectedTool === type}
                onClick={() => onSelectTool(type)}
                money={stats.money}
              />
            ))}
          </div>
          <div className="text-[8px] text-gray-500 uppercase writing-mode-vertical flex items-center justify-center font-bold tracking-widest border-l border-gray-700 pl-1 ml-1 select-none">Impact</div>
        </div>

        {/* News Feed */}
        <div className="w-full md:w-80 h-32 md:h-48 bg-black/80 text-white rounded-xl border border-gray-700/80 backdrop-blur-xl shadow-2xl flex flex-col overflow-hidden relative">
          <div className="bg-gray-800/90 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-gray-300 border-b border-gray-600 flex justify-between items-center">
            <span>Community Pulse</span>
            <span className={`w-1.5 h-1.5 rounded-full ${aiEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-gray-500'}`}></span>
          </div>
          
          <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(to_bottom,rgba(255,255,255,0)_50%,rgba(0,0,0,0.1)_50%)] bg-[length:100%_4px] opacity-20 z-20"></div>
          
          <div ref={newsRef} className="flex-1 overflow-y-auto p-2 md:p-3 space-y-2 text-[10px] md:text-xs font-mono scroll-smooth mask-image-b z-10">
            {newsFeed.length === 0 && <div className="text-gray-500 italic text-center mt-10">Listening to city voices...</div>}
            {newsFeed.map((news) => (
              <div key={news.id} className={`
                border-l-2 pl-2 py-1 transition-all animate-fade-in leading-tight relative
                ${news.type === 'positive' ? 'border-green-500 text-green-200 bg-green-900/10' : ''}
                ${news.type === 'negative' ? 'border-red-500 text-red-200 bg-red-900/10' : ''}
                ${news.type === 'neutral' ? 'border-blue-400 text-blue-100 bg-blue-900/10' : ''}
                ${news.type === 'sel' ? 'border-pink-500 text-pink-100 bg-pink-900/20 italic' : ''}
                ${news.type === 'announcement' ? 'border-yellow-400 text-yellow-100 bg-yellow-900/30' : ''}
              `}>
                <span className="opacity-70 text-[8px] absolute top-0.5 right-1">{new Date(Number(news.id.split('.')[0])).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                {news.text}
              </div>
            ))}
          </div>
        </div>

      </div>
      
      <div className="absolute bottom-1 right-2 md:right-4 text-[8px] md:text-[9px] text-white/30 font-mono text-right pointer-events-auto">
        Utopia Builders - Sustainable Ed.
      </div>
    </div>
  );
};

export default UIOverlay;