import React, { useState } from 'react';
import { MoodSelector } from './components/MoodSelector';
import { ResponseCard } from './components/ResponseCard';
import { analyzeJournalEntry } from './services/geminiService';
import { AppStatus, AIAnalysisResponse, PubSubPayload } from './types';

// Simple icons using SVG
const SparkleIcon = () => (
  <svg className="w-5 h-5 text-white/80" fill="currentColor" viewBox="0 0 20 20">
    <path d="M10 2a.75.75 0 01.75.75v5.59l5.59.75a.75.75 0 010 1.48l-5.59.75v5.59a.75.75 0 01-1.5 0v-5.59l-5.59-.75a.75.75 0 010-1.48l5.59-.75V2.75A.75.75 0 0110 2z" />
  </svg>
);

const Spinner = () => (
  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
  </svg>
);

const App: React.FC = () => {
  const [mood, setMood] = useState<number | null>(null);
  const [journalText, setJournalText] = useState('');
  const [status, setStatus] = useState<AppStatus>('idle');
  const [aiResult, setAiResult] = useState<AIAnalysisResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!mood || !journalText.trim()) {
      setErrorMsg("Please select a mood and write a journal entry.");
      return;
    }

    setStatus('analyzing');
    setErrorMsg(null);
    setAiResult(null);

    try {
      // Step 1: AI Processing
      const analysis = await analyzeJournalEntry(journalText);
      
      // Update UI partially to show progress
      setStatus('publishing');

      // Step 2: Construct Payload
      const payload: PubSubPayload = {
        timestamp: new Date().toISOString(),
        mood_rating: mood,
        journal: journalText,
        chief_complaints: analysis.chief_complaints,
        response: analysis.response,
        question: analysis.question,
      };

      try {
        const response = await fetch('/api/process-and-publish', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        });
        const result = await response.json();
        console.log("Saved to Cloud:", result);
      } catch (error) {
        console.error("Failed to save:", error);
      }

      setAiResult(analysis);
      setStatus('success');
    } catch (e) {
      console.error(e);
      setErrorMsg("Something went wrong. Please try again.");
      setStatus('error');
    }
  };

  const getButtonText = () => {
    switch (status) {
      case 'analyzing': return 'AI is thinking...';
      case 'publishing': return 'Syncing to Cloud...';
      case 'success': return 'Submitted';
      default: return 'Submit';
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-rose-100 via-purple-100 to-cyan-100 flex items-center justify-center p-4">
      
      {/* Main Glass Container */}
      <div className="w-full max-w-lg bg-white/30 backdrop-blur-xl border border-white/60 rounded-3xl shadow-2xl p-6 sm:p-8 transition-all duration-500">
        
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-semibold text-slate-800 tracking-tight mb-1">Anonymous Journal</h1>
          <p className="text-slate-500 text-sm">Safe space to vent. AI powered insights.</p>
        </div>

        {/* Mood Selection */}
        <MoodSelector 
          selectedMood={mood} 
          onSelect={setMood} 
          disabled={status === 'analyzing' || status === 'publishing' || status === 'success'}
        />

        {/* Journal Input */}
        <div className="mb-6">
           <label className="block text-slate-600 text-sm font-medium mb-2 pl-1">
             Write it all out. Vent your thoughts here...
           </label>
           <textarea
             value={journalText}
             onChange={(e) => setJournalText(e.target.value)}
             disabled={status === 'analyzing' || status === 'publishing' || status === 'success'}
             placeholder="Today was incredibly stressful..."
             className="w-full h-40 p-4 rounded-2xl bg-white/50 border border-white/60 text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:bg-white/70 transition-all resize-none text-sm sm:text-base shadow-inner"
           />
        </div>

        {/* Error Message */}
        {errorMsg && (
          <div className="mb-4 p-3 bg-red-100/80 border border-red-200 text-red-600 rounded-xl text-sm text-center">
            {errorMsg}
          </div>
        )}

        {/* Submit Button */}
        {status !== 'success' && (
          <button
            onClick={handleSubmit}
            disabled={status !== 'idle' && status !== 'error'}
            className={`
              w-full py-3.5 px-6 rounded-xl font-semibold text-white shadow-lg flex items-center justify-center gap-2 transition-all duration-300
              ${status === 'idle' || status === 'error'
                ? 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:shadow-blue-500/30 hover:-translate-y-0.5 active:scale-95' 
                : 'bg-slate-400 cursor-wait'
              }
            `}
          >
            {(status === 'analyzing' || status === 'publishing') && <Spinner />}
            {getButtonText()}
          </button>
        )}

        {/* Success/Result View */}
        {status === 'success' && aiResult && mood && (
          <ResponseCard data={aiResult} mood={mood} />
        )}

         {/* Reset Button (Only appears after success) */}
         {status === 'success' && (
           <button 
             onClick={() => {
               setStatus('idle');
               setMood(null);
               setJournalText('');
               setAiResult(null);
             }}
             className="mt-6 w-full py-3 text-slate-500 text-sm hover:text-slate-700 font-medium transition-colors"
           >
             Write another entry
           </button>
         )}

      </div>

      {/* Decorative background sparkle */}
      <div className="fixed bottom-8 right-8 animate-pulse">
        <SparkleIcon />
      </div>
    </div>
  );
};

export default App;
