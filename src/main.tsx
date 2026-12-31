import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { AshenKeeperTestLab } from './lab/AshenKeeperTestLab';
import { CharacterRosterLab } from './lab/CharacterRosterLab';
import { CombatActionLab } from './lab/CombatActionLab';
import { CourtyardBattleDemo } from './lab/CourtyardBattleDemo';
import { DemoDuelLab } from './lab/DemoDuelLab';
import { TrainerActionLab } from './lab/TrainerActionLab';
import './index.css';

const labMode = new URLSearchParams(window.location.search).get('lab');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {labMode === 'combat' ? (
      <CombatActionLab />
    ) : labMode === 'trainer' ? (
      <TrainerActionLab />
    ) : labMode === 'duel' ? (
      <DemoDuelLab />
    ) : labMode === 'courtyard' ? (
      <CourtyardBattleDemo />
    ) : labMode === 'keeper' ? (
      <AshenKeeperTestLab />
    ) : labMode === 'roster' ? (
      <CharacterRosterLab />
    ) : (
      <App />
    )}
  </React.StrictMode>
);
