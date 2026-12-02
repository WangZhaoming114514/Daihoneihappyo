import React, { useEffect, useState } from 'react';
import { AlertTriangle, FileText, Stamp, Users } from 'lucide-react';
import { getRealClaimsBaseline, renderCommuniqueText } from '../engine/wargameEngine';
import {
  CommuniqueDraft,
  GameState,
  HistoricalFigure,
  PublishedClaims,
  SealType,
  TheaterId,
} from '../types/game';
import { retroAudio } from '../audio/retroAudio';
import { PixelPortrait96 } from './PixelPortrait96';

interface CommuniqueDeskProps {
  gameState: GameState;
  onSelectTheater: (id: TheaterId) => void;
  onPublish: (draft: CommuniqueDraft, claims: PublishedClaims, sealType: SealType) => void;
}

type DeskTab = 'DRAFT' | 'REPORT' | 'CABINET';
type FactionFilter = 'ALL' | 'ARMY' | 'NAVY' | 'CABINET';

const SEAL_LABELS: Record<SealType, { label: string; hint: string }> = {
  STANDARD: { label: '大本营发表', hint: '全国广播与报刊公开发行（左右民间士气，虚报过多损及公信力）' },
  TOP_SECRET: {
    label: '极秘限阅',
    hint: '仅呈御前与阁僚传阅：不引发民间虚热，大幅降低海外失信惩罚并提升内阁务实(+4)与护航(+2)',
  },
  SUPPRESSED: { label: '不许可刊载', hint: '扣押消息不发，极易诱发坊间流言与士气下滑(-5)' },
};

export const CommuniqueDesk: React.FC<CommuniqueDeskProps> = ({
  gameState,
  onSelectTheater,
  onPublish,
}) => {
  const [activeTab, setActiveTab] = useState<DeskTab>('DRAFT');
  const [factionFilter, setFactionFilter] = useState<FactionFilter>('ALL');
  const [selectedDraftId, setSelectedDraftId] = useState<string>(gameState.currentDrafts[0]?.id ?? '');
  const [claims, setClaims] = useState<PublishedClaims>(
    () => gameState.currentDrafts[0]?.recommendedClaims ?? getRealClaimsBaseline(gameState.currentReport)
  );
  const [sealType, setSealType] = useState<SealType>('STANDARD');
  const [stamping, setStamping] = useState<boolean>(false);
  const [showAllBattles, setShowAllBattles] = useState<boolean>(false);
  const [showRouteDetails, setShowRouteDetails] = useState<boolean>(false);

  useEffect(() => {
    const first = gameState.currentDrafts[0];
    if (first) {
      setSelectedDraftId(first.id);
      setClaims({ ...first.recommendedClaims });
      setSealType('STANDARD');
    }
  }, [gameState.turn, gameState.currentDrafts]);

  const activeDraft =
    gameState.currentDrafts.find((d) => d.id === selectedDraftId) ?? gameState.currentDrafts[0];

  const handleChooseDraft = (draft: CommuniqueDraft) => {
    retroAudio.playPaperRustle();
    setSelectedDraftId(draft.id);
    setClaims({ ...draft.recommendedClaims });
  };

  const updateClaim = (key: keyof PublishedClaims, value: number) => {
    setClaims((prev) => ({ ...prev, [key]: value }));
  };

  const preview = renderCommuniqueText(gameState.currentReport, activeDraft, claims);
  const realAllied = gameState.currentReport.totalAlliedLosses;
  const realOwn = gameState.currentReport.totalIjnLosses;

  const discrepancyLevel =
    preview.discrepancyScore <= 18
      ? { text: '接近实情', color: 'text-[#4D5C37]' }
      : preview.discrepancyScore <= 45
      ? { text: '适度修饰', color: 'text-[#A15C13]' }
      : { text: '严重虚报 · 公信受损警示', color: 'text-[#AD261F]' };

  const handlePublishClick = () => {
    if (stamping) return;
    setStamping(true);
    retroAudio.playStampThud();
    setTimeout(() => {
      setStamping(false);
      onPublish(activeDraft, claims, sealType);
    }, 180);
  };

  const { currentReport } = gameState;
  const allFigures = Object.values(gameState.figures) as HistoricalFigure[];
  const filteredFigures =
    factionFilter === 'ALL'
      ? allFigures
      : allFigures.filter((f) => f.faction === factionFilter);

  return (
    <div className="paper-sheet border-2 border-[#221D18] flex flex-col h-full min-h-0">
      {/* Compact mobile/tablet gauge fallback strip */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 px-3 py-1.5 border-b border-[#221D18]/25 bg-[#EFE5CA] text-[11px] lg:hidden font-mono-tabular">
        <div>士气 {gameState.morale}</div>
        <div>公信 {gameState.credibility}</div>
        <div>互信 {gameState.interserviceTrust}</div>
        <div>务实 {gameState.cabinetRealism}</div>
        <div>商船 {gameState.supply.merchantFleetTons}万t</div>
        <div>石油 {gameState.supply.oilStockpile}万桶</div>
      </div>

      {/* Folder Tabs */}
      <div className="flex border-b-2 border-[#221D18] bg-[#E5D8B4]">
        <button
          type="button"
          onClick={() => {
            retroAudio.playPaperRustle();
            setActiveTab('DRAFT');
          }}
          className={`flex-1 py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5 border-r border-[#221D18]/30 cursor-pointer transition-colors whitespace-nowrap ${
            activeTab === 'DRAFT'
              ? 'bg-[#F7F0DC] text-[#AD261F]'
              : 'text-[#564C40] hover:bg-[#EFE5CA] hover:text-[#221D18]'
          }`}
        >
          <Stamp className="w-3.5 h-3.5" />
          <span>发表草案呈批</span>
        </button>
        <button
          type="button"
          onClick={() => {
            retroAudio.playPaperRustle();
            setActiveTab('REPORT');
          }}
          className={`flex-1 py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5 border-r border-[#221D18]/30 cursor-pointer transition-colors whitespace-nowrap ${
            activeTab === 'REPORT'
              ? 'bg-[#F7F0DC] text-[#221D18]'
              : 'text-[#564C40] hover:bg-[#EFE5CA] hover:text-[#221D18]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>绝密战况内参</span>
        </button>
        <button
          type="button"
          onClick={() => {
            retroAudio.playPaperRustle();
            setActiveTab('CABINET');
          }}
          className={`flex-1 py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
            activeTab === 'CABINET'
              ? 'bg-[#F7F0DC] text-[#1E3A52]'
              : 'text-[#564C40] hover:bg-[#EFE5CA] hover:text-[#221D18]'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>高层与将领 ({allFigures.length})</span>
        </button>
      </div>

      {/* Scrollable Desk Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 min-h-0">
        {activeTab === 'DRAFT' && (
          <>
            <div className="p-2 border border-[#221D18]/25 bg-[#EFE5CA]/70 text-xs text-[#564C40] leading-relaxed">
              <span className="font-bold text-[#221D18]">上期反响：</span>
              {gameState.lastPublicReaction}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between">
                <h4 className="font-serif-archive font-bold text-sm text-[#221D18]">
                  01. 呈交报道草案择选（{currentReport.dateLabel}）
                </h4>
                <span className="text-[11px] text-[#7B6F5F]">点击即套用派系初始战果</span>
              </div>

              <div className="space-y-1.5">
                {gameState.currentDrafts.map((draft) => {
                  const selected = draft.id === activeDraft.id;
                  const sourceTagColor =
                    draft.source === 'NAVY'
                      ? 'text-[#1E3A52]'
                      : draft.source === 'ARMY'
                      ? 'text-[#4D5C37]'
                      : 'text-[#564C40]';
                  const draftHeadline = renderCommuniqueText(
                    currentReport,
                    draft,
                    selected ? claims : draft.recommendedClaims
                  ).headline;
                  return (
                    <button
                      key={draft.id}
                      type="button"
                      onClick={() => handleChooseDraft(draft)}
                      className={`w-full text-left p-2 border transition-colors cursor-pointer ${
                        selected
                          ? 'border-2 border-[#221D18] bg-[#FBF6E8]'
                          : 'border border-[#221D18]/30 bg-[#F7F0DC] hover:bg-[#EFE5CA]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className={`font-bold ${sourceTagColor}`}>{draft.sourceLabel}</span>
                        <span className="font-mono-tabular text-[11px] text-[#564C40]">
                          {selected ? '已选定' : '点击选用'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-bold text-[#221D18] leading-snug">
                        {draftHeadline}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#564C40] leading-snug">
                        {draft.toneNote}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3 border border-[#221D18]/30 bg-[#FBF6E8] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#221D18]/20 pb-1.5">
                <h4 className="font-serif-archive font-bold text-sm text-[#221D18]">
                  02. 双方舰种与航空机战损核定
                </h4>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      retroAudio.playTelegraphTick(620);
                      setClaims({ ...activeDraft.recommendedClaims });
                    }}
                    className="px-2 py-0.5 text-[11px] border border-[#221D18]/40 bg-[#EFE5CA] hover:bg-[#E5D8B4] text-[#221D18] cursor-pointer"
                  >
                    依草案口径
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      retroAudio.playTelegraphTick(740);
                      setClaims(getRealClaimsBaseline(currentReport));
                    }}
                    className="px-2 py-0.5 text-[11px] border border-[#221D18]/40 bg-[#F7F0DC] hover:bg-[#EFE5CA] text-[#221D18] cursor-pointer"
                  >
                    按实录照填
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-[#564C40]">大本营公报偏离评定：</span>
                <span className={`font-bold ${discrepancyLevel.color}`}>
                  {discrepancyLevel.text} ({preview.discrepancyScore})
                </span>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="text-xs font-bold text-[#1E3A52]">
                  敌军战果声明（声称击沉·击毁）
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor="s-acv" className="text-[#221D18]">敌航空母舰</label>
                      <span className="font-mono-tabular font-bold text-[#AD261F]">
                        报 {claims.alliedCarriers} 艘 <span className="text-[#7B6F5F] font-normal">(实{realAllied.carriers})</span>
                      </span>
                    </div>
                    <input
                      id="s-acv"
                      type="range"
                      min={0}
                      max={6}
                      step={1}
                      value={claims.alliedCarriers}
                      onChange={(e) => updateClaim('alliedCarriers', parseInt(e.target.value, 10))}
                      className="w-full archival-slider"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor="s-abb" className="text-[#221D18]">敌战列舰</label>
                      <span className="font-mono-tabular font-bold text-[#AD261F]">
                        报 {claims.alliedBattleships} 艘 <span className="text-[#7B6F5F] font-normal">(实{realAllied.battleships})</span>
                      </span>
                    </div>
                    <input
                      id="s-abb"
                      type="range"
                      min={0}
                      max={8}
                      step={1}
                      value={claims.alliedBattleships}
                      onChange={(e) => updateClaim('alliedBattleships', parseInt(e.target.value, 10))}
                      className="w-full archival-slider"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor="s-aesc" className="text-[#221D18]">敌巡洋·驱逐等舰</label>
                      <span className="font-mono-tabular font-bold text-[#AD261F]">
                        报 {claims.alliedEscorts} 艘 <span className="text-[#7B6F5F] font-normal">(实{realAllied.escorts})</span>
                      </span>
                    </div>
                    <input
                      id="s-aesc"
                      type="range"
                      min={0}
                      max={20}
                      step={1}
                      value={claims.alliedEscorts}
                      onChange={(e) => updateClaim('alliedEscorts', parseInt(e.target.value, 10))}
                      className="w-full archival-slider"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor="s-aair" className="text-[#221D18]">敌航空机击落毁</label>
                      <span className="font-mono-tabular font-bold text-[#AD261F]">
                        报 {claims.alliedAircraft} 架 <span className="text-[#7B6F5F] font-normal">(实{realAllied.aircraft})</span>
                      </span>
                    </div>
                    <input
                      id="s-aair"
                      type="range"
                      min={0}
                      max={600}
                      step={10}
                      value={claims.alliedAircraft}
                      onChange={(e) => updateClaim('alliedAircraft', parseInt(e.target.value, 10))}
                      className="w-full archival-slider"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#221D18]/15">
                <div className="text-xs font-bold text-[#4D5C37]">
                  皇军自损公布（对外承认之损失）
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor="s-ocv" className="text-[#221D18]">我方航空母舰</label>
                      <span className="font-mono-tabular font-bold text-[#221D18]">
                        报 {claims.ownCarriers} 艘 <span className="text-[#AD261F] font-normal">(实损{realOwn.carriers})</span>
                      </span>
                    </div>
                    <input
                      id="s-ocv"
                      type="range"
                      min={0}
                      max={6}
                      step={1}
                      value={claims.ownCarriers}
                      onChange={(e) => updateClaim('ownCarriers', parseInt(e.target.value, 10))}
                      className="w-full archival-slider"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor="s-obb" className="text-[#221D18]">我方战列舰</label>
                      <span className="font-mono-tabular font-bold text-[#221D18]">
                        报 {claims.ownBattleships} 艘 <span className="text-[#AD261F] font-normal">(实损{realOwn.battleships})</span>
                      </span>
                    </div>
                    <input
                      id="s-obb"
                      type="range"
                      min={0}
                      max={6}
                      step={1}
                      value={claims.ownBattleships}
                      onChange={(e) => updateClaim('ownBattleships', parseInt(e.target.value, 10))}
                      className="w-full archival-slider"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor="s-oesc" className="text-[#221D18]">我方巡洋·驱逐等舰</label>
                      <span className="font-mono-tabular font-bold text-[#221D18]">
                        报 {claims.ownEscorts} 艘 <span className="text-[#AD261F] font-normal">(实损{realOwn.escorts})</span>
                      </span>
                    </div>
                    <input
                      id="s-oesc"
                      type="range"
                      min={0}
                      max={15}
                      step={1}
                      value={claims.ownEscorts}
                      onChange={(e) => updateClaim('ownEscorts', parseInt(e.target.value, 10))}
                      className="w-full archival-slider"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <label htmlFor="s-oair" className="text-[#221D18]">我方航空机未归还</label>
                      <span className="font-mono-tabular font-bold text-[#221D18]">
                        报 {claims.ownAircraft} 架 <span className="text-[#AD261F] font-normal">(实损{realOwn.aircraft})</span>
                      </span>
                    </div>
                    <input
                      id="s-oair"
                      type="range"
                      min={0}
                      max={350}
                      step={5}
                      value={claims.ownAircraft}
                      onChange={(e) => updateClaim('ownAircraft', parseInt(e.target.value, 10))}
                      className="w-full archival-slider"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#221D18]/15 space-y-1.5">
                <span className="text-xs font-medium text-[#221D18]">核准印信密级</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['STANDARD', 'TOP_SECRET', 'SUPPRESSED'] as SealType[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        retroAudio.playTelegraphTick(540);
                        setSealType(s);
                      }}
                      className={`py-1.5 px-2 text-xs border cursor-pointer transition-colors whitespace-nowrap ${
                        sealType === s
                          ? 'bg-[#221D18] text-[#F7F0DC] border-[#221D18] font-bold'
                          : 'bg-[#F7F0DC] text-[#221D18] border-[#221D18]/30 hover:bg-[#EFE5CA]'
                      }`}
                    >
                      {SEAL_LABELS[s].label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[#564C40]">{SEAL_LABELS[sealType].hint}</p>
              </div>
            </div>

            <div className="relative p-3.5 border-2 border-[#221D18] bg-[#F7F0DC] space-y-2">
              <div className="flex items-center justify-between border-b border-[#221D18]/30 pb-1.5">
                <span className="font-serif-archive font-bold text-xs tracking-widest text-[#221D18]">
                  大本营发表（昭和{gameState.year - 1925}年{gameState.month}月{gameState.half}）
                </span>
                <span className="border border-[#AD261F] text-[#AD261F] px-1.5 py-0.5 text-[10px] font-bold">
                  {SEAL_LABELS[sealType].label}
                </span>
              </div>
              <h5 className="font-serif-archive font-black text-sm text-[#221D18] leading-snug">
                {preview.headline}
              </h5>
              <p className="text-xs text-[#221D18] leading-relaxed">
                {sealType === 'SUPPRESSED'
                  ? '【报道部扣押留中，本半月不向国内广播及报纸公开战果细节】'
                  : preview.body}
              </p>

              {stamping && (
                <div className="pointer-events-none absolute right-6 top-6 border-2 border-[#AD261F] text-[#AD261F] px-3 py-1 font-serif-archive font-black text-base rotate-[-8deg] bg-[#F7F0DC]/80">
                  发表济
                </div>
              )}

              <button
                type="button"
                onClick={handlePublishClick}
                disabled={stamping}
                className="w-full mt-2 py-2.5 px-4 bg-[#AD261F] hover:bg-[#8E1E18] text-[#F7F0DC] font-serif-archive font-bold text-sm border-2 border-[#221D18] flex items-center justify-center gap-2 transition-transform active:translate-y-0.5 cursor-pointer"
              >
                <Stamp className="w-4 h-4" />
                <span>加盖印章 · 正式发表并推进半月</span>
              </button>
            </div>
          </>
        )}

        {activeTab === 'REPORT' && (
          <div className="space-y-3">
            <div className="p-2.5 border border-[#AD261F]/50 bg-[#FBF6E8] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#AD261F] shrink-0 mt-0.5" />
              <div className="text-xs text-[#221D18] leading-relaxed">
                <span className="font-bold text-[#AD261F]">绝密 · 统帅部战况实录：</span>
                以下各舰种、航空机及人员损耗为陆军参谋本部与海军军令部直报之真实数据，阁僚与各军总长皆已阅悉。
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 border border-[#221D18]/30 bg-[#FBF6E8] space-y-1">
                <div className="text-[#564C40] font-bold">皇军真实损毁明细</div>
                <div className="font-mono-tabular font-bold text-sm text-[#AD261F]">
                  人员阵亡 {currentReport.totalIjaCasualties.toLocaleString('en-US')} 人
                </div>
                <div className="font-mono-tabular text-[#221D18] space-y-0.5">
                  <div>航母 {realOwn.carriers} 艘 · 战列舰 {realOwn.battleships} 艘</div>
                  <div>巡洋·驱逐等舰 {realOwn.escorts} 艘</div>
                  <div>航空机未归还 {realOwn.aircraft} 架 · 商船 {currentReport.totalMerchantLost} 千吨</div>
                </div>
              </div>
              <div className="p-2.5 border border-[#221D18]/30 bg-[#FBF6E8] space-y-1">
                <div className="text-[#564C40] font-bold">盟军确认战损明细</div>
                <div className="font-mono-tabular font-bold text-sm text-[#1E3A52]">
                  敌军伤亡 {currentReport.totalAlliedCasualties.toLocaleString('en-US')} 人
                </div>
                <div className="font-mono-tabular text-[#221D18] space-y-0.5">
                  <div>航母 {realAllied.carriers} 艘 · 战列舰 {realAllied.battleships} 艘</div>
                  <div>巡洋·驱逐等舰 {realAllied.escorts} 艘</div>
                  <div>击落·击毁敌机 {realAllied.aircraft} 架</div>
                </div>
              </div>
            </div>

            {/* Imperial Maritime Supply, Fuel Efficiency & Fleet Dossier */}
            <div className="p-2.5 border border-[#221D18]/35 bg-[#FBF6E8] space-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-[#221D18]/15 pb-1">
                <span className="font-serif-archive font-bold text-[#221D18]">
                  帝国兵站与海上补给实录
                </span>
                <span
                  className={`font-mono-tabular font-bold ${
                    gameState.supply.supplyEfficiency < 55
                      ? 'text-[#AD261F]'
                      : gameState.supply.supplyEfficiency < 80
                      ? 'text-[#A15C13]'
                      : 'text-[#4D5C37]'
                  }`}
                >
                  海运总效率 {gameState.supply.supplyEfficiency}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono-tabular text-[11px] text-[#221D18]">
                <div>
                  现存商船：<span className="font-bold">{gameState.supply.merchantFleetTons}</span> / 需 {gameState.supply.requiredTonnage} 万吨
                </div>
                <div>
                  护航戒备：<span className="font-bold">{gameState.supply.escortReadiness}%</span>
                </div>
                <div>
                  半月船损/新造：<span className="text-[#AD261F] font-bold">-{currentReport.totalMerchantLost}</span> / <span className="text-[#4D5C37] font-bold">+{currentReport.merchantBuilt}</span> 千吨
                </div>
                <div>
                  重油储备：<span className="font-bold">{gameState.supply.oilStockpile}</span> 万桶 ({currentReport.oilDelta >= 0 ? `+${currentReport.oilDelta}` : currentReport.oilDelta})
                </div>
                <div>
                  连续燃油效率：<span className={`font-bold ${gameState.supply.oilEfficiency < 0.72 ? 'text-[#AD261F]' : 'text-[#4D5C37]'}`}>{Math.round(gameState.supply.oilEfficiency * 100)}%</span>
                </div>
                <div>
                  在役主力：日航母{gameState.supply.axisCarriersActive}·战列{gameState.supply.axisBattleshipsActive} / 美航母{gameState.supply.alliedCarriersActive}
                </div>
              </div>
              <div className="text-[11px] text-[#564C40] flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#221D18]/15">
                <span>
                  南洋油路：
                  <strong className={gameState.supply.deiConnected ? 'text-[#4D5C37]' : 'text-[#AD261F]'}>
                    {gameState.supply.deiConnected ? '兰印返程输油畅通' : '未接通或遭切断'}
                  </strong>
                  {' · '}泰日协同 {gameState.supply.thaiCooperation}%
                </span>
                <button
                  type="button"
                  onClick={() => setShowRouteDetails((v) => !v)}
                  className="underline text-[#1E3A52] hover:text-[#AD261F] cursor-pointer"
                >
                  {showRouteDetails ? '收起各航道吞吐明细' : `查看航道容量与破交 (${gameState.supply.routeTelemetry.filter((r) => r.active).length}条)`}
                </button>
              </div>
              {currentReport.isolatedTheaters.length > 0 && (
                <div className="text-[11px] text-[#AD261F]">
                  断补孤立战区：{currentReport.isolatedTheaters.join('、')}
                </div>
              )}

              {showRouteDetails && (
                <div className="pt-1.5 border-t border-[#221D18]/20 max-h-40 overflow-y-auto space-y-1 font-mono-tabular text-[11px]">
                  {gameState.supply.routeTelemetry
                    .filter((r) => r.active || r.interceptedKt > 0)
                    .map((r) => (
                      <div key={r.routeId} className="flex items-center justify-between gap-2 bg-[#EFE5CA]/50 px-2 py-0.5">
                        <span className="text-[#221D18] truncate">
                          {gameState.theaters[r.from]?.name.split('（')[0]} → {gameState.theaters[r.to]?.name.split('（')[0]} ({r.kind})
                        </span>
                        <span className="shrink-0 text-[#564C40]">
                          有效{r.effectiveCapacityKt}/{r.capacityKt}千t · 截损{r.interceptedKt}千t · 负荷{r.utilizationPct}%
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="p-2.5 border border-[#221D18]/25 bg-[#EFE5CA]/70 text-xs text-[#221D18] leading-relaxed">
              <span className="font-bold">总参谋部综述：</span>
              {currentReport.strategicSummary}
              {currentReport.historicalContextNote && (
                <div className="mt-1 text-[11px] text-[#564C40] font-mono-tabular">
                  {currentReport.historicalContextNote}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-serif-archive font-bold text-xs text-[#221D18]">
                  本半月各活跃战区实况（共 {currentReport.battles.length} 处 · 点击联动沙盘）
                </h4>
                {currentReport.battles.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setShowAllBattles((v) => !v)}
                    className="px-2 py-0.5 text-[11px] border border-[#221D18]/40 bg-[#EFE5CA] hover:bg-[#E5D8B4] text-[#221D18] cursor-pointer whitespace-nowrap"
                  >
                    {showAllBattles ? '收起至前4处' : `展开全部 (${currentReport.battles.length}处)`}
                  </button>
                )}
              </div>
              {(showAllBattles ? currentReport.battles : currentReport.battles.slice(0, 4)).map((b) => (
                <button
                  key={b.theaterId}
                  type="button"
                  onClick={() => onSelectTheater(b.theaterId)}
                  className="w-full text-left p-2.5 border border-[#221D18]/25 bg-[#FBF6E8] hover:bg-[#EFE5CA] transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#221D18]">{b.theaterName}</span>
                    <span className="font-mono-tabular text-[#564C40]">
                      战线变动 {b.controlDelta >= 0 ? `+${b.controlDelta}` : b.controlDelta}%
                    </span>
                  </div>
                  <p className="text-xs text-[#564C40] leading-snug">{b.summary}</p>
                  <div className="text-[11px] font-mono-tabular text-[#7B6F5F]">
                    我损：航母{b.ijnLosses.carriers} / 战舰{b.ijnLosses.battleships} / 辅舰{b.ijnLosses.escorts} / 机{b.ijnLosses.aircraft}
                    {' · '}
                    敌损：航母{b.alliedLosses.carriers} / 战舰{b.alliedLosses.battleships} / 辅舰{b.alliedLosses.escorts} / 机{b.alliedLosses.aircraft}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'CABINET' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'ALL', label: `全部 (${allFigures.length})` },
                    { id: 'ARMY', label: '陆军将领' },
                    { id: 'NAVY', label: '海军将领' },
                    { id: 'CABINET', label: '内阁重臣' },
                  ] as Array<{ id: FactionFilter; label: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      retroAudio.playTelegraphTick(600);
                      setFactionFilter(f.id);
                    }}
                    className={`px-2.5 py-1 text-xs border cursor-pointer transition-colors whitespace-nowrap ${
                      factionFilter === f.id
                        ? 'bg-[#221D18] text-[#F7F0DC] border-[#221D18] font-bold'
                        : 'bg-[#F7F0DC] text-[#221D18] border-[#221D18]/30 hover:bg-[#EFE5CA]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#564C40]">96×96像素档案肖像</span>
            </div>

            <div className="space-y-2.5">
              {filteredFigures.map((fig: HistoricalFigure) => {
                const factionColor =
                  fig.faction === 'ARMY'
                    ? 'text-[#4D5C37]'
                    : fig.faction === 'NAVY'
                    ? 'text-[#1E3A52]'
                    : 'text-[#564C40]';
                return (
                  <div
                    key={fig.id}
                    className={`p-2.5 border border-[#221D18]/30 bg-[#FBF6E8] flex items-start gap-3 ${
                      !fig.alive || !fig.inOffice ? 'opacity-80' : ''
                    }`}
                  >
                    <PixelPortrait96
                      figureId={fig.id}
                      name={fig.name}
                      faction={fig.faction}
                      alive={fig.alive}
                      inOffice={fig.inOffice}
                    />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#221D18]/15 pb-1">
                        <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                          <span className={`font-serif-archive font-bold text-sm ${factionColor}`}>
                            {fig.name}
                          </span>
                          <span className="text-[11px] text-[#564C40]">{fig.title}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono-tabular">
                          <span className="border border-[#221D18]/40 px-1.5 py-0.5 text-[#221D18]">
                            {fig.stance}
                          </span>
                          {fig.alive && fig.inOffice && (
                            <span className="text-[#564C40]">信任 {fig.trust}</span>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-[#221D18] leading-relaxed">{fig.lastComment}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
