import { GAME_HEIGHT, GAME_WIDTH } from '../constants.js';

const GROUND_SURFACE_Y = 552;
const GROUND_RENDER_TOP = GROUND_SURFACE_Y - 4;
const GROUND_SPEED = 72;
const CLOUD_SPEED = 14.4;
const VEGETATION_SPEED = 36;
const OBSTACLE_SPEED = 72;
const OBSTACLE_WIDTH = 72;
const OBSTACLE_GAP_HEIGHT = 144;
const OBSTACLE_SPACING = 220;
const OBSTACLE_CAP_HEIGHT = 24;
const OBSTACLE_POOL_SIZE = 3;
const OBSTACLE_GAP_CENTERS = [220, 340, 260, 375, 300, 190];
const MAX_SPEED_MULTIPLIER = 1.5;

const LAYER_DEPTH = {
  sky: -20,
  clouds: -10,
  vegetation: -5,
  ground: 0,
  obstacles: 5,
};

function drawPixelCloud(graphics, x, y, rows, cellSize = 8) {
  rows.forEach((row, rowIndex) => {
    row.split('').forEach((pixel, columnIndex) => {
      if (pixel !== '1') return;

      // A single cooler shade on the lower row keeps the cloud blocky and crisp.
      const color = rowIndex === rows.length - 1 ? 0xe4f2f3 : 0xf7ffff;
      graphics.fillStyle(color, 1);
      graphics.fillRect(
        x + columnIndex * cellSize,
        y + rowIndex * cellSize,
        cellSize,
        cellSize,
      );
    });
  });
}

function drawBush(graphics, x, y, rows, cellSize = 8) {
  rows.forEach((row, rowIndex) => {
    const color = rowIndex === rows.length - 1 ? 0x347f37 : rowIndex === rows.length - 2 ? 0x4c9e3d : 0x70c84b;
    graphics.fillStyle(color, 1);

    row.split('').forEach((pixel, columnIndex) => {
      if (pixel === '1') {
        graphics.fillRect(
          x + columnIndex * cellSize,
          y + rowIndex * cellSize,
          cellSize,
          cellSize,
        );
      }
    });
  });
}

function createCloud(scene, x, y, rows, cellSize = 8) {
  const graphic = scene.add.graphics().setDepth(LAYER_DEPTH.clouds).setX(x);
  drawPixelCloud(graphic, 0, y, rows, cellSize);
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0) * cellSize;

  return { graphic, width };
}

function createBush(scene, x, y, rows, cellSize = 8) {
  const graphic = scene.add.graphics().setDepth(LAYER_DEPTH.vegetation).setX(x);
  drawBush(graphic, 0, y, rows, cellSize);
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0) * cellSize;

  return { graphic, width };
}

function createLayerScroller(elements, baseSpeed, gap, speedState) {
  let fractionalPixels = 0;

  return (deltaMs) => {
    fractionalPixels += (baseSpeed * speedState.multiplier * deltaMs) / 1000;
    const pixelStep = Math.floor(fractionalPixels);
    if (pixelStep === 0) return;

    fractionalPixels -= pixelStep;
    for (let i = 0; i < elements.length; i++) {
      elements[i].graphic.x -= pixelStep;
    }

    for (let i = 0; i < elements.length; i++) {
      const element = elements[i];
      if (element.graphic.x + element.width >= 0) continue;

      let rightmost = -Infinity;
      for (let j = 0; j < elements.length; j++) {
        if (i === j) continue;
        rightmost = Math.max(rightmost, elements[j].graphic.x + elements[j].width);
      }

      element.graphic.x = Math.max(GAME_WIDTH, rightmost + gap);
    }
  };
}

function drawPipeBody(graphics, y, height) {
  if (height <= 0) return;

  graphics.fillStyle(0x23653a, 1);
  graphics.fillRect(4, y, 64, height);
  graphics.fillStyle(0x4caa42, 1);
  graphics.fillRect(8, y, 56, height);
  graphics.fillStyle(0x83d34b, 1);
  graphics.fillRect(16, y, 8, height);
  graphics.fillStyle(0x37823c, 1);
  graphics.fillRect(56, y, 8, height);
}

function drawPipeCap(graphics, y) {
  graphics.fillStyle(0x23653a, 1);
  graphics.fillRect(0, y, OBSTACLE_WIDTH, OBSTACLE_CAP_HEIGHT);
  graphics.fillStyle(0x4caa42, 1);
  graphics.fillRect(4, y + 4, OBSTACLE_WIDTH - 8, OBSTACLE_CAP_HEIGHT - 8);
  graphics.fillStyle(0x83d34b, 1);
  graphics.fillRect(8, y + 4, 8, OBSTACLE_CAP_HEIGHT - 8);
  graphics.fillStyle(0x37823c, 1);
  graphics.fillRect(OBSTACLE_WIDTH - 16, y + 4, 8, OBSTACLE_CAP_HEIGHT - 8);
  graphics.fillStyle(0x23653a, 1);
  graphics.fillRect(0, y + OBSTACLE_CAP_HEIGHT - 4, OBSTACLE_WIDTH, 4);
}

function drawPipePair(graphics, gapCenter) {
  graphics.clear();
  const gapTop = gapCenter - OBSTACLE_GAP_HEIGHT / 2;
  const gapBottom = gapTop + OBSTACLE_GAP_HEIGHT;

  // The upper pipe hangs from the top and the lower pipe rises from the ground.
  drawPipeBody(graphics, 0, gapTop - OBSTACLE_CAP_HEIGHT);
  drawPipeCap(graphics, gapTop - OBSTACLE_CAP_HEIGHT);
  drawPipeCap(graphics, gapBottom);
  drawPipeBody(graphics, gapBottom + OBSTACLE_CAP_HEIGHT, GROUND_SURFACE_Y - gapBottom - OBSTACLE_CAP_HEIGHT);
}

function createObstaclePair(scene, x, gapCenter) {
  const graphic = scene.add.graphics().setDepth(LAYER_DEPTH.obstacles).setX(x).setVisible(false);
  drawPipePair(graphic, gapCenter);

  return { graphic, width: OBSTACLE_WIDTH, gapCenter, gapHeight: OBSTACLE_GAP_HEIGHT, active: false, scored: false };
}

function drawGround(graphics) {
  const grassTop = GROUND_SURFACE_Y;

  // Soil base and a darker lower band.
  graphics.fillStyle(0xc28149, 1);
  graphics.fillRect(0, grassTop + 12, GAME_WIDTH, GAME_HEIGHT - grassTop - 12);
  graphics.fillStyle(0xa9683b, 1);
  graphics.fillRect(0, 604, GAME_WIDTH, GAME_HEIGHT - 604);
  graphics.fillStyle(0xd19150, 1);
  graphics.fillRect(0, 568, GAME_WIDTH, 8);

  // Sparse square soil flecks; identical edges make the 360px segment tile seamlessly.
  graphics.fillStyle(0x925b37, 1);
  [
    [18, 588, 8, 4], [58, 612, 8, 4], [112, 584, 8, 4],
    [154, 624, 8, 4], [207, 596, 8, 4], [257, 616, 8, 4],
    [310, 588, 8, 4], [334, 628, 8, 4],
  ].forEach(([x, y, width, height]) => graphics.fillRect(x, y, width, height));
  graphics.fillStyle(0xd19150, 1);
  [[34, 628], [88, 596], [184, 580], [286, 592]].forEach(([x, y]) => {
    graphics.fillRect(x, y, 8, 4);
  });

  // Flat, bright grass cap with a darker pixel edge under it.
  graphics.fillStyle(0x5cae35, 1);
  graphics.fillRect(0, grassTop, GAME_WIDTH, 12);
  graphics.fillStyle(0x91d641, 1);
  graphics.fillRect(0, grassTop, GAME_WIDTH, 4);
  graphics.fillStyle(0x438b31, 1);
  graphics.fillRect(0, grassTop + 8, GAME_WIDTH, 4);

  // Small stepped tufts make the top edge read as pixel-art grass, not a vector line.
  graphics.fillStyle(0x80c83b, 1);
  [[8, GROUND_RENDER_TOP], [56, GROUND_RENDER_TOP], [120, GROUND_RENDER_TOP], [184, GROUND_RENDER_TOP], [248, GROUND_RENDER_TOP], [320, GROUND_RENDER_TOP]]
    .forEach(([x, y]) => graphics.fillRect(x, y, 8, 4));
}

export default function createArcadeBackground(scene) {
  const speedState = { multiplier: 1 };
  const sky = scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x70c5ce)
    .setDepth(LAYER_DEPTH.sky);

  // These positions and shapes match the approved static layout exactly.
  const clouds = [
    createCloud(scene, 20, 88, ['00011000', '00111100', '01111110', '11111111', '11111111', '01111110']),
    createCloud(scene, 270, 180, ['0001000', '0011100', '0111110', '1111111', '1111111']),
    createCloud(scene, 68, 350, ['001100', '011110', '111111', '111111']),
  ];
  const vegetation = [
    createBush(scene, -8, 520, ['001100', '011110', '111111', '111111']),
    createBush(scene, 54, 528, ['0110', '1111', '1111']),
    createBush(scene, 124, 512, ['001100', '011110', '111111', '111111']),
    createBush(scene, 224, 520, ['001100', '011110', '111111', '111111']),
    createBush(scene, 310, 528, ['0110', '1111', '1111']),
  ];

  // Two prebuilt 360px segments retain the existing 72px/s ground loop.
  const firstGround = scene.add.graphics().setDepth(LAYER_DEPTH.ground);
  const secondGround = scene.add.graphics().setDepth(LAYER_DEPTH.ground).setX(GAME_WIDTH);
  drawGround(firstGround);
  drawGround(secondGround);

  let groundDistance = 0;
  const updateGround = (deltaMs) => {
    groundDistance = (groundDistance + (GROUND_SPEED * speedState.multiplier * deltaMs) / 1000) % GAME_WIDTH;
    const pixelOffset = Math.floor(groundDistance);
    firstGround.x = pixelOffset === 0 ? 0 : -pixelOffset;
    secondGround.x = GAME_WIDTH - pixelOffset;
  };

  const scrollClouds = createLayerScroller(clouds, CLOUD_SPEED, 64, speedState);
  const scrollVegetation = createLayerScroller(vegetation, VEGETATION_SPEED, 24, speedState);
  const updateDistantLayers = (deltaMs) => {
    scrollClouds(deltaMs);
    scrollVegetation(deltaMs);
  };

  let nextGapIndex = OBSTACLE_POOL_SIZE;
  let obstacleFractionalPixels = 0;
  const obstacles = Array.from({ length: OBSTACLE_POOL_SIZE }, (_, index) => (
    createObstaclePair(
      scene,
      GAME_WIDTH + index * OBSTACLE_SPACING,
      OBSTACLE_GAP_CENTERS[index],
    )
  ));
  const updateObstacles = (deltaMs) => {
    obstacleFractionalPixels += (OBSTACLE_SPEED * speedState.multiplier * deltaMs) / 1000;
    const pixelStep = Math.floor(obstacleFractionalPixels);
    if (pixelStep === 0) return;

    obstacleFractionalPixels -= pixelStep;
    for (let i = 0; i < obstacles.length; i++) {
      const obstacle = obstacles[i];
      obstacle.graphic.x -= pixelStep;
      if (!obstacle.active) {
        obstacle.active = true;
        obstacle.graphic.setVisible(true);
      }
    }

    for (let i = 0; i < obstacles.length; i++) {
      const obstacle = obstacles[i];
      if (obstacle.graphic.x + OBSTACLE_WIDTH >= 0) continue;

      let rightmost = -Infinity;
      for (let j = 0; j < obstacles.length; j++) {
        if (i === j) continue;
        rightmost = Math.max(rightmost, obstacles[j].graphic.x);
      }

      const nextCenter = OBSTACLE_GAP_CENTERS[nextGapIndex % OBSTACLE_GAP_CENTERS.length];
      nextGapIndex += 1;
      obstacle.graphic.x = rightmost + OBSTACLE_SPACING;
      obstacle.gapCenter = nextCenter;
      obstacle.scored = false;
      drawPipePair(obstacle.graphic, nextCenter);
    }
  };

  const setSpeedMultiplier = (multiplier) => {
    const requestedMultiplier = Number(multiplier);
    speedState.multiplier = Number.isFinite(requestedMultiplier)
      ? Math.min(Math.max(requestedMultiplier, 1), MAX_SPEED_MULTIPLIER)
      : 1;
  };

  return {
    sky,
    clouds,
    vegetation,
    ground: [firstGround, secondGround],
    obstacles,
    updateGround,
    updateDistantLayers,
    updateObstacles,
    setSpeedMultiplier,
  };
}
