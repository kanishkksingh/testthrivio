
import { GoogleGenAI, Type } from "@google/genai";

// Initialize Gemini API with the environment variable
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const parseNaturalLanguageTask = async (input: string): Promise<{
  title: string;
  date: string;
  time?: string;
  priority: 'high' | 'medium' | 'low';
  category: string;
  description?: string;
  durationMinutes?: number;
} | null> => {
  const createFallbackTask = () => ({
    title: input,
    date: new Date().toISOString().split('T')[0],
    priority: 'medium' as const,
    category: 'General'
  });

  if (!process.env.API_KEY) {
    console.warn("Gemini API Key missing - Using fallback");
    return createFallbackTask();
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Extract task details from this input: "${input}". 
      Today is ${new Date().toISOString()}.
      Return JSON matching the schema. 
      
      CRITICAL INSTRUCTION FOR TIME:
      If a time is mentioned (e.g., "6pm", "at 5", "in the morning"), convert it STRICTLY to 24-hour format "HH:mm" (e.g., "18:00", "05:00").
      
      CRITICAL INSTRUCTION FOR DURATION:
      If a duration is mentioned (e.g., "for 20 mins", "25m", "1 hour"), extract it as 'durationMinutes' (integer).
      
      If date is relative (e.g., 'tomorrow'), calculate the ISO string YYYY-MM-DD. 
      Default priority is 'medium'. Default category is 'General'.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            date: { type: Type.STRING, description: "ISO 8601 Date string YYYY-MM-DD" },
            time: { type: Type.STRING, description: "HH:mm format 24h (e.g. 14:30)" },
            priority: { type: Type.STRING, enum: ["high", "medium", "low"] },
            category: { type: Type.STRING },
            durationMinutes: { type: Type.NUMBER, description: "Duration in minutes if specified (e.g. 25)" }
          },
          required: ["title", "date", "priority", "category"]
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
    return createFallbackTask();
  } catch (error) {
    console.warn("Gemini NLP Error (likely quota exceeded or network issue): using fallback.", error);
    return createFallbackTask();
  }
};

export const getMotivation = async (pendingCount: number): Promise<string> => {
  if (!process.env.API_KEY) return "Focus on the essential.";

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Generate a very short (max 10 words), futuristic, stoic, and emotionally intelligent motivational quote for a user who has ${pendingCount} tasks left today. Do not use emojis.`,
    });
    return response.text || "Stay focused.";
  } catch (error) {
    return "Stay focused.";
  }
};

export const getWeeklySummary = async (completed: number, total: number): Promise<string> => {
  if (!process.env.API_KEY) return "You are making steady progress.";

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Analyze this productivity data: ${completed} completed out of ${total} tasks this week. 
      Provide a 1-sentence executive summary in a professional, elegant tone.`,
    });
    return response.text || "Productivity is stable.";
  } catch (error) {
    return "Productivity is stable.";
  }
};

export const generateFitnessPlan = async (
  userProfile: { age: string; height: string; weight: string; gender: string },
  equipment: string[],
  goal: string[],
  frequency: number,
  notes: string
): Promise<any> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing. Please add API_KEY to Vercel Environment Variables.");
  }

  try {
    const prompt = `
      Act as an elite strength and conditioning coach. Create a highly personalized workout plan.
      
      USER PROFILE:
      - Biometrics: ${userProfile.age} years old, ${userProfile.gender}, ${userProfile.height}cm, ${userProfile.weight}kg.
      - Goals: ${goal.join(', ')}.
      - Equipment Available: ${equipment.join(', ')}.
      - Frequency: ${frequency} days per week.
      - Notes/Limitations: ${notes || "None"}.

      INSTRUCTIONS:
      1. Create a split suitable for ${frequency} days (e.g., Full Body, Upper/Lower, PPL).
      2. "videoQuery" should be a short string to search YouTube for proper form (e.g. "dumbbell bench press form").
      3. "rest" should be in seconds (integer).
      
      OUTPUT FORMAT:
      Return ONLY raw JSON. Do NOT use Markdown code blocks. Do NOT add introductory text.
      
      JSON STRUCTURE:
      {
        "planName": "String (Creative title)",
        "goalSummary": "String (Brief explanation of why this plan works)",
        "schedule": [
          {
            "day": "String (e.g. 'Day 1 - Upper Power')",
            "focus": "String (Target muscles)",
            "exercises": [
              { 
                "name": "String", 
                "sets": "String (e.g. '3')", 
                "reps": "String (e.g. '8-12')", 
                "rest": Number (seconds), 
                "videoQuery": "String" 
              }
            ]
          }
        ]
      }
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });
    
    const text = typeof response.text === 'string' ? response.text : "";
    console.log("Raw AI Response:", text);

    // --- BULLETPROOF SCRUBBER ---
    // 1. Remove Markdown backticks
    let cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();

    // 2. Find the valid JSON object bounds
    const firstBrace = cleanText.indexOf('{');
    const lastBrace = cleanText.lastIndexOf('}');

    if (firstBrace !== -1 && lastBrace !== -1) {
      cleanText = cleanText.substring(firstBrace, lastBrace + 1);
    }

    // 3. Parse
    try {
      const plan = JSON.parse(cleanText);
      
      // Basic Validation
      if (!plan.schedule || !Array.isArray(plan.schedule)) {
         throw new Error("Invalid structure: Missing 'schedule' array");
      }

      return plan;
    } catch (parseError) {
      console.error("JSON Parse Failed:", parseError);
      throw new Error("Failed to parse AI response. Please try again.");
    }

  } catch (error: any) {
    console.error("Fitness generation API call failed", error);
    throw new Error(error.message || "Unknown AI Generation Error");
  }
};

export const generateMonthlyReport = async (stats: any): Promise<string> => {
  if (!process.env.API_KEY) return "AI Analysis unavailable without API Key.";

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Act as a high-performance executive coach. Analyze this monthly user data: ${JSON.stringify(stats)}.
      
      Provide a report in this exact format:
      
      OBSERVATIONS:
      1. [Point 1]
      2. [Point 2]
      3. [Point 3]

      DIRECTIVE:
      [One concrete, actionable improvement for next month]
      
      Tone: Direct, professional, minimal fluff. No emojis.`,
    });
    return response.text || "Analysis failed.";
  } catch (error) {
    console.error("Report generation failed", error);
    return "Unable to generate report at this time.";
  }
};
