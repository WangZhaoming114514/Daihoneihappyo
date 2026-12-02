import React from 'react';
import { RotateCcw } from 'lucide-react';
import { GameState } from '../types/game';

interface EndgameSummaryModalProps {
  gameState: GameState;
  onRestart: () => void;
}

export const EndgameSummaryModal: React.FC<EndgameSummaryModalProps> = ({ gameState, onRestart }) => {
  const ending = gameState.ending;
  if (!ending) return null;

  const avgDiscrepancy =
    gameState.archive.length > 0
      ? Math.round(
          gameState.archive.reduce((sum, a) => sum + a.discrepancyScore, 0) / gameState.archive.length
        )
      : 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#221D18]/75 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl paper-sheet border-2 border-[#221D18] shadow-[6px_6px_0_rgba(34,29,24,0.4)] p-6 space-y-4">
        <div className="flex items-center justify-between border-b-2 border-[#221D18] pb-3">
          <span className="font-mono-tabular text-xs text-[#564C40]">{ending.subtitle}</span>
          <span className="border-2 border-[#AD261F] text-[#AD261F] px-2 py-0.5 text-xs font-bold">
            终局档案封存
          </span>
        </div>

        <h2 className="font-serif-archive font-black text-2xl text-[#221D18]">{ending.title}</h2>

        <p className="text-sm text-[#221D18] leading-relaxed">{ending.verdict}</p>

        <div className="p-3 border border-[#221D18]/30 bg-[#EFE5CA]/80 text-xs text-[#221D18] leading-relaxed">
          <span className="font-bold">史实对照评定：</span>
          {ending.historicalComparison}
        </div>

        {/* Key Turning Points & Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-tabular">
          <div className="p-2.5 border border-[#221D18]/30 bg-[#FBF6E8]">
            <div className="text-[#564C40]">执掌回合</div>
            <div className="font-bold text-base text-[#221D18]">{gameState.archive.length} 期</div>
          </div>
          <div className="p-2.5 border border-[#221D18]/30 bg-[#FBF6E8]">
            <div className="text-[#564C40]">平均虚报偏离</div>
            <div className="font-bold text-base text-[#AD261F]">{avgDiscrepancy}</div>
          </div>
          <div className="p-2.5 border border-[#221D18]/30 bg-[#FBF6E8]">
            <div className="text-[#564C40]">山本五十六</div>
            <div className="font-bold text-sm text-[#1E3A52]">
              {gameState.flags.yamamotoSurvived === true
                ? '侥幸存活'
                : gameState.flags.yamamotoSurvived === false
                ? '甲事件殉职'
                : '未及节点'}
            </div>
          </div>
          <div className="p-2.5 border border-[#221D18]/30 bg-[#FBF6E8]">
            <div className="text-[#564C40]">东条内阁</div>
            <div className="font-bold text-sm text-[#221D18]">
              {gameState.flags.tojoResigned ? '提前倒阁' : '维持至终'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onRestart}
          className="w-full py-3 px-5 bg-[#AD261F] hover:bg-[#8E1E18] text-[#F7F0DC] font-serif-archive font-bold text-sm border-2 border-[#221D18] flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>重开新档（回到1941年12月上旬）</span>
        </button>
      </div>
    </div>
  );
};
