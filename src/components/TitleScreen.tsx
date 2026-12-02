import React, { useEffect, useMemo, useState } from 'react';
import { PacificSandTable } from './PacificSandTable';
import { START_YEAR_SCENARIOS, initializeNewGame } from '../engine/wargameEngine';
import { StartYearId } from '../types/game';
import { SaveSlotData } from '../utils/saveSystem';
import { retroAudio } from '../audio/retroAudio';

interface TitleScreenProps {
  autosaveSlot: SaveSlotData | null;
  onStart: (startYear: StartYearId) => void;
  onResumeAutosave: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  autosaveSlot,
  onStart,
  onResumeAutosave,
}) => {
  const [selectedYear, setSelectedYear] = useState<StartYearId>(1941);
  const selectedScenario =
    START_YEAR_SCENARIOS.find((s) => s.yearId === selectedYear) ?? START_YEAR_SCENARIOS[0];
  const previewState = useMemo(() => initializeNewGame(selectedYear), [selectedYear]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (autosaveSlot) {
          onResumeAutosave();
        } else {
          onStart(selectedYear);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart, onResumeAutosave, autosaveSlot, selectedYear]);

  return (
    <div className="w-full min-h-screen lg:h-screen paper-texture flex items-center justify-center p-4 md:p-6 overflow-y-auto lg:overflow-hidden">
      <div className="w-full max-w-6xl lg:h-full lg:max-h-[700px] grid grid-cols-1 lg:grid-cols-12 border-2 border-[#221D18] bg-[#F7F0DC] shadow-[4px_4px_0_rgba(34,29,24,0.22)]">
        {/* Left archival dossier cover (5 cols) */}
        <div className="lg:col-span-5 p-5 md:p-6 flex flex-col justify-between border-b-2 lg:border-b-0 lg:border-r-2 border-[#221D18] bg-[#F3EAD3] overflow-y-auto">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[#221D18]/30 pb-2.5">
              <span className="text-xs font-mono-tabular text-[#564C40]">
                {selectedScenario.dateSubtitle} · 极秘档案
              </span>
              <span className="border border-[#AD261F] text-[#AD261F] px-2 py-0.5 text-xs font-bold">
                报道部主任必携
              </span>
            </div>

            {/* Bespoke inline SVG Imperial HQ Seal + Title Lockup */}
            <div className="flex items-start gap-3.5 pt-0.5">
              <svg
                width="52"
                height="52"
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
                <h1 className="font-serif-archive font-black text-2xl md:text-3xl tracking-tight text-[#221D18] leading-tight text-balance">
                  大本营发表模拟器
                </h1>
                <p className="mt-1 text-xs md:text-sm text-[#564C40]">
                  昭和16年12月—20年 · 太平洋战史舆论与政局推演
                </p>
              </div>
            </div>

            <p className="pt-2 text-xs text-[#221D18] leading-relaxed border-t border-[#221D18]/20">
              您执掌大本营报道部，每半月审阅前线绝密战况与海上兵站船团数据，择定陆海或内阁草案核定战果发表。您的笔锋将左右民间士气、公信力、护航戒备与重油枯竭乃至关键历史分歧。
            </p>

            {/* Starting Year Selector */}
            <div className="pt-2 border-t border-[#221D18]/20 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-serif-archive font-bold text-[#221D18]">
                  选择开局年份剧本
                </span>
                <span className="text-[11px] text-[#564C40]">切换即预览对应战局态势</span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {START_YEAR_SCENARIOS.map((sc) => {
                  const active = sc.yearId === selectedYear;
                  return (
                    <button
                      key={sc.yearId}
                      type="button"
                      onClick={() => {
                        retroAudio.playTelegraphTick(680);
                        setSelectedYear(sc.yearId);
                      }}
                      className={`py-1.5 px-1 text-xs font-mono-tabular font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#221D18] text-[#F7F0DC] border-[#221D18]'
                          : 'bg-[#F7F0DC] text-[#221D18] border-[#221D18]/40 hover:bg-[#EFE5CA]'
                      }`}
                    >
                      {sc.yearId}年
                    </button>
                  );
                })}
              </div>
              <div className="p-2 border border-[#221D18]/25 bg-[#F7F0DC]/80 text-[11px] leading-snug">
                <div className="font-bold text-[#AD261F]">{selectedScenario.title}</div>
                <div className="text-[#564C40] mt-0.5">{selectedScenario.summary}</div>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-3">
            {autosaveSlot && (
              <button
                type="button"
                onClick={onResumeAutosave}
                className="w-full py-2.5 px-5 bg-[#1E3A52] hover:bg-[#2A4D6D] text-[#F7F0DC] font-serif-archive font-bold text-sm tracking-wide border-2 border-[#221D18] transition-colors cursor-pointer"
              >
                继续上次战史 · 第{autosaveSlot.turn}回（{autosaveSlot.dateLabel}）
              </button>
            )}
            <button
              type="button"
              onClick={() => onStart(selectedYear)}
              className="w-full py-3 px-6 bg-[#AD261F] hover:bg-[#8E1E18] text-[#F7F0DC] font-serif-archive font-black text-base tracking-wider border-2 border-[#221D18] transition-colors cursor-pointer"
            >
              {autosaveSlot
                ? `启封新档 · 从${selectedYear}年剧本开始`
                : `启封作战档 · ${selectedYear}年开局`}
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
              theaters={previewState.theaters}
              battles={previewState.currentReport.battles}
              selectedTheaterId={selectedScenario.defaultTheater}
              turn={previewState.turn}
              dateLabel={previewState.dateLabel}
              onSelectTheater={() => {}}
              previewMode
            />
          </div>
          <div className="px-4 py-2.5 border-t-2 border-[#221D18] bg-[#E5D8B4] flex items-center justify-between text-xs text-[#221D18]">
            <span className="font-serif-archive font-bold">
              实时太平洋战区像素兵棋沙盘 · {selectedScenario.dateSubtitle}态势
            </span>
            <span className="font-mono-tabular text-[#564C40]">
              28要衝 · 有向兵站物流 · 半月一回合
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
