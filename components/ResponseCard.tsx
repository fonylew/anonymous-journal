import React from 'react';
import { AIAnalysisResponse } from '../types';

interface ResponseCardProps {
  data: AIAnalysisResponse;
  mood: number;
}

export const ResponseCard: React.FC<ResponseCardProps> = ({ data, mood }) => {
  return (
    <div className="animate-fade-in-up mt-6 w-full">
      <div className="bg-white/40 backdrop-blur-md rounded-2xl p-6 border border-white/60 shadow-lg">
        <h3 className="text-slate-700 font-medium mb-3 text-center text-lg">Response & Insights</h3>
        
        <p className="text-slate-800 leading-relaxed text-base font-medium italic text-center mb-6">
          "{data.response}"
        </p>

        <div className="flex flex-wrap gap-2 justify-center text-xs sm:text-sm">
          <div className="px-3 py-1.5 bg-slate-200/50 rounded-lg text-slate-600 font-medium border border-slate-300/30">
            <span className="opacity-60 mr-1">Chief Complaints:</span> 
            <span className="text-slate-800">{data.chief_complaints}</span>
          </div>
          
          <div className="px-3 py-1.5 bg-slate-200/50 rounded-lg text-slate-600 font-medium border border-slate-300/30">
            <span className="opacity-60 mr-1">Mood Rating:</span>
            <span className="text-slate-800">{mood}/5</span>
          </div>
        </div>

        {data.question && (
          <div className="mt-4 p-3 bg-blue-50/50 rounded-xl border border-blue-100/50 text-center">
             <span className="text-blue-800/70 text-xs font-semibold uppercase tracking-wider block mb-1">Identified Question</span>
             <p className="text-blue-900 text-sm">{data.question}</p>
          </div>
        )}
      </div>
    </div>
  );
};
