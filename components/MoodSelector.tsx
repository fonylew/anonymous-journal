import React from 'react';
import { MoodRating } from '../types';

interface MoodSelectorProps {
  selectedMood: number | null;
  onSelect: (mood: number) => void;
  disabled: boolean;
}

const moods = [
  { value: MoodRating.VerySad, emoji: '😢', label: 'Very Sad' },
  { value: MoodRating.Sad, emoji: '☹️', label: 'Sad' },
  { value: MoodRating.Neutral, emoji: '😐', label: 'Neutral' },
  { value: MoodRating.Happy, emoji: '🙂', label: 'Good' },
  { value: MoodRating.VeryHappy, emoji: '😄', label: 'Great' },
];

export const MoodSelector: React.FC<MoodSelectorProps> = ({ selectedMood, onSelect, disabled }) => {
  return (
    <div className="w-full mb-6">
      <label className="block text-slate-600 text-sm font-medium mb-3 text-center">
        How are you feeling today?
      </label>
      <div className="flex justify-between items-center gap-2 bg-white/40 p-2 rounded-2xl border border-white/50">
        {moods.map((m) => {
          const isSelected = selectedMood === m.value;
          return (
            <button
              key={m.value}
              onClick={() => onSelect(m.value)}
              disabled={disabled}
              className={`
                relative group flex items-center justify-center text-2xl sm:text-3xl w-10 h-10 sm:w-12 sm:h-12 rounded-xl transition-all duration-200
                ${isSelected 
                  ? 'bg-blue-500/20 scale-110 shadow-inner ring-2 ring-blue-400/30' 
                  : 'hover:bg-white/60 hover:scale-105'
                }
                ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
              `}
              aria-label={m.label}
              title={m.label}
            >
              <span className={`transform transition-transform ${isSelected ? 'scale-110' : ''}`}>
                {m.emoji}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
