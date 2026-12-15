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
const MUSIC_ENABLED_STORAGE_KEY = 'tero.musicEnabled';
const MUSIC_SOUND_KEY = 'tero-background-music';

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

function loadMusicPreference() {
  try {
    const storedValue = window.localStorage.getItem(MUSIC_ENABLED_STORAGE_KEY);
    return storedValue === null || storedValue === 'true';
  } catch {
    return null;
  }
}

function saveMusicPreference(enabled) {
  try {
    window.localStorage.setItem(MUSIC_ENABLED_STORAGE_KEY, String(enabled));
  } catch {
    // Keep the in-memory preference even when browser storage is unavailable.
  }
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
    this.load.image('tero-hand', 'assets/tero-hand.png');
    this.load.audio('tero-flap', 'assets/audio/flap.wav');
    this.load.audio('tero-score', 'assets/audio/score.wav');
    this.load.audio('tero-hit', 'assets/audio/hit.wav');
    this.load.audio('tero-restart', 'assets/audio/restart.wav');
    this.load.audio(MUSIC_SOUND_KEY, 'assets/audio/music-loop.wav');
  }

  create() {
    this.time.paused = false;
    this.tweens.resumeAll();
    this.arcadeBackground = createArcadeBackground(this);

    // Keep sampling crisp for this pixel-art character, without changing the
    // renderer settings for the rest of the project.
    for (const { key } of FLIGHT_FRAMES) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    this.textures.get('tero-hand').setFilter(Phaser.Textures.FilterMode.NEAREST);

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

    this.handGraphic = this.add
      .image(GAME_WIDTH / 2, 290, 'tero-hand')
      .setDisplaySize(132, 132)
      .setDepth(10)
      .setVisible(!startInReadyState);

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
    const savedMusicPreference = loadMusicPreference();
    const existingMusicController = this.game.teroMusicController;
    this.musicEnabled = savedMusicPreference ?? existingMusicController?.enabled ?? true;
    this.musicController = this.getMusicController();
    this.musicController.enabled = this.musicEnabled;
    if (!this.musicEnabled) this.stopBackgroundMusic();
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

    this.isPaused = false;
    this.pauseButton = null;
    this.pauseMenu = null;
    this.createPauseInterface();
  }

  createPauseInterface() {
    this.pauseButton = this.add
      .graphics()
      .setPosition(GAME_WIDTH - 36, 36)
      .setDepth(24)
      .setVisible(false);
    this.pauseButton.fillStyle(0x101925, 0.82).fillCircle(0, 0, 27);
    this.pauseButton.lineStyle(1.5, 0xd9e6f3, 0.3).strokeCircle(0, 0, 26.25);
    this.pauseButton.fillStyle(0xf7fbff, 0.96);
    this.pauseButton.fillRoundedRect(-7, -10, 5, 20, 2);
    this.pauseButton.fillRoundedRect(2, -10, 5, 20, 2);

    this.pauseMenu = this.add.container(0, 0).setDepth(50).setVisible(false);
    this.pauseMenuHitAreas = [];
    const shade = this.add.graphics();
    shade.fillStyle(0x050a12, 0.7).fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.pauseMenu.add(shade);

    const card = this.add.graphics();
    card.fillStyle(0x121d2b, 0.98).fillRoundedRect(28, 144, 304, 352, 22);
    card.lineStyle(1.5, 0x9cb1c9, 0.3).strokeRoundedRect(28.75, 144.75, 302.5, 350.5, 21);
    card.lineStyle(1, 0xffffff, 0.07).strokeRoundedRect(34, 150, 292, 340, 18);
    this.pauseMenu.add(card);

    this.pauseMenu.add(this.add.text(GAME_WIDTH / 2, 194, 'PAUSA', {
      fontFamily: 'monospace', fontSize: '25px', fontStyle: 'bold',
      color: '#f4f7fb', letterSpacing: 4, align: 'center',
    }).setOrigin(0.5));
    const divider = this.add.graphics();
    divider.fillStyle(0x8fa4bc, 0.2).fillRoundedRect(82, 222, 196, 2, 1);
    this.pauseMenu.add(divider);

    this.createPauseActionButton({
      x: 180, y: 276, width: 248, height: 60, label: 'CONTINUAR',
      primary: true, icon: 'play', onActivate: this.resumeGame,
    });

    this.pauseMusicButtonArt = this.add.graphics();
    this.drawPauseMenuButton(this.pauseMusicButtonArt, 180, 354, 248, 58, 'music');
    this.pauseMenu.add(this.pauseMusicButtonArt);
    this.pauseMenu.add(this.add.text(88, 354, '♫', {
      fontFamily: 'monospace', fontSize: '24px', fontStyle: 'bold', color: '#7ce3c9',
    }).setOrigin(0.5));
    this.pauseMenu.add(this.add.text(116, 354, 'MÚSICA', {
      fontFamily: 'monospace', fontSize: '13px', fontStyle: 'bold', color: '#e7edf4',
    }).setOrigin(0, 0.5));
    this.pauseMusicPillArt = this.add.graphics();
    this.pauseMusicStatusText = this.add.text(275, 354, '', {
      fontFamily: 'monospace', fontSize: '11px', fontStyle: 'bold', align: 'center',
    }).setOrigin(0.5);
    this.pauseMenu.add([this.pauseMusicPillArt, this.pauseMusicStatusText]);
    this.updatePauseMusicIndicator();
    const musicHitArea = this.add.zone(180, 354, 248, 58)
      .setOrigin(0.5)
      .setDepth(51)
      .setInteractive({ useHandCursor: true })
      .setVisible(false);
    musicHitArea.on('pointerover', () => this.drawPauseMenuButton(this.pauseMusicButtonArt, 180, 354, 248, 58, 'music-hover'));
    musicHitArea.on('pointerout', () => this.drawPauseMenuButton(this.pauseMusicButtonArt, 180, 354, 248, 58, 'music'));
    musicHitArea.on('pointerdown', () => this.drawPauseMenuButton(this.pauseMusicButtonArt, 180, 354, 248, 58, 'music-pressed'));
    musicHitArea.on('pointerup', () => {
      if (!this.isPaused) return;
      this.toggleMusic();
      this.drawPauseMenuButton(this.pauseMusicButtonArt, 180, 354, 248, 58, 'music');
    });
    this.pauseMenuHitAreas.push(musicHitArea);

    this.createPauseActionButton({
      x: 180, y: 432, width: 248, height: 56, label: 'REINICIAR',
      primary: false, icon: 'restart', onActivate: this.restartGame,
    });
  }

  createPauseActionButton({ x, y, width, height, label, primary, icon, onActivate }) {
    const background = this.add.graphics();
    const mode = primary ? 'primary' : 'secondary';
    this.drawPauseMenuButton(background, x, y, width, height, mode);

    const iconArt = this.add.graphics();
    if (icon === 'play') {
      iconArt.fillStyle(0x12332f, 0.95).fillTriangle(x - 76, y - 9, x - 76, y + 9, x - 61, y);
    } else {
      iconArt.lineStyle(2, 0xf3c977, 0.98).strokeCircle(x - 68, y, 8);
      iconArt.fillStyle(0xf3c977, 0.98).fillTriangle(x - 61, y - 9, x - 57, y - 2, x - 66, y - 2);
    }
    const labelText = this.add.text(x + 12, y, label, {
      fontFamily: 'monospace', fontSize: '15px', fontStyle: 'bold',
      color: primary ? '#102a27' : '#f3c977', letterSpacing: 1, align: 'center',
    }).setOrigin(0.5);
    const hitArea = this.add.zone(x, y, width, height)
      .setOrigin(0.5)
      .setDepth(51)
      .setInteractive({ useHandCursor: true })
      .setVisible(false);
    hitArea.on('pointerover', () => this.drawPauseMenuButton(background, x, y, width, height, `${mode}-hover`));
    hitArea.on('pointerout', () => this.drawPauseMenuButton(background, x, y, width, height, mode));
    hitArea.on('pointerdown', () => this.drawPauseMenuButton(background, x, y, width, height, `${mode}-pressed`));
    hitArea.on('pointerup', () => {
      if (!this.isPaused) return;
      this.drawPauseMenuButton(background, x, y, width, height, mode);
      onActivate.call(this);
    });
    this.pauseMenu.add([background, iconArt, labelText]);
    this.pauseMenuHitAreas.push(hitArea);
  }

  drawPauseMenuButton(graphics, x, y, width, height, style) {
    const styles = {
      primary: [0x55d2b5, 0xc0fff0],
      'primary-hover': [0x6de2c7, 0xd5fff5],
      'primary-pressed': [0x3db99e, 0xa9f3df],
      secondary: [0x202d3d, 0x52657a],
      'secondary-hover': [0x2b3c50, 0x7389a1],
      'secondary-pressed': [0x182433, 0x43556a],
      music: [0x1b2938, 0x46596e],
      'music-hover': [0x26384b, 0x70869e],
      'music-pressed': [0x172332, 0x52667c],
    };
    const [fill, stroke] = styles[style];
    graphics.clear();
    graphics.fillStyle(fill, 0.98).fillRoundedRect(x - width / 2, y - height / 2, width, height, 14);
    graphics.lineStyle(1.25, stroke, style.startsWith('primary') ? 0.88 : 0.72)
      .strokeRoundedRect(x - width / 2 + 0.6, y - height / 2 + 0.6, width - 1.2, height - 1.2, 13.5);
  }

  updatePauseMusicIndicator() {
    const enabled = this.musicEnabled;
    this.pauseMusicPillArt.clear();
    this.pauseMusicPillArt.fillStyle(enabled ? 0x4bd2ae : 0x4b5868, 0.98)
      .fillRoundedRect(251, 340, 48, 28, 14);
    this.pauseMusicPillArt.lineStyle(1, enabled ? 0x9bffe5 : 0x8793a2, 0.58)
      .strokeRoundedRect(251.5, 340.5, 47, 27, 13.5);
    this.pauseMusicStatusText
      .setText(enabled ? 'ON' : 'OFF')
      .setStyle({ color: enabled ? '#0c2a25' : '#f0f3f7' });
  }

  getMusicController() {
    if (!this.game.teroMusicController) {
      const manager = this.game.sound;
      const controller = {
        manager,
        sound: manager.add(MUSIC_SOUND_KEY, { loop: true, volume: 0.2 }),
        enabled: true,
        pending: false,
      };
      controller.onUnlocked = () => {
        if (!controller.enabled || !controller.pending) return;

        controller.pending = false;
        if (controller.sound.isPaused) {
          controller.sound.resume();
        } else if (!controller.sound.isPlaying) {
          controller.sound.play();
        }
      };
      manager.on(Phaser.Sound.Events.UNLOCKED, controller.onUnlocked);
      this.game.teroMusicController = controller;
    }

    return this.game.teroMusicController;
  }

  startBackgroundMusic() {
    const controller = this.musicController;
    if (!controller.enabled) return;

    const sound = controller.sound;
    if (sound.isPlaying) {
      controller.pending = false;
      return;
    }
    if (controller.manager.locked) {
      controller.pending = true;
      return;
    }

    controller.pending = false;
    if (sound.isPaused) {
      sound.resume();
    } else {
      sound.play();
    }
  }

  stopBackgroundMusic() {
    const controller = this.musicController;
    controller.pending = false;
    if (controller.sound.isPlaying || controller.sound.isPaused) {
      controller.sound.stop();
    }
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    this.musicController.enabled = this.musicEnabled;
    saveMusicPreference(this.musicEnabled);
    this.updatePauseMusicIndicator();

    if (this.musicEnabled) {
      this.startBackgroundMusic();
    } else {
      this.stopBackgroundMusic();
    }
  }

  setPauseMenuVisible(visible) {
    this.pauseMenu.setVisible(visible);
    for (const hitArea of this.pauseMenuHitAreas) {
      hitArea.setVisible(visible);
    }
  }

  pauseGame() {
    if (!this.isFlying || this.hasImpacted || this.isRestarting || this.isPaused) return;

    this.isPaused = true;
    this.pauseButton.setVisible(false);
    this.tero.anims.pause();
    this.time.paused = true;
    this.tweens.pauseAll();
    this.setPauseMenuVisible(true);
  }

  resumeGame() {
    if (!this.isPaused) return;

    this.setPauseMenuVisible(false);
    this.isPaused = false;
    this.time.paused = false;
    this.tweens.resumeAll();
    this.tero.anims.resume();
    this.pauseButton.setVisible(this.isFlying && !this.hasImpacted);
  }

  isPauseButtonPointer(pointer) {
    return Boolean(
      pointer
      && pointer.x >= GAME_WIDTH - 64
      && pointer.x <= GAME_WIDTH - 8
      && pointer.y >= 8
      && pointer.y <= 64,
    );
  }

  playArcadeSound(key, volume = 0.35) {
    if (!this.audioEnabled) return;

    this.sound.play(key, { volume });
  }

  handleFlightInput(pointer) {
    if (this.isPaused) return;
    if (this.isPauseButtonPointer(pointer)) {
      this.pauseGame();
      return;
    }

    this.startBackgroundMusic();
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
      this.pauseButton.setVisible(true);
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
    this.pauseButton.setVisible(false);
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
    if (this.isPaused || !this.isFlying || this.hasImpacted) return;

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
