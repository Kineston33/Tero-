import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants.js';
import createArcadeBackground from './ArcadeBackground.js';

const FLIGHT_ANIMATION = 'tero-flight';
const FLIGHT_FRAMES = [
  { key: 'tero-wing-up' },
  { key: 'tero-wing-mid' },
  { key: 'tero-wing-down' },
  { key: 'tero-wing-mid' },
];

export default class StartScene extends Phaser.Scene {
  constructor() {
    super('StartScene');
  }

  preload() {
    this.load.image('tero-wing-up', 'assets/tero-wing-up.png');
    this.load.image('tero-wing-mid', 'assets/tero-wing-mid.png');
    this.load.image('tero-wing-down', 'assets/tero-wing-down.png');
  }

  create() {
    createArcadeBackground(this);

    // Keep sampling crisp for this pixel-art character, without changing the
    // renderer settings for the rest of the project.
    for (const { key } of FLIGHT_FRAMES) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }

    this.cameras.main.setRoundPixels(true);

    if (!this.anims.exists(FLIGHT_ANIMATION)) {
      this.anims.create({
        key: FLIGHT_ANIMATION,
        frames: FLIGHT_FRAMES,
        frameRate: 8,
        repeat: -1,
      });
    }

    this.add
      .text(GAME_WIDTH / 2, 142, 'TERO', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#f6c453',
        letterSpacing: 5,
      })
      .setOrigin(0.5)
      .setDepth(10);

    // All source frames are 48x54, so the centered sprite keeps the same
    // position and proportions throughout the animation.
    this.tero = this.add
      .sprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'tero-wing-mid')
      .setOrigin(0.5)
      .setScale(1)
      .setDepth(10);
    this.tero.play(FLIGHT_ANIMATION);

    this.add
      .text(GAME_WIDTH / 2, 414, 'Phaser 3 está funcionando', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '18px',
        color: '#f3f4f6',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(10);

    this.add
      .text(GAME_WIDTH / 2, 448, 'Prototipo arcade 2D · 9:16', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '13px',
        color: '#a7adbd',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(10);
  }
}
