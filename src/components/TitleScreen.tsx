import React, { useEffect } from 'react';
import { PacificSandTable } from './PacificSandTable';
import { GameState } from '../types/game';
import { SaveSlotData } from '../utils/saveSystem';

interface TitleScreenProps {
  gameState: GameState;
  autosaveSlot: SaveSlotData | null;
  onStart: () => void;
  onResumeAutosave: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  gameState,
  autosaveSlot,
  onStart,
  onResumeAutosave,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (autosaveSlot) {
          onResumeAutosave();
        } else {
          onStart();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart, onResumeAutosave, autosaveSlot]);

  return (
    <div className="w-full h-screen paper-texture flex items-center justify-center p-4 md:p-8 overflow-hidden">
      <div className="w-full max-w-6xl h-full max-h-[680px] grid grid-cols-1 lg:grid-cols-12 border-2 border-[#221D18] bg-[#F7F0DC] shadow-[4px_4px_0_rgba(34,29,24,0.22)]">
        {/* Left archival dossier cover (5 cols) */}
        <div className="lg:col-span-5 p-6 md:p-8 flex flex-col justify-between border-b-2 lg:border-b-0 lg:border-r-2 border-[#221D18] bg-[#F3EAD3]">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#221D18]/30 pb-3">
              <span className="text-xs font-mono-tabular text-[#564C40]">
                昭和十六年十二月 · 极秘档案
              </span>
              <span className="border border-[#AD261F] text-[#AD261F] px-2 py-0.5 text-xs font-bold">
                报道部主任必携
              </span>
            </div>

            {/* Bespoke inline SVG Imperial HQ Seal + Title Lockup */}
            <div className="flex items-start gap-4 pt-1">
              <svg
                width="56"
                height="56"
                viewBox="0 0 56 56"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="shrink-0"
                aria-hidden="true"
              >
                <rect x="2" y="2" width="52" height="52" stroke="#AD261F" strokeWidth="2.5" fill="#F7F0DC" />
                <rect x="6" y="6" width="44" height="44" stroke="#AD261F" strokeWidth="1" />
                <circle cx="28" cy="28" r="14" stroke="#AD261F" strokeWidth="1.5" />
                <path d="M28 11V45M11 28H45" stroke="#AD261F" strokeWidth="1.2" />
                <circle cx="28" cy="28" r="5" fill="#AD261F" />
              </svg>
              <div>
                <h1 className="font-serif-archive font-black text-3xl md:text-4xl tracking-tight text-[#221D18] leading-tight text-balance">
                  大本营发表模拟器
                </h1>
                <p className="mt-1.5 text-sm text-[#564C40]">
                  昭和16年12月—20年 · 太平洋战史舆论与政局推演
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 text-xs md:text-sm text-[#221D18] leading-relaxed border-t border-[#221D18]/20">
              <p>
                您执掌大本营报道部，每半月审阅前线绝密战况与海上兵站船团数据，并从陆军、海军与内阁三方草案中择一篡改或据实向全国发表。
              </p>
              <p className="text-[#564C40]">
                东条英机、山本五十六、米内光政与木户幸一等高层对真实战损心知肚明。您的每一纸公报不仅左右民间士气与公信力，更将影响反潜护航戒备、商船石油枯竭乃至中途岛、山本五十六生死等关键历史分歧。
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-4">
            {autosaveSlot && (
              <button
                type="button"
                onClick={onResumeAutosave}
                className="w-full py-3 px-6 bg-[#1E3A52] hover:bg-[#2A4D6D] text-[#F7F0DC] font-serif-archive font-bold text-sm tracking-wide border-2 border-[#221D18] transition-colors cursor-pointer"
              >
                继续上次战史 · 第{autosaveSlot.turn}回（{autosaveSlot.dateLabel}）
              </button>
            )}
            <button
              type="button"
              onClick={onStart}
              className="w-full py-3.5 px-6 bg-[#AD261F] hover:bg-[#8E1E18] text-[#F7F0DC] font-serif-archive font-black text-base tracking-wider border-2 border-[#221D18] transition-colors cursor-pointer"
            >
              {autosaveSlot ? '启封新档 · 从1941年12月重开' : '启封作战档 · 开始推演'}
            </button>
            <p className="text-[11px] font-mono-tabular text-[#564C40] text-center">
              支持本地离线单文件运行 · 自动持久化存档 · Esc 随时存取档案柜
            </p>
          </div>
        </div>

        {/* Right live pixel Pacific sand-table preview (7 cols) */}
        <div className="lg:col-span-7 relative bg-[#DDD4B8] flex flex-col justify-between min-h-[260px]">
          <div className="flex-1 relative overflow-hidden">
            <PacificSandTable
              theaters={gameState.theaters}
              battles={gameState.currentReport.battles}
              selectedTheaterId="hawaii"
              turn={gameState.turn}
              dateLabel={gameState.dateLabel}
              onSelectTheater={() => {}}
              previewMode
            />
          </div>
          <div className="px-4 py-2.5 border-t-2 border-[#221D18] bg-[#E5D8B4] flex items-center justify-between text-xs text-[#221D18]">
            <span className="font-serif-archive font-bold">
              实时太平洋战区像素兵棋沙盘 · 1941年12月上旬态势
            </span>
            <span className="font-mono-tabular text-[#564C40]">
              21要衝 · 有向兵站物流 · 半月一回合
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
