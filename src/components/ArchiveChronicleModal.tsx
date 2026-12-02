import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import { PublishedArchiveEntry } from '../types/game';

interface ArchiveChronicleModalProps {
  mode: 'ARCHIVE' | 'PAUSE';
  archive: PublishedArchiveEntry[];
  onClose: () => void;
  onRestart: () => void;
}

export const ArchiveChronicleModal: React.FC<ArchiveChronicleModalProps> = ({
  mode,
  archive,
  onClose,
  onRestart,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-[#221D18]/65 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[85vh] paper-sheet border-2 border-[#221D18] shadow-[6px_6px_0_rgba(34,29,24,0.35)] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3 border-b-2 border-[#221D18] bg-[#E5D8B4]">
          <div>
            <h2 className="font-serif-archive font-black text-lg text-[#221D18]">
              {mode === 'PAUSE' ? '档案室暂停 · 战时记录总览' : '大本营发表真伪对照档案'}
            </h2>
            <p className="text-xs text-[#564C40]">
              共收录 {archive.length} 回合半月发表与统帅部绝密实录之对比
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-[#AD261F] text-[#AD261F] bg-[#F7F0DC] hover:bg-[#AD261F] hover:text-[#F7F0DC] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重开新档</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-[#221D18] bg-[#221D18] text-[#F7F0DC] hover:bg-[#3A322A] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>继续推演</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {archive.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#564C40] border border-[#221D18]/25 bg-[#FBF6E8]">
              尚未发表任何战报。请于右侧草案台核定双方舰种及航空机战损并加盖印章后查看对照记录。
            </div>
          ) : (
            archive.map((entry) => {
              const rA = entry.realReport.totalAlliedLosses;
              const rO = entry.realReport.totalIjnLosses;
              const c = entry.claims;
              return (
                <div
                  key={entry.turn}
                  className="p-3 border border-[#221D18]/30 bg-[#FBF6E8] space-y-1.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#221D18]/15 pb-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular font-bold text-[#221D18]">
                        第{entry.turn}回 · {entry.dateLabel}
                      </span>
                      <span className="text-[#564C40]">({entry.sourceLabel})</span>
                    </div>
                    <div className="font-mono-tabular text-[#564C40]">
                      偏离度 {entry.discrepancyScore} · 士气 {entry.moraleAfter} · 公信 {entry.credibilityAfter}
                    </div>
                  </div>
                  <div className="font-serif-archive font-bold text-sm text-[#221D18]">
                    {entry.headline}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono-tabular text-[11px]">
                    <div className="p-2 bg-[#EFE5CA]/60 border border-[#221D18]/15 space-y-0.5">
                      <div className="font-bold text-[#564C40]">对外发表（公报数）：</div>
                      <div>
                        击沉敌：空母{c.alliedCarriers} · 战舰{c.alliedBattleships} · 辅舰{c.alliedEscorts} · 敌机{c.alliedAircraft}
                      </div>
                      <div>
                        自认损：空母{c.ownCarriers} · 战舰{c.ownBattleships} · 辅舰{c.ownEscorts} · 我机{c.ownAircraft}
                      </div>
                    </div>
                    <div className="p-2 bg-[#F7F0DC] border border-[#AD261F]/25 space-y-0.5">
                      <div className="text-[#AD261F] font-bold">真实实录（内参数）：</div>
                      <div>
                        击沉敌：空母{rA.carriers} · 战舰{rA.battleships} · 辅舰{rA.escorts} · 敌机{rA.aircraft}
                      </div>
                      <div>
                        实损失：空母{rO.carriers} · 战舰{rO.battleships} · 辅舰{rO.escorts} · 我机{rO.aircraft}
                      </div>
                    </div>
                  </div>
                  <div className="text-[#564C40]">{entry.publicReaction}</div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
