import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants.js';

export default class StartScene extends Phaser.Scene {
  constructor() {
    super('StartScene');
  }

  create() {
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 58, 'TERO', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#f6c453',
        letterSpacing: 5,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 6, 'Phaser 3 está funcionando', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '18px',
        color: '#f3f4f6',
        align: 'center',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 42, 'Prototipo arcade 2D · 9:16', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '13px',
        color: '#a7adbd',
        align: 'center',
      })
      .setOrigin(0.5);
  }
}
