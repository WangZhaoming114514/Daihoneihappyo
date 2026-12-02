import React from 'react';
import { TurningPointEvent } from '../types/game';
import { retroAudio } from '../audio/retroAudio';

interface TurningPointModalProps {
  event: TurningPointEvent;
  onChoose: (choiceId: string) => void;
}

export const TurningPointModal: React.FC<TurningPointModalProps> = ({ event, onChoose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-[#221D18]/65 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl paper-sheet border-2 border-[#221D18] shadow-[6px_6px_0_rgba(34,29,24,0.35)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#221D18] pb-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`border px-2 py-0.5 text-xs font-bold ${
                event.diverged
                  ? 'border-[#1E3A52] text-[#1E3A52] bg-[#FBF6E8]'
                  : 'border-[#AD261F] text-[#AD261F] bg-[#FBF6E8]'
              }`}
            >
              {event.category === 'DIVERGENCE'
                ? event.diverged
                  ? '历史分歧触发'
                  : '历史轨迹锁定'
                : '必然历史事件'}
            </span>
            <span className="text-xs font-mono-tabular text-[#221D18] font-bold">
              推演回合：{event.dateLabel}
            </span>
            <span className="text-xs font-mono-tabular text-[#564C40]">
              （{event.historicalDateNote}）
            </span>
          </div>
          <span className="text-xs font-serif-archive font-bold text-[#AD261F]">大本营紧急御前电报</span>
        </div>

        <h2 className="font-serif-archive font-black text-xl text-[#221D18] leading-snug">
          {event.title}
        </h2>

        <p className="text-sm text-[#221D18] leading-relaxed">{event.summary}</p>

        <div className="p-3 border border-[#221D18]/30 bg-[#EFE5CA]/80 text-xs text-[#564C40] leading-relaxed">
          <span className="font-bold text-[#221D18]">因果判定依据：</span>
          {event.politicalCause}
        </div>

        <div className="space-y-2 pt-1">
          {event.choices.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                retroAudio.playStampThud();
                onChoose(c.id);
              }}
              className="w-full text-left p-3 border-2 border-[#221D18] bg-[#FBF6E8] hover:bg-[#EFE5CA] transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-serif-archive font-bold text-sm text-[#221D18]">{c.label}</span>
                <span className="border border-[#AD261F] text-[#AD261F] px-2 py-0.5 text-[11px] font-bold shrink-0">
                  {c.sealTag}
                </span>
              </div>
              <p className="text-xs text-[#564C40]">{c.description}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
