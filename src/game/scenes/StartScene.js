import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants.js';
import createArcadeBackground from './ArcadeBackground.js';

const FLIGHT_ANIMATION = 'tero-flight';
const GRAVITY = 950;
const FLAP_VELOCITY = 360;
const MAX_FALL_SPEED = 480;
const MAX_FRAME_DELTA = 1 / 30;
const GROUND_SURFACE_Y = 552;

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
    this.arcadeBackground = createArcadeBackground(this);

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

    this.titleText = this.add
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

    this.isFlying = false;
    this.verticalVelocity = 0;
    // Phaser's pointerdown covers mouse clicks and touch; one press produces one impulse.
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.handleFlightInput, this);

    this.instructionText = this.add
      .text(GAME_WIDTH / 2, 414, 'TOCÁ PARA VOLAR', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '18px',
        color: '#f3f4f6',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(10);
  }

  handleFlightInput() {
    if (!this.isFlying) {
      this.isFlying = true;
      this.titleText.setVisible(false);
      this.instructionText.setVisible(false);
    }

    this.verticalVelocity = -FLAP_VELOCITY;
  }

  update(_time, delta) {
    if (!this.isFlying) return;

    this.arcadeBackground.updateDistantLayers(delta);
    this.arcadeBackground.updateGround(delta);
    this.arcadeBackground.updateObstacles(delta);

    const deltaSeconds = Math.min(delta / 1000, MAX_FRAME_DELTA);
    this.verticalVelocity = Math.min(
      this.verticalVelocity + GRAVITY * deltaSeconds,
      MAX_FALL_SPEED,
    );

    let nextY = this.tero.y + this.verticalVelocity * deltaSeconds;
    const halfHeight = this.tero.displayHeight / 2;
    const ceilingY = halfHeight;
    const floorY = GROUND_SURFACE_Y - halfHeight;

    if (nextY < ceilingY) {
      nextY = ceilingY;
      this.verticalVelocity = Math.max(0, this.verticalVelocity);
    } else if (nextY > floorY) {
      nextY = floorY;
      this.verticalVelocity = 0;
    }

    this.tero.y = nextY;
  }
}
