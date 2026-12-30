import React, { useCallback, useEffect, useState } from 'react';
import { CutscenePlayer } from './components/CutscenePlayer';
import { TitleScreen } from './components/TitleScreen';
import { DemoDuelLab } from './lab/DemoDuelLab';
import { soundSynth } from './game/soundSynth';
import { SaveData, loadSave, resetSave, updateSave } from './utils/saveState';

type ScreenMode = 'title' | 'cutscene' | 'duel' | 'cutscene_part2' | 'cutscene_ch2';

export const App: React.FC = () => {
  const [screen, setScreen] = useState<ScreenMode>('title');
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [muted, setMuted] = useState<boolean>(() => loadSave().muted);

  useEffect(() => {
    soundSynth.setMuted(muted);
  }, [muted]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      updateSave({ muted: next });
      return next;
    });
  }, []);

  const handleStartNewGame = useCallback(() => {
    setScreen('cutscene');
  }, []);

  const handleStartDuel = useCallback(() => {
    setScreen('duel');
  }, []);

  const handleStartPart2 = useCallback(() => {
    setSave(updateSave({ prologueCompleted: true }));
    setScreen('cutscene_part2');
  }, []);

  const handleStartCh2 = useCallback(() => {
    setSave(updateSave({ prologueCompleted: true }));
    setScreen('cutscene_ch2');
  }, []);

  const handleReturnTitle = useCallback(() => {
    setSave(loadSave());
    setScreen('title');
  }, []);

  const handleResetSave = useCallback(() => {
    setSave(resetSave());
  }, []);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#090b10]">
      {/* Title Screen */}
      {screen === 'title' && (
        <TitleScreen
          save={save}
          onStartNewGame={handleStartNewGame}
          onStartDuel={handleStartDuel}
          onStartPart2={handleStartPart2}
          onStartCh2={handleStartCh2}
          onResetSave={handleResetSave}
          muted={muted}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Chapter I · Part I Cutscene -> Tether vs. The Veteran Trainer */}
      {screen === 'cutscene' && (
        <CutscenePlayer
          key="part1"
          src="./assets/cutscenes/chapter1_intro.mp4"
          subtitle="The Nine Gates · Chapter I · Part I"
          title="The Courtyard Before Dawn"
          skipLabel="Skip to Fight →"
          muted={muted}
          onToggleMute={handleToggleMute}
          onComplete={handleStartDuel}
        />
      )}

      {/* Tether vs. The Veteran Trainer Hard Sparring Duel -> Chapter I · Part II */}
      {screen === 'duel' && (
        <DemoDuelLab
          embedded
          onReplayCutscene={handleStartNewGame}
          onVictoryContinue={handleStartPart2}
          onBackToMenu={handleReturnTitle}
        />
      )}

      {/* Chapter I · Part II Cutscene (Prayer) -> Chapter II Cutscene */}
      {screen === 'cutscene_part2' && (
        <CutscenePlayer
          key="part2"
          src="./assets/cutscenes/chapter1_part2.mp4"
          subtitle="The Nine Gates · Chapter I · Part II"
          title="The Courtyard Before Dawn"
          skipLabel="Next Cutscene →"
          muted={muted}
          onToggleMute={handleToggleMute}
          onComplete={handleStartCh2}
        />
      )}

      {/* Chapter II Cutscene -> Ends cleanly back at Main Menu */}
      {screen === 'cutscene_ch2' && (
        <CutscenePlayer
          key="ch2"
          src="./assets/cutscenes/chapter2.mp4"
          subtitle="The Nine Gates · Chapter II"
          title="Before the Next Blow"
          skipLabel="Return to Menu →"
          muted={muted}
          onToggleMute={handleToggleMute}
          onComplete={handleReturnTitle}
        />
      )}
    </main>
  );
};

export default App;
