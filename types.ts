export enum MoodRating {
  VerySad = 1,
  Sad = 2,
  Neutral = 3,
  Happy = 4,
  VeryHappy = 5,
}

export interface AIAnalysisResponse {
  response: string;
  chief_complaints: string;
  question: string | null;
}

export interface PubSubPayload {
  timestamp: string;
  mood_rating: number;
  journal: string;
  chief_complaints: string;
  response: string;
  question: string | null;
}

export type AppStatus = 'idle' | 'analyzing' | 'publishing' | 'success' | 'error';
