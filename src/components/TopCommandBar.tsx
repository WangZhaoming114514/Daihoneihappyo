import React from 'react';
import { BookOpen, Pause, Volume2, VolumeX } from 'lucide-react';
import { GameState } from '../types/game';

interface TopCommandBarProps {
  gameState: GameState;
  muted: boolean;
  onToggleMute: () => void;
  onOpenArchive: () => void;
  onPause: () => void;
}

export const TopCommandBar: React.FC<TopCommandBarProps> = ({
  gameState,
  muted,
  onToggleMute,
  onOpenArchive,
  onPause,
}) => {
  const { dateLabel, turn, morale, credibility, interserviceTrust, cabinetRealism } = gameState;

  return (
    <header className="w-full border-b-2 border-[#221D18] bg-[#E5D8B4] px-4 py-2 flex items-center justify-between gap-6">
      {/* Zone 1: Single-line title lockup */}
      <div className="flex items-baseline gap-2.5 whitespace-nowrap shrink-0">
        <span className="font-serif-archive font-black text-lg tracking-wide text-[#221D18]">
          大本营报道部档案室
        </span>
        <span className="text-xs font-mono-tabular text-[#564C40]">
          第{turn}回 · {dateLabel}
        </span>
      </div>

      {/* Zone 2: Four political & public gauges (unboxed tabular telemetry) */}
      <div className="hidden lg:flex items-center gap-6 text-xs whitespace-nowrap">
        <div className="flex items-center gap-1.5">
          <span className="text-[#564C40]">民间士气</span>
          <span className={`font-mono-tabular font-bold ${morale < 35 ? 'text-[#AD261F]' : 'text-[#221D18]'}`}>
            {morale}
          </span>
        </div>
        <span className="text-[#221D18]/25" aria-hidden="true">/</span>
        <div className="flex items-center gap-1.5">
          <span className="text-[#564C40]">发表公信</span>
          <span className={`font-mono-tabular font-bold ${credibility < 35 ? 'text-[#AD261F]' : 'text-[#221D18]'}`}>
            {credibility}
          </span>
        </div>
        <span className="text-[#221D18]/25" aria-hidden="true">/</span>
        <div className="flex items-center gap-1.5">
          <span className="text-[#564C40]">陆海互信</span>
          <span className={`font-mono-tabular font-bold ${interserviceTrust < 40 ? 'text-[#AD261F]' : 'text-[#4D5C37]'}`}>
            {interserviceTrust}
          </span>
        </div>
        <span className="text-[#221D18]/25" aria-hidden="true">/</span>
        <div className="flex items-center gap-1.5">
          <span className="text-[#564C40]">内阁务实</span>
          <span className="font-mono-tabular font-bold text-[#1E3A52]">
            {cabinetRealism}
          </span>
        </div>
      </div>

      {/* Zone 3: Action controls */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenArchive}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#221D18] bg-[#F7F0DC] hover:bg-[#EFE5CA] text-[#221D18] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>对照档案 ({gameState.archive.length})</span>
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? '开启音效' : '静音'}
          className="p-1.5 border border-[#221D18] bg-[#F7F0DC] hover:bg-[#EFE5CA] text-[#221D18] transition-colors cursor-pointer shrink-0"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onPause}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-[#221D18] bg-[#221D18] text-[#F7F0DC] hover:bg-[#3A322A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Pause className="w-3.5 h-3.5" />
          <span>暂停</span>
        </button>
      </div>
    </header>
  );
};
