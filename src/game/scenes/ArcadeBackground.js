import { GAME_HEIGHT, GAME_WIDTH } from '../constants.js';

const GROUND_SURFACE_Y = 552;
const GROUND_RENDER_TOP = GROUND_SURFACE_Y - 4;
const GROUND_SPEED = 60;
const CLOUD_SPEED = 12;
const VEGETATION_SPEED = 30;

const LAYER_DEPTH = {
  sky: -20,
  clouds: -10,
  vegetation: -5,
  ground: 0,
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

function createLayerScroller(elements, speed, gap) {
  let fractionalPixels = 0;

  return (deltaMs) => {
    fractionalPixels += (speed * deltaMs) / 1000;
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

  // Two prebuilt 360px segments retain the existing 60px/s ground loop.
  const firstGround = scene.add.graphics().setDepth(LAYER_DEPTH.ground);
  const secondGround = scene.add.graphics().setDepth(LAYER_DEPTH.ground).setX(GAME_WIDTH);
  drawGround(firstGround);
  drawGround(secondGround);

  let groundDistance = 0;
  const updateGround = (deltaMs) => {
    groundDistance = (groundDistance + (GROUND_SPEED * deltaMs) / 1000) % GAME_WIDTH;
    const pixelOffset = Math.floor(groundDistance);
    firstGround.x = pixelOffset === 0 ? 0 : -pixelOffset;
    secondGround.x = GAME_WIDTH - pixelOffset;
  };

  const scrollClouds = createLayerScroller(clouds, CLOUD_SPEED, 64);
  const scrollVegetation = createLayerScroller(vegetation, VEGETATION_SPEED, 24);
  const updateDistantLayers = (deltaMs) => {
    scrollClouds(deltaMs);
    scrollVegetation(deltaMs);
  };

  return {
    sky,
    clouds,
    vegetation,
    ground: [firstGround, secondGround],
    updateGround,
    updateDistantLayers,
  };
}
