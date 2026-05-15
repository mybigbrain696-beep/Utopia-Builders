/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { GoogleGenAI, Type } from "@google/genai";
import { AIGoal, BuildingType, CityStats, Grid, NewsItem } from "../types";
import { BUILDINGS } from "../constants";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

const modelId = 'gemini-3-flash-preview';

// --- Goal Generation ---

// @google/genai-schema-fix: The `Schema` type is not exported from @google/genai. Use a const object for the schema.
const goalSchema = {
  type: Type.OBJECT,
  properties: {
    description: {
      type: Type.STRING,
      description: "A short, creative description of the goal focused on sustainability, social equity, or emotional learning. Written for middle schoolers.",
    },
    targetType: {
      type: Type.STRING,
      enum: ['population', 'money', 'building_count', 'sustainability', 'equity', 'wellbeing'],
      description: "The metric to track.",
    },
    targetValue: {
      type: Type.INTEGER,
      description: "The target numeric value to reach.",
    },
    buildingType: {
      type: Type.STRING,
      enum: [BuildingType.Residential, BuildingType.EcoPower, BuildingType.CommunityCenter, BuildingType.UrbanFarm, BuildingType.InclusivePlayground, BuildingType.PublicLibrary, BuildingType.Office, BuildingType.Road, BuildingType.ShoppingMall, BuildingType.SellingPlace],
      description: "Required if targetType is building_count.",
    },
    reward: {
      type: Type.INTEGER,
      description: "Monetary reward for completion.",
    },
  },
  required: ['description', 'targetType', 'targetValue', 'reward'],
};

export const generateCityGoal = async (stats: CityStats, grid: Grid): Promise<AIGoal | null> => {
  // Count buildings
  const counts: Record<string, number> = {};
  grid.flat().forEach(tile => {
    counts[tile.buildingType] = (counts[tile.buildingType] || 0) + 1;
  });

  const context = `
    Current City Stats:
    Day: ${stats.day}
    Money: $${stats.money}
    Population: ${stats.population}
    Sustainability Score: ${stats.sustainability}/100
    Equity Score: ${stats.equity}/100
    Wellbeing Score: ${stats.wellbeing}/100
    Buildings: ${JSON.stringify(counts)}
  `;

  const prompt = `You are a Social-Emotional Learning advisor for a city building game designed for middle schoolers. 
  Your mission is to help create a sustainable and inclusive metropolis.
  Focus on goals that reduce inequality for LGBTQ+ individuals and low-income families.
  Based on the current city stats, generate a goal that encourages emotional intelligence, environmental awareness, or social justice.
  Keep descriptions helpful, empathetic, and age-appropriate for 11-14 year olds. Return JSON.`;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: `${context}\n${prompt}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: goalSchema,
        temperature: 0.7,
      },
    });

    if (response.text) {
      const goalData = JSON.parse(response.text) as Omit<AIGoal, 'completed'>;
      return { ...goalData, completed: false };
    }
  } catch (error) {
    console.error("Error generating goal:", error);
  }
  return null;
};

// --- News Feed Generation ---

const newsSchema = {
  type: Type.OBJECT,
  properties: {
    text: { type: Type.STRING, description: "A headline representing life in the city, often involving a social or emotional scenario." },
    type: { type: Type.STRING, enum: ['positive', 'negative', 'neutral', 'sel'] },
  },
  required: ['text', 'type'],
};

export const generateNewsEvent = async (stats: CityStats, recentAction: string | null): Promise<NewsItem | null> => {
  const context = `City Stats - Pop: ${stats.population}, Sustainability: ${stats.sustainability}, Equity: ${stats.equity}. ${recentAction ? `Recent Action: ${recentAction}` : ''}`;
  const prompt = `Generate a news headline for an inclusive eco-city. 
  Focus on inclusivity for LGBTQ+ and low-income citizens.
  Include "SEL" (Social-Emotional Learning) events occasionally (e.g., neighbors resolving a conflict, students starting a recycling club).
  Make them inspiring or thought-provoking for middle school students.`;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: `${context}\n${prompt}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: newsSchema,
        temperature: 1.0,
      },
    });

    if (response.text) {
      const data = JSON.parse(response.text);
      return {
        id: Date.now().toString() + Math.random(),
        text: data.text,
        type: data.type,
      };
    }
  } catch (error) {
    console.error("Error generating news:", error);
  }
  return null;
};

// --- Citizen Interaction ---

import { CitizenCall, QuizQuestion, Dimension } from "../types";

const callSchema = {
  type: Type.OBJECT,
  properties: {
    callerName: { type: Type.STRING },
    scenario: { type: Type.STRING },
    community: { type: Type.STRING, enum: ['LGBTQ+', 'Low-Income', 'Youth', 'Elderly', 'Nether Hostile'] },
    initialMessage: { type: Type.STRING }
  },
  required: ['callerName', 'scenario', 'community', 'initialMessage']
};

export const generateCitizenCall = async (stats: CityStats, grid: Grid, dimension: Dimension = Dimension.Overworld): Promise<CitizenCall | null> => {
  // Count buildings for context
  const counts: Record<string, number> = {};
  grid.flat().forEach(tile => {
    counts[tile.buildingType] = (counts[tile.buildingType] || 0) + 1;
  });

  const isNether = dimension === Dimension.Nether;
  const context = `
    Current Dimension: ${dimension}
    City Stats: Pop ${stats.population}, Money $${stats.money}, Sus ${stats.sustainability}, Equity ${stats.equity}, Wellbeing ${stats.wellbeing}.
    Existing Buildings: ${JSON.stringify(counts)}
    Available Building Types allowed in game: ${Object.keys(BUILDINGS).join(', ')}
  `;

  const isDiscrimination = Math.random() < 0.9;
  
  let prompt = '';
  if (isNether) {
    prompt = `You are generating a "Hostile Call" from the Nether in the game Utopia.
    The caller is a Piglin, Ghast, or Wither Skeleton.
    They are extremely hostile, demanding, and suspicious of the player's presence.
    The player has built structures (Nether Fortress, Bastions, etc.) and the "Hostility" (wellbeing) is ${100 - stats.wellbeing}.
    The higher the hostility, the more aggressive the caller is.
    SCENARIO IDEA: They want to protect their territory, they demand tribute, or they are threatening to sabotage the portal.
    Return JSON with name, scenario, community: 'Nether Hostile', and opening message.`;
  } else {
    prompt = `Generate a realistic citizen call scenario for the city builder "Utopia".
    A person from the LGBTQ+, low-income, youth, or elderly community is calling.
    Focus: ${isDiscrimination ? 'The caller is reporting a case of DISCRIMINATION or UNFAIRNESS (e.g., someone being excluded from a potential communal space, or Respect concerns).' : 'The caller has a community request or feedback.'}
    
    CONTEXT: If population is 0, this person is a "Potential Citizen" or "Community Advocate" looking to join but concerned about the current setup.
    
    CRITICAL: ONLY reference buildings or infrastructure that ACTUALLY EXIST in the current city (Existing Buildings list). 
    DO NOT hallucinate complex features like "bus stops", "subways", or "monorails" if they aren't built.
    The opening message should be natural, emotional, and use sentence case.
    Return JSON with name, scenario, community, and opening message.`;
  }

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: `${context}\n${prompt}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: callSchema,
        temperature: 0.9,
      },
    });

    if (response.text) {
      const data = JSON.parse(response.text);
      return {
        id: Date.now().toString(),
        callerName: data.callerName,
        scenario: data.scenario,
        community: data.community,
        resolved: false,
        history: [{ role: 'citizen', text: data.initialMessage }]
      };
    }
  } catch (error) {
    console.error("Error generating call:", error);
  }
  return null;
};

const quizSchema = {
  type: Type.OBJECT,
  properties: {
    question: { type: Type.STRING },
    options: { type: Type.ARRAY, items: { type: Type.STRING } },
    correctIndex: { type: Type.INTEGER },
    explanation: { type: Type.STRING },
    reward: { type: Type.INTEGER }
  },
  required: ['question', 'options', 'correctIndex', 'explanation', 'reward']
};

export const generateQuizQuestion = async (): Promise<QuizQuestion | null> => {
  const prompt = `Generate a multiple choice question for a middle school audience about sustainability, empathy, eco-friendly living, or social justice.
  Provide 3-4 options, indicate the correct index (0-based), provide a brief educational explanation, and a reward amount between 50 and 200.
  Example Topics: Recycling, Renewable Energy, Inclusivity, Biodiversity. Return JSON.`;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: quizSchema,
        temperature: 0.8,
      },
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
  } catch (error) {
    console.error("Error generating quiz:", error);
  }
  return null;
};

const pulseSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    description: { type: Type.STRING },
    accomplishment: { type: Type.STRING },
    equityImpact: { type: Type.INTEGER },
    wellbeingImpact: { type: Type.INTEGER }
  },
  required: ['title', 'description', 'accomplishment', 'equityImpact', 'wellbeingImpact']
};

export const generateCommunityPulse = async (stats: CityStats): Promise<any | null> => {
  const prompt = `Generate a "Community Pulse" update for Utopia.
  This is a RARE event highlighting a major accomplishment or positive deed by the citizens (e.g., a community-led garden blooming, a successful neighborhood mediation, or a milestone in renewable energy adoption).
  Return JSON with a title, a celebratory description, the specific accomplishment, and small positive impacts to equity (1-5) and wellbeing (1-5).`;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: `City Stats: Sustainability ${stats.sustainability}, Equity ${stats.equity}, Wellbeing ${stats.wellbeing}.\n${prompt}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: pulseSchema,
        temperature: 0.9,
      },
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
  } catch (error) {
    console.error("Error generating community pulse:", error);
  }
  return null;
};

export const getCitizenResponse = async (call: CitizenCall, playerMsg: string): Promise<string> => {
  const history = call.history.map(h => `${h.role === 'citizen' ? call.callerName : 'Player'}: ${h.text}`).join('\n');
  const prompt = `You are ${call.callerName}, a citizen of Utopia. 
  Your background: ${call.community}. 
  The situation: ${call.scenario}.
  The conversation so far:
  ${history}
  Player just said: "${playerMsg}"
  
  Respond as the citizen. If the player is being kind, empathetic, and offers a fair solution, start feeling better. 
  If they are being mean, dismissive, or repeatedly unhelpful, get more upset.
  
  RESOLUTION CRITERIA:
  - If the issue feels resolved by the player's kindness and logic, end your message with [RESOLVED].
  - If the player is being hostile, making the caller feel unsafe, or refusing to help after multiple attempts, end your message with [FAILED]. 
  
  Keep it concise and realistic for a middle school audience.`;

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
    });
    return response.text || "I'm having trouble connecting... [RESOLVED]";
  } catch (error) {
    console.error("Error getting citizen response:", error);
    return "I'm having trouble connecting... [RESOLVED]";
  }
};
