import { GAME_HEIGHT, GAME_WIDTH } from '../constants.js';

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

export default function createArcadeBackground(scene) {
  const sky = scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x70c5ce)
    .setDepth(LAYER_DEPTH.sky);

  const clouds = scene.add.graphics().setDepth(LAYER_DEPTH.clouds);
  drawPixelCloud(clouds, 20, 88, ['00011000', '00111100', '01111110', '11111111', '11111111', '01111110']);
  drawPixelCloud(clouds, 270, 180, ['0001000', '0011100', '0111110', '1111111', '1111111']);
  drawPixelCloud(clouds, 68, 350, ['001100', '011110', '111111', '111111']);

  const vegetation = scene.add.graphics().setDepth(LAYER_DEPTH.vegetation);
  const bush = ['001100', '011110', '111111', '111111'];
  drawBush(vegetation, -8, 520, bush);
  drawBush(vegetation, 54, 528, ['0110', '1111', '1111'], 8);
  drawBush(vegetation, 124, 512, bush);
  drawBush(vegetation, 224, 520, bush);
  drawBush(vegetation, 310, 528, ['0110', '1111', '1111'], 8);

  const ground = scene.add.graphics().setDepth(LAYER_DEPTH.ground);
  const grassTop = 552;

  // Soil base and a darker lower band.
  ground.fillStyle(0xc28149, 1);
  ground.fillRect(0, grassTop + 12, GAME_WIDTH, GAME_HEIGHT - grassTop - 12);
  ground.fillStyle(0xa9683b, 1);
  ground.fillRect(0, 604, GAME_WIDTH, GAME_HEIGHT - 604);
  ground.fillStyle(0xd19150, 1);
  ground.fillRect(0, 568, GAME_WIDTH, 8);

  // Sparse square soil flecks; these stay aligned to the pixel grid.
  ground.fillStyle(0x925b37, 1);
  [
    [18, 588, 8, 4], [58, 612, 8, 4], [112, 584, 8, 4],
    [154, 624, 8, 4], [207, 596, 8, 4], [257, 616, 8, 4],
    [310, 588, 8, 4], [334, 628, 8, 4],
  ].forEach(([x, y, width, height]) => ground.fillRect(x, y, width, height));
  ground.fillStyle(0xd19150, 1);
  [[34, 628], [88, 596], [184, 580], [286, 592]].forEach(([x, y]) => {
    ground.fillRect(x, y, 8, 4);
  });

  // Flat, bright grass cap with a darker pixel edge under it.
  ground.fillStyle(0x5cae35, 1);
  ground.fillRect(0, grassTop, GAME_WIDTH, 12);
  ground.fillStyle(0x91d641, 1);
  ground.fillRect(0, grassTop, GAME_WIDTH, 4);
  ground.fillStyle(0x438b31, 1);
  ground.fillRect(0, grassTop + 8, GAME_WIDTH, 4);

  // Small stepped tufts make the top edge read as pixel-art grass, not a vector line.
  ground.fillStyle(0x80c83b, 1);
  [[8, grassTop - 4], [56, grassTop - 4], [120, grassTop - 4], [184, grassTop - 4], [248, grassTop - 4], [320, grassTop - 4]]
    .forEach(([x, y]) => ground.fillRect(x, y, 8, 4));

  return { sky, clouds, vegetation, ground };
}
