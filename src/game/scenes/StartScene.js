import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants.js';
import createArcadeBackground from './ArcadeBackground.js';

const FLIGHT_ANIMATION = 'tero-flight';
const GRAVITY = 950;
const FLAP_VELOCITY = 360;
const MAX_FALL_SPEED = 480;
const MAX_FRAME_DELTA = 1 / 30;
const GROUND_SURFACE_Y = 552;
const SPEED_INCREASE_PER_POINT = 0.05;
const PERSONAL_BEST_STORAGE_KEY = 'tero.personalBest';
const PREVIOUS_SCORE_STORAGE_KEY = 'tero.previousScore';

const FLIGHT_FRAMES = [
  { key: 'tero-wing-up' },
  { key: 'tero-wing-mid' },
  { key: 'tero-wing-down' },
  { key: 'tero-wing-mid' },
];

// Tight alpha bounds of the existing 48x54 PNG frames (right/bottom are exclusive).
const TERO_VISIBLE_BOUNDS = {
  'tero-wing-up': { left: 1, top: 0, right: 48, bottom: 54 },
  'tero-wing-mid': { left: 2, top: 10, right: 48, bottom: 54 },
  'tero-wing-down': { left: 1, top: 10, right: 48, bottom: 54 },
};

function loadSavedScore(storageKey) {
  try {
    const storedValue = window.localStorage.getItem(storageKey);
    if (storedValue === null || !/^(0|[1-9]\d*)$/.test(storedValue)) return 0;

    const parsedValue = Number(storedValue);
    return Number.isSafeInteger(parsedValue) ? parsedValue : 0;
  } catch {
    return 0;
  }
}

function saveScore(storageKey, score) {
  try {
    window.localStorage.setItem(storageKey, String(score));
  } catch {
    // The current session remains playable if browser storage is unavailable.
  }
}

function drawPixelGlove(graphics, x, y, cellSize = 6) {
  const outline = [
    '....####....', '....####....', '....####....', '....####....',
    '....####....', '....####....', '....####....', '....######..',
    '...########.', '..##########', '.###########', '############',
    '###########.', '.##########.', '..########..', '...######...',
  ];
  const fill = [
    '.....##.....', '.....##.....', '.....##.....', '.....##.....',
    '.....##.....', '.....##.....', '.....##.....', '.....####...',
    '....######..', '...########.', '..########..', '.##########.',
    '.#########..', '..########..', '...######...', '....####....',
  ];

  graphics.fillStyle(0x23653a, 1);
  outline.forEach((row, rowIndex) => {
    row.split('').forEach((pixel, columnIndex) => {
      if (pixel === '#') graphics.fillRect(x + columnIndex * cellSize, y + rowIndex * cellSize, cellSize, cellSize);
    });
  });

  graphics.fillStyle(0xf7ffff, 1);
  fill.forEach((row, rowIndex) => {
    row.split('').forEach((pixel, columnIndex) => {
      if (pixel === '#') graphics.fillRect(x + columnIndex * cellSize, y + rowIndex * cellSize, cellSize, cellSize);
    });
  });
}

export default class StartScene extends Phaser.Scene {
  constructor() {
    super('StartScene');
  }

  init(data = {}) {
    this.startInReadyState = Boolean(data.ready);
  }

  preload() {
    this.load.image('tero-wing-up', 'assets/tero-wing-up.png');
    this.load.image('tero-wing-mid', 'assets/tero-wing-mid.png');
    this.load.image('tero-wing-down', 'assets/tero-wing-down.png');
    this.load.audio('tero-flap', 'assets/audio/flap.wav');
    this.load.audio('tero-score', 'assets/audio/score.wav');
    this.load.audio('tero-hit', 'assets/audio/hit.wav');
    this.load.audio('tero-restart', 'assets/audio/restart.wav');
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

    const startInReadyState = Boolean(this.startInReadyState);
    this.score = 0;
    this.personalBest = loadSavedScore(PERSONAL_BEST_STORAGE_KEY);
    this.previousScore = loadSavedScore(PREVIOUS_SCORE_STORAGE_KEY);
    this.scoreText = this.add
      .text(GAME_WIDTH / 2, 42, '0', {
        fontFamily: 'monospace',
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#f7ffff',
        stroke: '#23653a',
        strokeThickness: 5,
        letterSpacing: 2,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(20)
      .setVisible(startInReadyState);
    this.personalBestText = this.add
      .text(GAME_WIDTH / 2, 80, `RÉCORD: ${this.personalBest}`, {
        fontFamily: 'monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#f6c453',
        stroke: '#23653a',
        strokeThickness: 3,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(20)
      .setVisible(startInReadyState);

    this.titleText = this.add
      .text(GAME_WIDTH / 2, 166, 'TERO', {
        fontFamily: 'monospace',
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#f6c453',
        letterSpacing: 5,
      })
      .setOrigin(0.5)
      .setDepth(10)
      .setVisible(!startInReadyState);

    this.handGraphic = this.add.graphics().setDepth(10);
    drawPixelGlove(this.handGraphic, 144, 246);
    this.handGraphic.setVisible(!startInReadyState);

    // All source frames are 48x54, so the centered sprite keeps the same
    // position and proportions throughout the animation.
    this.tero = this.add
      .sprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'tero-wing-mid')
      .setOrigin(0.5)
      .setScale(1)
      .setDepth(10)
      .setVisible(startInReadyState);
    this.tero.play(FLIGHT_ANIMATION);

    this.isFlying = false;
    this.audioEnabled = false;
    this.isReady = startInReadyState;
    this.hasStarted = startInReadyState;
    this.hasImpacted = false;
    this.isRestarting = false;
    this.impactCount = 0;
    this.impactReason = null;
    this.verticalVelocity = 0;
    this.gameOverShade = null;
    this.gameOverTitle = null;
    this.gameOverScoreText = null;
    this.gameOverPersonalBestText = null;
    this.retryButton = null;
    // Phaser's pointerdown covers mouse clicks and touch; one press produces one impulse.
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.handleFlightInput, this);

    this.startInstructionText = this.add
      .text(GAME_WIDTH / 2, 388, 'TOCÁ LA PANTALLA PARA EMPEZAR', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#f3f4f6',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(11)
      .setVisible(!startInReadyState);
    this.previousScoreText = this.add
      .text(GAME_WIDTH / 2, 476, `ANTERIOR: ${this.previousScore}`, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#d6e4e6',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(10)
      .setVisible(!startInReadyState);
    this.waitInstructionText = this.add
      .text(GAME_WIDTH / 2, 420, 'TOCÁ PARA VOLAR', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#f3f4f6',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(11)
      .setVisible(startInReadyState);
  }

  playArcadeSound(key, volume = 0.35) {
    if (!this.audioEnabled) return;

    this.sound.play(key, { volume });
  }

  handleFlightInput() {
    if (this.hasImpacted || this.isRestarting) return;

    this.audioEnabled = true;
    if (!this.hasStarted) {
      this.hasStarted = true;
      this.isReady = true;
      this.titleText.setVisible(false);
      this.handGraphic.setVisible(false);
      this.startInstructionText.setVisible(false);
      this.previousScoreText.setVisible(false);
      this.tero.setVisible(true);
      this.scoreText.setVisible(true);
      this.personalBestText.setVisible(true);
      this.waitInstructionText.setVisible(true);
      return;
    }

    if (!this.isFlying) {
      this.isFlying = true;
      this.isReady = false;
      this.waitInstructionText.setVisible(false);
    }

    this.verticalVelocity = -FLAP_VELOCITY;
    this.playArcadeSound('tero-flap');
  }

  registerImpact(reason) {
    if (this.hasImpacted) return false;

    this.hasImpacted = true;
    this.impactCount += 1;
    this.impactReason = reason;
    this.isFlying = false;
    this.verticalVelocity = 0;
    this.playArcadeSound('tero-hit', 0.45);
    this.tero.anims.stop();
    saveScore(PREVIOUS_SCORE_STORAGE_KEY, this.score);
    this.showGameOver();
    return true;
  }

  showGameOver() {
    this.scoreText.setVisible(false);
    this.personalBestText.setVisible(false);

    this.gameOverShade = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.68)
      .setDepth(30);
    this.gameOverTitle = this.add
      .text(GAME_WIDTH / 2, 246, 'GAME OVER', {
        fontFamily: 'monospace',
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#f7ffff',
        stroke: '#23653a',
        strokeThickness: 5,
        letterSpacing: 2,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(31);
    this.gameOverScoreText = this.add
      .text(GAME_WIDTH / 2, 296, `PUNTOS: ${this.score}`, {
        fontFamily: 'monospace',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#f7ffff',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(31);
    this.gameOverPersonalBestText = this.add
      .text(GAME_WIDTH / 2, 334, `RÉCORD: ${this.personalBest}`, {
        fontFamily: 'monospace',
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#f6c453',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(31);
    this.retryButton = this.add
      .text(GAME_WIDTH / 2, 402, 'REINTENTAR', {
        fontFamily: 'monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#f7ffff',
        backgroundColor: '#4caa42',
        stroke: '#23653a',
        strokeThickness: 2,
        align: 'center',
        padding: { left: 16, right: 16, top: 10, bottom: 10 },
      })
      .setOrigin(0.5)
      .setDepth(31)
      .setInteractive({ useHandCursor: true });
    this.retryButton.once('pointerup', this.restartGame, this);
  }

  restartGame() {
    if (this.isRestarting) return;

    this.playArcadeSound('tero-restart', 0.35);
    this.isRestarting = true;
    this.scene.restart({ ready: true });
  }

  updateScore() {
    const teroLeft = this.tero.x - this.tero.displayWidth / 2;

    for (const obstacle of this.arcadeBackground.obstacles) {
      if (!obstacle.active || obstacle.scored) continue;

      const pipeRight = obstacle.graphic.x + obstacle.width;
      if (pipeRight >= teroLeft) continue;

      obstacle.scored = true;
      this.score += 1;
      this.scoreText.setText(String(this.score));
      this.playArcadeSound('tero-score', 0.35);
      this.arcadeBackground.setSpeedMultiplier(1 + this.score * SPEED_INCREASE_PER_POINT);

      if (this.score > this.personalBest) {
        this.personalBest = this.score;
        this.personalBestText.setText(`RÉCORD: ${this.personalBest}`);
        saveScore(PERSONAL_BEST_STORAGE_KEY, this.personalBest);
      }
    }
  }

  getTeroCollisionBounds() {
    const frame = this.tero.frame;
    const frameWidth = frame.realWidth;
    const frameHeight = frame.realHeight;
    const animationFrame = this.tero.anims.currentFrame;
    const visibleBounds = TERO_VISIBLE_BOUNDS[animationFrame?.textureKey] ?? {
      left: 0,
      top: 0,
      right: frameWidth,
      bottom: frameHeight,
    };
    const scaleX = this.tero.displayWidth / frameWidth;
    const scaleY = this.tero.displayHeight / frameHeight;
    const frameLeft = this.tero.x - this.tero.displayOriginX * scaleX;
    const frameTop = this.tero.y - this.tero.displayOriginY * scaleY;

    return {
      left: frameLeft + visibleBounds.left * scaleX,
      right: frameLeft + visibleBounds.right * scaleX,
      top: frameTop + visibleBounds.top * scaleY,
      bottom: frameTop + visibleBounds.bottom * scaleY,
    };
  }

  getObstacleImpactReason() {
    const teroBounds = this.getTeroCollisionBounds();

    for (const obstacle of this.arcadeBackground.obstacles) {
      const pipeLeft = obstacle.graphic.x;
      const pipeRight = pipeLeft + obstacle.width;
      if (teroBounds.right <= pipeLeft || teroBounds.left >= pipeRight) continue;

      const gapTop = obstacle.gapCenter - obstacle.gapHeight / 2;
      const gapBottom = obstacle.gapCenter + obstacle.gapHeight / 2;
      if (teroBounds.top < gapTop) return 'upper-pipe';
      if (teroBounds.bottom > gapBottom) return 'lower-pipe';
    }

    return null;
  }

  update(_time, delta) {
    if (!this.isFlying || this.hasImpacted) return;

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

    if (nextY <= ceilingY && this.verticalVelocity < 0) {
      this.tero.y = ceilingY;
      this.registerImpact('ceiling');
      return;
    }

    if (nextY >= floorY && this.verticalVelocity > 0) {
      this.tero.y = floorY;
      this.registerImpact('ground');
      return;
    }

    this.tero.y = nextY;
    const pipeImpact = this.getObstacleImpactReason();
    if (pipeImpact) {
      this.registerImpact(pipeImpact);
      return;
    }

    this.updateScore();
  }
}
