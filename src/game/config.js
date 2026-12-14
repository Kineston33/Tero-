import Phaser from 'phaser';
import StartScene from './scenes/StartScene.js';
import { GAME_HEIGHT, GAME_WIDTH } from './constants.js';

export const gameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: '#10131c',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
  },
  scene: [StartScene],
};
