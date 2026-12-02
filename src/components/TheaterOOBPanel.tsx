import React from 'react';
import { Anchor, Plane, Shield } from 'lucide-react';
import { FigureId, HistoricalFigure, TheaterId, TheaterState } from '../types/game';
import { PixelPortrait96 } from './PixelPortrait96';

interface TheaterOOBPanelProps {
  theaters: Record<TheaterId, TheaterState>;
  figures: Record<FigureId, HistoricalFigure>;
  selectedTheaterId: TheaterId;
  onSelectTheater: (id: TheaterId) => void;
}

const THEATER_KEY_GENERAL: Partial<Record<TheaterId, FigureId>> = {
  homeland: 'yamamoto',
  manchuria: 'umezu',
  indochina: 'terauchi',
  malaya: 'yamashita',
  truk: 'koga',
};

export const TheaterOOBPanel: React.FC<TheaterOOBPanelProps> = ({
  theaters,
  figures,
  selectedTheaterId,
  onSelectTheater,
}) => {
  const theater = theaters[selectedTheaterId];
  const allTheaters = Object.values(theaters) as TheaterState[];

  const matchedGeneralId = THEATER_KEY_GENERAL[selectedTheaterId];
  const matchedGeneral = matchedGeneralId ? figures[matchedGeneralId] : null;

  const supplyStatusLabel = theater.isolated
    ? '孤立断补'
    : theater.supplyLevel >= 70
    ? '补给畅通'
    : theater.supplyLevel >= 45
    ? '破交受阻'
    : '枯竭危急';

  const getShortName = (id: TheaterId) => {
    const t = theaters[id];
    return t ? t.name.split('（')[0].split(' · ')[0] : id;
  };

  const tracedChainText =
    theater.supplyPath && theater.supplyPath.length > 0
      ? theater.supplyPath.map(getShortName).join(' → ')
      : '无直连海上补给链路（补给中断）';

  return (
    <div className="paper-sheet border-2 border-[#221D18] flex flex-col">
      {/* Theater selector grid in normal simplified Chinese (no horizontal cutoff) */}
      <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 border-b border-[#221D18]/25 bg-[#E5D8B4]">
        {allTheaters.map((t) => {
          const active = t.id === selectedTheaterId;
          const shortName = t.name.split('（')[0].split(' · ')[0];
          const warnIsolated = t.isolated && t.axisControl >= 20;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTheater(t.id)}
              className={`px-2 py-0.5 text-[11px] whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#221D18] text-[#F7F0DC] border-[#221D18] font-bold'
                  : warnIsolated
                  ? 'bg-[#F7E6E0] text-[#AD261F] border-[#AD261F]/50 hover:bg-[#EFE5CA]'
                  : 'bg-[#F7F0DC] text-[#221D18] border-[#221D18]/30 hover:bg-[#EDE1C2]'
              }`}
            >
              {shortName}
              {warnIsolated ? '×' : ''}
            </button>
          );
        })}
      </div>

      {/* Theater Telemetry & Real OOB Roster (Normal Chinese characters) */}
      <div className="p-3 space-y-2.5">
        <div className="flex items-start justify-between gap-3 border-b border-[#221D18]/20 pb-2.5">
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-serif-archive font-bold text-base text-[#221D18]">
                  {theater.name}
                </h3>
                <p className="text-xs text-[#564C40]">
                  战区编制归属：{theater.japaneseName}
                  <span aria-hidden="true"> · </span>
                  <span>{theater.activeFront ? '前线交战中' : '警戒待命区'}</span>
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-mono-tabular">
                <div>
                  <span className="text-[#564C40]">控制度 </span>
                  <span className="font-bold text-[#221D18]">{theater.axisControl}%</span>
                </div>
                <div>
                  <span className="text-[#564C40]">补给线 </span>
                  <span
                    className={`font-bold ${
                      theater.isolated || theater.supplyLevel < 45
                        ? 'text-[#AD261F]'
                        : theater.supplyLevel < 70
                        ? 'text-[#A15C13]'
                        : 'text-[#4D5C37]'
                    }`}
                  >
                    {theater.supplyLevel}%（{supplyStatusLabel}）
                  </span>
                </div>
              </div>
            </div>

            {/* Traced Supply Chain, Hub Throughput & Logistics Note */}
            <div className="px-2 py-1.5 border border-[#221D18]/20 bg-[#EFE5CA]/65 text-[11px] text-[#221D18] space-y-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[#564C40]">有向补给链路：</span>
                  <span className={theater.isolated ? 'text-[#AD261F] font-semibold' : 'text-[#221D18]'}>
                    {tracedChainText}
                  </span>
                </div>
                <span className="font-mono-tabular text-[#564C40]">
                  优先级 T{theater.priorityTier} · 港站上限 {theater.hubCapacityKt}千吨 · 实达 {theater.supplyDeliveredKt}/{theater.supplyDemandKt}千吨
                </span>
              </div>
              <div className="text-[#564C40]">{theater.supplyNote}</div>
            </div>

            {/* Force comparison bar */}
            <div className="space-y-1 pt-0.5">
              <div className="flex justify-between text-xs font-mono-tabular">
                <span className="text-[#AD261F] font-semibold">皇军与盟邦实有战力 {theater.axisPower}</span>
                <span className="text-[#1E3A52] font-semibold">盟军推算战力 {theater.alliedPower}</span>
              </div>
              <div className="w-full h-2.5 bg-[#1E3A52] border border-[#221D18] flex overflow-hidden">
                <div
                  className="h-full bg-[#AD261F] transition-all duration-200"
                  style={{
                    width: `${Math.round((theater.axisPower / Math.max(1, theater.axisPower + theater.alliedPower)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* 96x96 Commander Pixel Portrait when matched */}
          {matchedGeneral && (
            <div className="hidden sm:flex flex-col items-center gap-1 shrink-0">
              <PixelPortrait96
                figureId={matchedGeneral.id}
                name={matchedGeneral.name}
                faction={matchedGeneral.faction}
                alive={matchedGeneral.alive}
                inOffice={matchedGeneral.inOffice}
              />
              <span className="text-[11px] font-bold text-[#221D18] whitespace-nowrap">
                {matchedGeneral.name}
              </span>
            </div>
          )}
        </div>

        {/* Authentic Historical OOB Formations */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {theater.units.map((unit) => {
            const isAllied = unit.faction === 'ALLIES';
            const isNavy = unit.faction === 'IJN';
            const isThai = unit.faction === 'THAI';
            const factionBadgeText =
              unit.faction === 'THAI'
                ? '泰国盟军·协同'
                : unit.faction === 'ALLIES'
                ? 'ALLIES'
                : unit.faction;
            return (
              <div
                key={unit.id}
                className="p-2 border border-[#221D18]/25 bg-[#FBF6E8] flex flex-col justify-between gap-1"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {unit.unitType === 'FLEET' ? (
                      <Anchor className="w-3.5 h-3.5 shrink-0 text-[#1E3A52]" />
                    ) : unit.unitType === 'AIR' ? (
                      <Plane className="w-3.5 h-3.5 shrink-0 text-[#A15C13]" />
                    ) : (
                      <Shield
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isAllied ? 'text-[#1E3A52]' : isThai ? 'text-[#A15C13]' : 'text-[#4D5C37]'
                        }`}
                      />
                    )}
                    <span className="text-xs font-bold text-[#221D18] truncate">{unit.name}</span>
                  </div>
                  <span
                    className={`text-[11px] font-mono-tabular shrink-0 font-bold ${
                      isAllied
                        ? 'text-[#1E3A52]'
                        : isNavy
                        ? 'text-[#1E3A52]'
                        : isThai
                        ? 'text-[#A15C13]'
                        : 'text-[#4D5C37]'
                    }`}
                  >
                    {factionBadgeText} · {unit.strength}%
                  </span>
                </div>
                <div className="text-[11px] text-[#564C40]">
                  指挥：{unit.commander}
                </div>
                <div className="text-[11px] text-[#7B6F5F] leading-snug">
                  {unit.notes}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
