/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { retroAudio } from './audio/retroAudio';
import { ArchiveChronicleModal } from './components/ArchiveChronicleModal';
import { CommuniqueDesk } from './components/CommuniqueDesk';
import { EndgameSummaryModal } from './components/EndgameSummaryModal';
import { PacificSandTable } from './components/PacificSandTable';
import { TheaterOOBPanel } from './components/TheaterOOBPanel';
import { TitleScreen } from './components/TitleScreen';
import { TopCommandBar } from './components/TopCommandBar';
import { TurningPointModal } from './components/TurningPointModal';
import {
  applyTurningPointChoice,
  initializeNewGame,
  publishAndAdvanceTurn,
} from './engine/wargameEngine';
import { CommuniqueDraft, GameState, PublishedClaims, SealType, TheaterId } from './types/game';

export default function App() {
  const [gameState, setGameState] = useState<GameState>(() => initializeNewGame());
  const [selectedTheaterId, setSelectedTheaterId] = useState<TheaterId>('hawaii');
  const [archiveModalOpen, setArchiveModalOpen] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);

  const handleStart = useCallback(() => {
    retroAudio.playStampThud();
    setGameState((prev) => ({ ...prev, phase: 'PLAYING' }));
  }, []);

  const handleRestart = useCallback(() => {
    retroAudio.playPaperRustle();
    const fresh = initializeNewGame();
    setGameState({ ...fresh, phase: 'PLAYING' });
    setSelectedTheaterId('hawaii');
    setArchiveModalOpen(false);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      retroAudio.muted = next;
      return next;
    });
  }, []);

  const handlePublish = useCallback(
    (draft: CommuniqueDraft, claims: PublishedClaims, sealType: SealType) => {
      setGameState((prev) => {
        const next = publishAndAdvanceTurn(prev, draft, claims, sealType);
        if (next.pendingTurningPoint) {
          retroAudio.playTurningPointBell();
        }
        const primaryBattle = next.currentReport.battles[0];
        if (primaryBattle) {
          setSelectedTheaterId(primaryBattle.theaterId);
        }
        return next;
      });
    },
    []
  );

  const handleTurningPointChoice = useCallback((choiceId: string) => {
    setGameState((prev) => applyTurningPointChoice(prev, choiceId));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (gameState.phase === 'PLAYING' && !gameState.pendingTurningPoint) {
        if (archiveModalOpen) {
          setArchiveModalOpen(false);
        } else {
          setGameState((prev) => ({ ...prev, phase: 'PAUSED' }));
        }
      } else if (gameState.phase === 'PAUSED') {
        setGameState((prev) => ({ ...prev, phase: 'PLAYING' }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState.phase, gameState.pendingTurningPoint, archiveModalOpen]);

  if (gameState.phase === 'TITLE_MENU') {
    return <TitleScreen gameState={gameState} onStart={handleStart} />;
  }

  return (
    <div className="min-h-screen lg:h-screen w-full flex flex-col paper-texture lg:overflow-hidden">
      <TopCommandBar
        gameState={gameState}
        muted={muted}
        onToggleMute={handleToggleMute}
        onOpenArchive={() => {
          retroAudio.playPaperRustle();
          setArchiveModalOpen(true);
        }}
        onPause={() => {
          retroAudio.playPaperRustle();
          setGameState((prev) => ({ ...prev, phase: 'PAUSED' }));
        }}
      />

      <main className="flex-1 min-h-0 p-3 grid grid-cols-1 lg:grid-cols-12 gap-3">
        <section className="lg:col-span-7 flex flex-col gap-3 min-h-0 lg:overflow-y-auto pr-0.5">
          <PacificSandTable
            theaters={gameState.theaters}
            battles={gameState.currentReport.battles}
            selectedTheaterId={selectedTheaterId}
            turn={gameState.turn}
            dateLabel={gameState.dateLabel}
            onSelectTheater={setSelectedTheaterId}
          />
          <TheaterOOBPanel
            theaters={gameState.theaters}
            figures={gameState.figures}
            selectedTheaterId={selectedTheaterId}
            onSelectTheater={(id) => {
              retroAudio.playTelegraphTick(680);
              setSelectedTheaterId(id);
            }}
          />
        </section>

        <aside className="lg:col-span-5 flex flex-col min-h-[540px] lg:min-h-0">
          <CommuniqueDesk
            gameState={gameState}
            onSelectTheater={(id) => {
              retroAudio.playTelegraphTick(680);
              setSelectedTheaterId(id);
            }}
            onPublish={handlePublish}
          />
        </aside>
      </main>

      {gameState.pendingTurningPoint && (
        <TurningPointModal
          event={gameState.pendingTurningPoint}
          onChoose={handleTurningPointChoice}
        />
      )}

      {(archiveModalOpen || gameState.phase === 'PAUSED') && !gameState.pendingTurningPoint && (
        <ArchiveChronicleModal
          mode={gameState.phase === 'PAUSED' ? 'PAUSE' : 'ARCHIVE'}
          archive={gameState.archive}
          onClose={() => {
            setArchiveModalOpen(false);
            if (gameState.phase === 'PAUSED') {
              setGameState((prev) => ({ ...prev, phase: 'PLAYING' }));
            }
          }}
          onRestart={handleRestart}
        />
      )}

      {gameState.phase === 'GAME_OVER' && (
        <EndgameSummaryModal gameState={gameState} onRestart={handleRestart} />
      )}
    </div>
  );
}
