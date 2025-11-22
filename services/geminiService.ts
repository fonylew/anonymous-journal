import { GoogleGenAI, Type, Schema } from "@google/genai";
import { AIAnalysisResponse } from "../types";

const apiKey = process.env.API_KEY;

// Initialize the client
const ai = new GoogleGenAI({ apiKey: apiKey });

const ANALYSIS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    response: {
      type: Type.STRING,
      description: "A short, encouraging response or advice (max 2 sentences).",
    },
    chief_complaints: {
      type: Type.STRING,
      description: "Comma-separated string of extracted chief complaints (e.g., 'work stress, insomnia').",
    },
    question: {
      type: Type.STRING,
      description: "A question extracted from the user's journal if present, otherwise null or empty string.",
      nullable: true,
    },
  },
  required: ["response", "chief_complaints"],
};

export const analyzeJournalEntry = async (journalText: string): Promise<AIAnalysisResponse> => {
  try {
    const modelId = 'gemini-3-pro-preview'; 

    const response = await ai.models.generateContent({
      model: modelId,
      contents: journalText,
      config: {
        systemInstruction: "You are a supportive therapist. Analyze the user's journal. Provide a short, encouraging response or advice (max 2 sentences). Extract 'chief complaints' as a comma-separated string. If the user asks a question, extract it.",
        responseMimeType: "application/json",
        responseSchema: ANALYSIS_SCHEMA,
        // We use a higher thinking budget for the Pro model to ensure deep understanding of sentiment
        thinkingConfig: { thinkingBudget: 1024 }, 
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error("No response text from Gemini");
    }

    const parsed = JSON.parse(text) as AIAnalysisResponse;
    return parsed;

  } catch (error) {
    console.error("Gemini Analysis Failed:", error);
    throw error;
  }
};
