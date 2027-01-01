/* The oil-painted terrain follows the same cells as movement and interaction. */
(function (SD) {
  'use strict';
  const T = 48;
  const themes = {
    map1: { atlas: 'gate', span: [238, 144, 152, 180], shade: '#27140b', edge: '#d2a36a', detail: frontHall },
    map2: { atlas: 'forest', span: [258, 209, 255, 220], shade: '#091d1e', edge: '#8d9a61', detail: woodland },
    map3: { atlas: 'crypt', span: [225, 210, 225, 215], shade: '#080e16', edge: '#a6a59b', detail: crypt },
    map4: { atlas: 'ice', span: [260, 202, 328, 250], shade: '#090f2b', edge: '#92c3df', detail: iceVault },
    map5: { atlas: 'altar', span: [265, 195, 256, 180], shade: '#130c20', edge: '#b58464', detail: altar },
  };
  const atlases = new Map();
  const sceneFiles = {
    map1: 'hall-scene.png',
    map2: 'woodland-scene.png',
    map3: 'crypt-scene.png',
    map4: 'ice-scene.png',
    map5: 'altar-scene.png',
  };
  let forestLog;
  const neighbors = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  function ready(id) {
    const theme = themes[id];
    if (!theme) return false;
    if (!atlases.has(id)) {
      const atlas = { textures: null, scene: null };
      atlases.set(id, atlas);
      const loadAtlas = () => {
        const image = new Image();
        image.decoding = 'async';
        image.onload = () => { atlas.textures = theme.span.map((span, index) => material(image, index, span)); };
        image.src = 'assets/map-scenery/' + theme.atlas + '.png';
      };
      if (sceneFiles[id]) {
        const image = new Image();
        image.decoding = 'async';
        image.onload = () => { atlas.scene = image; };
        image.onerror = loadAtlas;
        image.src = 'assets/map-scenery/' + sceneFiles[id];
      } else {
        loadAtlas();
      }
    }
    const atlas = atlases.get(id);
    return Boolean(atlas.scene || atlas.textures);
  }

  function hasPaintedScene(id) {
    return Boolean(atlases.get(id)?.scene);
  }

  function material(image, index, span) {
    const c = document.createElement('canvas');
    c.width = c.height = span * 2;
    const brush = c.getContext('2d');
    brush.imageSmoothingQuality = 'high';
    const w = image.width / 2, h = image.height / 2;
    const u = (index % 2) * w, v = Math.floor(index / 2) * h;
    // Mirror adjoining edges to keep the brushwork continuous across the repeat.
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      brush.save();
      brush.translate(x * 2 * span, y * 2 * span);
      brush.scale(x ? -1 : 1, y ? -1 : 1);
      brush.drawImage(image, u + 5, v + 5, w - 10, h - 10, 0, 0, span, span);
      brush.restore();
    }
    return c;
  }

  function stroke(ctx, points, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function fillShape(ctx, points, color) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function glow(ctx, x, y, radius, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(0.46, color.slice(0, 7) + '28');
    g.addColorStop(1, color.slice(0, 7) + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function paintPattern(ctx, textures, index, path) {
    ctx.fillStyle = ctx.createPattern(textures[index], 'repeat');
    ctx.fill(path);
  }

  function paintCryptWall(ctx, map, image, flags) {
    if (!flags.fakeWallSeen && !flags.fakeWallOpen) return;
    const dx = image.naturalWidth / map.w;
    const dy = image.naturalHeight / map.h;
    for (const wall of map.fakeWalls) {
      ctx.save();
      ctx.translate(wall.x * T, wall.y * T);
      if (flags.fakeWallOpen) {
        // Restore the adjoining corridor where the painted wall used to be.
        ctx.drawImage(image, (wall.x - 1) * dx, (wall.y - 0.21) * dy,
          dx, dy * 1.43, -2, -10, T + 4, T + 21);
        for (const [x, y, size] of [[3, 3, 5], [11, 7, 3], [42, 4, 5], [4, 38, 5], [9, 42, 3], [40, 39, 4]]) {
          const top = [x - size * 0.4, y - size];
          fillShape(ctx, [[x - size, y], top, [x + size, y], [x, y + size * 0.6]], '#394046');
          stroke(ctx, [[x - size, y], top, [x + size, y]], '#ada081', 0.9);
        }
      } else {
        const crack = [[25, 0], [22, 10], [27, 15], [19, 26], [25, 30], [18, 39], [20, 47]];
        stroke(ctx, crack, '#c5b58e', 3.3);
        stroke(ctx, crack, '#14202c', 2.3);
        stroke(ctx, [[19, 26], [13, 23], [10, 17]], '#14202c', 1.6);
        stroke(ctx, [[25, 30], [32, 26], [36, 29]], '#14202c', 1.6);
      }
      ctx.restore();
    }
  }

  function paint(ctx, map, flags) {
    if (!ready(map.id)) return false;
    const { scene, textures } = atlases.get(map.id);
    if (scene) {
      ctx.save();
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(scene, 0, 0, map.w * T, map.h * T);
      if (map.id === 'map3') paintCryptWall(ctx, map, scene, flags);
      ctx.restore();
      return true;
    }
    const theme = themes[map.id];
    const cell = (x, y) => {
      const tile = map.grid[y]?.[x];
      return tile === 'f' && flags.fakeWallOpen ? '.' : tile;
    };
    const wall = ch => ch === '#' || ch === 'B' || ch === 'f';
    const river = ch => ch === 'w' || ch === 'S' || (ch === 'b' && map.index === 2);
    const paths = { floor: new Path2D(), wall: new Path2D(), carpet: new Path2D(), ice: new Path2D(), water: new Path2D() };
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const tile = cell(x, y);
      const type = wall(tile) ? 'wall' : river(tile) ? 'water' : tile === 'r' ? 'carpet' : tile === 'i' ? 'ice' : 'floor';
      paths[type].rect(x * T, y * T, T, T);
    }
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    paintPattern(ctx, textures, 0, paths.floor);
    paintPattern(ctx, textures, 1, paths.wall);
    paintPattern(ctx, textures, 2, paths.carpet);
    paintPattern(ctx, textures, 2, paths.ice);
    paintPattern(ctx, textures, 3, paths.water);
    textureShade(ctx, map, theme, paths);
    paintWallEdges(ctx, map, theme, cell, wall);
    theme.detail(ctx, map, paths, textures, cell, flags);
    finishEdges(ctx, map, theme);
    ctx.restore();
    return true;
  }

  function textureShade(ctx, map, theme, paths) {
    const width = map.w * T, height = map.h * T;
    const shade = ctx.createLinearGradient(0, 0, width * 0.25, height);
    shade.addColorStop(0, theme.shade + '87');
    shade.addColorStop(0.42, theme.shade + '15');
    shade.addColorStop(1, theme.shade + '55');
    ctx.fillStyle = shade;
    ctx.fill(paths.floor);
    ctx.fill(paths.wall);
    ctx.fillStyle = theme.shade + (map.index === 2 ? '23' : '36');
    ctx.fill(paths.wall);
  }

  function paintWallEdges(ctx, map, theme, cell, wall) {
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      if (!wall(cell(x, y))) continue;
      for (const [side, [dx, dy]] of neighbors.entries()) {
        if (!cell(x + dx, y + dy) || wall(cell(x + dx, y + dy))) continue;
        ctx.save();
        ctx.translate(x * T + T / 2, y * T + T / 2);
        ctx.rotate(side * Math.PI / 2);
        ctx.translate(-T / 2, -T / 2);
        const depth = map.index === 2 ? 12 : side === 2 ? 19 : 9;
        const shadow = ctx.createLinearGradient(0, -depth, 0, 1);
        shadow.addColorStop(0, theme.shade + '00');
        shadow.addColorStop(1, theme.shade + 'bc');
        ctx.fillStyle = shadow;
        ctx.fillRect(0, -depth, T, depth);
        if (map.index !== 2) {
          const rim = ctx.createLinearGradient(0, 0, 0, 9);
          rim.addColorStop(0, theme.shade + 'c9');
          rim.addColorStop(0.35, theme.edge + '57');
          rim.addColorStop(1, theme.shade + '00');
          ctx.fillStyle = rim;
          ctx.fillRect(0, 0, T, 9);
        } else {
          for (let i = 0; i < 3; i++) {
            const u = 7 + i * 15 + Math.sin((x + 2) * (y + i + 1)) * 4;
            stroke(ctx, [[u - 7, 8], [u, 2], [u + 4, -3]], '#343321b0', 3);
            stroke(ctx, [[u - 3, 7], [u, 2], [u + 4, -3]], '#82805482', 1);
          }
        }
        ctx.restore();
      }
    }
  }

  function finishEdges(ctx, map, theme) {
    const w = map.w * T, h = map.h * T;
    const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, Math.hypot(w, h) * 0.55);
    vignette.addColorStop(0, theme.shade + '00');
    vignette.addColorStop(1, theme.shade + '88');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }

  function arch(ctx, x, bottom, width, height, colors) {
    ctx.save();
    ctx.translate(x, bottom);
    const rise = -height + width * 0.45;
    const path = new Path2D();
    path.moveTo(-width / 2, 0);
    path.lineTo(-width / 2, rise);
    path.bezierCurveTo(-width / 2, -height - 8, width / 2, -height - 8, width / 2, rise);
    path.lineTo(width / 2, 0);
    const recess = ctx.createLinearGradient(0, -height, 0, 0);
    recess.addColorStop(0, colors[0]);
    recess.addColorStop(1, colors[1]);
    ctx.fillStyle = recess;
    ctx.fill(path);
    for (const [size, color] of [[15, colors[0]], [10, colors[2]], [2, colors[3]]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = size;
      ctx.stroke(path);
    }
    ctx.restore();
  }

  function frontHall(ctx, map, paths, textures) {
    const x = 5.5 * T;
    ctx.save();
    ctx.clip(paths.floor);
    ctx.globalAlpha = 0.54;
    const threshold = new Path2D();
    threshold.rect(x - T / 2, 0, T, T * 2);
    paintPattern(ctx, textures, 3, threshold);
    ctx.restore();
    for (const [gx, gy] of [[3.4, 2.9], [9.7, 2.1], [3.5, 5.7], [10.5, 6.6], [6.8, 8.3]]) {
      glow(ctx, gx * T, gy * T, 104, '#efab5756');
    }
    // The brass border follows the existing runner, leaving the stone puzzle tiles alone.
    for (const inset of [2, 5, 9]) {
      ctx.strokeStyle = inset === 5 ? '#d4a65a91' : '#6f3d24b5';
      ctx.lineWidth = inset === 5 ? 2 : 1;
      ctx.strokeRect(4 * T + inset, 3 * T + inset, 4 * T - inset * 2, 4 * T - inset * 2);
    }
    glow(ctx, x, 55, 142, '#e8b36875');
    arch(ctx, x, 89, 63, 86, ['#21130d', '#8c4a26', '#997048', '#d9b674']);
    for (const direction of [-1, 1]) {
      stroke(ctx, [[x + direction * 37, 76], [x + direction * 37, 42]], '#d9b67480', 2);
    }
    ctx.strokeStyle = '#c69b57';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, 31, 8, 0, Math.PI * 2);
    ctx.stroke();
    stroke(ctx, [[x, 37], [x, 24], [x - 4, 28]], '#d0a35a', 1.1);
    stroke(ctx, [[x + 4, 26], [x, 30]], '#d0a35a', 1.1);

  }

  function woodland(ctx, map, paths, textures) {
    ctx.save();
    ctx.clip(paths.floor);
    const pathsToWater = new Path2D();
    pathsToWater.moveTo(1.4 * T, 9.7 * T);
    pathsToWater.bezierCurveTo(3.2 * T, 8.8 * T, 4.2 * T, 9.3 * T, 5.2 * T, 7.1 * T);
    pathsToWater.moveTo(5.2 * T, 6.1 * T);
    pathsToWater.bezierCurveTo(4.8 * T, 3.5 * T, 8 * T, 2.6 * T, 10.5 * T, 3.5 * T);
    pathsToWater.bezierCurveTo(12.6 * T, 3.8 * T, 12.7 * T, 1.8 * T, 14.5 * T, 1.45 * T);
    pathsToWater.moveTo(5 * T, 9.1 * T);
    pathsToWater.quadraticCurveTo(9 * T, 10.8 * T, 12.5 * T, 7 * T);
    for (const [width, opacity] of [[41, 0.24], [33, 0.31], [24, 0.57]]) {
      ctx.strokeStyle = ctx.createPattern(textures[2], 'repeat');
      ctx.lineWidth = width;
      ctx.globalAlpha = opacity;
      ctx.stroke(pathsToWater);
    }
    ctx.restore();
    // Wet banks and silver water near the stepping stones.
    for (const side of [6, 7]) {
      const points = Array.from({ length: map.w * 3 - 6 }, (_, i) => [T + i * 16, side * T + Math.sin(i * 1.31) * 2.7]);
      stroke(ctx, points, '#15231de0', 5);
      stroke(ctx, points, '#98a17376', 1.6);
    }
    glow(ctx, 5.5 * T, 9.5 * T, 132, '#fa9d4f89');
    glow(ctx, 4.3 * T, 2.2 * T, 127, '#b0c6a44c');
    glow(ctx, 12.5 * T, 3.6 * T, 142, '#70bfc156');
    glow(ctx, 14.55 * T, 1.5 * T, 92, '#8aafd66a');
  }

  function crypt(ctx, map, paths, textures, cell, flags) {
    ctx.save();
    ctx.clip(paths.floor);
    const rubble = new Path2D();
    rubble.rect(7 * T, 5 * T, 6 * T, 5 * T);
    rubble.rect(T, 9 * T, 3 * T, 3 * T);
    rubble.rect(16 * T, 4 * T, 2 * T, 3 * T);
    ctx.globalAlpha = 0.48;
    paintPattern(ctx, textures, 2, rubble);
    ctx.restore();
    glow(ctx, 9.5 * T, 6 * T, 175, '#98cee16a');
    glow(ctx, 17.5 * T, 5.5 * T, 115, '#6caccb62');
    glow(ctx, 3.3 * T, 10.8 * T, 95, '#f6a6576f');
    glow(ctx, 15.5 * T, 10.1 * T, 105, '#7fb0d058');
    for (const [gx, gy] of [[4.5, 2.45], [10.5, 2.45], [17.5, 4.4], [5.5, 8.5], [17.5, 11.42]]) {
      glow(ctx, gx * T, gy * T, 70, '#f2aa5a58');
      const x = gx * T, y = gy * T;
      stroke(ctx, [[x - 5, y + 4], [x, y + 12], [x + 5, y + 4]], '#835334', 3);
      fillShape(ctx, [[x - 3, y + 4], [x - 3, y - 1], [x + 2, y - 8], [x + 4, y + 1], [x + 2, y + 4]], '#ffbb68');
    }
    // Rusted side-cell grilles visible on the stone above the existing doors.
    for (const [x, y] of [[2.5, 10.15], [17.35, 4.35]]) {
      for (let i = -2; i <= 2; i++) stroke(ctx, [[x * T + i * 6, y * T - 17], [x * T + i * 6, y * T]], '#402c28b5', 3);
      stroke(ctx, [[x * T - 15, y * T - 7], [x * T + 15, y * T - 7]], '#ad714e7b', 1.8);
    }
    if (cell(15, 11) === 'f' && flags.fakeWallSeen) {
      const x = 15 * T, y = 11 * T;
      stroke(ctx, [[x + 19, y + 3], [x + 25, y + 15], [x + 19, y + 25], [x + 31, y + 39]], '#111012', 3);
      stroke(ctx, [[x + 21, y + 4], [x + 28, y + 16], [x + 22, y + 25], [x + 33, y + 39]], '#e9c58d9e', 1.4);
    }
  }

  function crystal(ctx, x, y, width, height, texture) {
    const a = [x - width * 0.55, y + height * 0.24];
    const b = [x - width * 0.30, y - height * 0.35];
    const c = [x + width * 0.06, y - height * 0.78];
    const d = [x + width * 0.45, y - height * 0.36];
    const e = [x + width * 0.58, y + height * 0.2];
    const f = [x + width * 0.04, y + height * 0.44];
    fillShape(ctx, [a, b, c, d, e, f], texture ? ctx.createPattern(texture, 'repeat') : '#101d3cdf');
    fillShape(ctx, [a, b, c, f], '#7fb6da68');
    fillShape(ctx, [b, c, [x - width * 0.04, y], f], '#c0e6f54f');
    fillShape(ctx, [c, d, e, f], '#31497076');
    stroke(ctx, [b, c, d], '#d7effaaf', 1);
    stroke(ctx, [c, f], '#b7d6f872', 1);
  }

  function iceVault(ctx, map, paths, textures, cell) {
    ctx.save();
    ctx.clip(paths.ice);
    ctx.globalAlpha = 0.29;
    paintPattern(ctx, textures, 3, paths.ice);
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      if (cell(x, y) !== 'i') continue;
      const iceOrCrack = ch => ch === 'i' || ch === 'X';
      for (const [side, [dx, dy]] of neighbors.entries()) {
        if (iceOrCrack(cell(x + dx, y + dy))) continue;
        ctx.save();
        ctx.translate(x * T + T / 2, y * T + T / 2);
        ctx.rotate(side * Math.PI / 2);
        ctx.translate(-T / 2, -T / 2);
        ctx.globalAlpha = 1;
        const frost = ctx.createLinearGradient(0, 0, 0, 15);
        frost.addColorStop(0, '#819fb4b5');
        frost.addColorStop(0.3, '#bacce478');
        frost.addColorStop(1, '#b4e4ef00');
        fillShape(ctx, [[0, 0], [T, 0], [48, 8], [34, 5], [24, 13], [10, 6], [0, 10]], frost);
        const n = Math.sin(x * 3 + y * 7) * 3;
        stroke(ctx, [[0, 1], [11, 3], [23, 4 + n], [34, 1], [48, 2]], '#c9e1ea70', 1);
        ctx.restore();
      }
    }
    ctx.restore();
    for (const [x, y, r, color] of [[10.5, 2, 125, '#e6b7798e'], [5.8, 8, 147, '#55b6e46a'], [13, 9.8, 174, '#66cce969'], [2.5, 4.5, 82, '#eab06d65']]) {
      glow(ctx, x * T, y * T, r, color);
    }
    ctx.save();
    ctx.clip(paths.wall);
    for (const x of [1.7, 2.2, 4.9, 7.2, 8.05, 11.9, 13.3, 16.1, 17.35, 17.85]) {
      const amount = Math.sin(x * 3.37);
      crystal(ctx, x * T, 30 + 8 * amount, 15 + Math.abs(amount) * 21, 27 + Math.abs(amount) * 28, textures[3]);
    }
    for (const [y, w, h] of [[3.2, 24, 49], [5.8, 18, 36], [9.4, 26, 58], [10.1, 13, 30], [13.2, 24, 51]]) {
      crystal(ctx, 24, y * T, w, h, textures[3]);
      crystal(ctx, (map.w - 0.54) * T, y * T + 29, w + 1, h + 3, textures[3]);
    }
    ctx.restore();
    arch(ctx, 10.5 * T, 88, 62, 70, ['#182333', '#7d5c40', '#ae8c61', '#edcc89']);
  }

  function altar(ctx, map, paths, textures) {
    const mid = 11.5 * T;
    ctx.save();
    ctx.clip(paths.floor);
    const aisle = new Path2D();
    aisle.rect(mid - 66, T * 2, 132, T * 13);
    ctx.globalAlpha = 0.75;
    paintPattern(ctx, textures, 2, aisle);
    ctx.globalAlpha = 1;
    for (const side of [-1, 1]) {
      const x = mid + side * 65;
      stroke(ctx, [[x, 3 * T], [x, 8.8 * T], [x + side * 24, 9.3 * T], [x + side * 24, 14.7 * T]], '#baa16d83', 1.5);
    }
    for (const radius of [42, 54, 75]) {
      ctx.beginPath();
      ctx.ellipse(mid, 10.5 * T, radius, radius * 0.66, 0, 0, 2 * Math.PI);
      ctx.strokeStyle = '#d9b87982';
      ctx.lineWidth = radius === 54 ? 2 : 1;
      ctx.stroke();
    }
    ctx.restore();
    for (const [x, y] of [[3.35, 6.5], [18.5, 6.5], [6.6, 13.3], [15.5, 9.5]]) glow(ctx, x * T, y * T, 128, '#db9d6662');
    glow(ctx, mid, 3 * T, 165, '#91bee86a');
    arch(ctx, mid, 3.5 * T, 62, 97, ['#25142f', '#30334c', '#775a69', '#cca670']);
    // The chamber's emblem echoes the brass setting and blue crystal of the film.
    ctx.save();
    ctx.translate(mid, 2.22 * T);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.bezierCurveTo(side * 32, 12, side * 8, -5, 0, -23);
      ctx.strokeStyle = '#dcb277b8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    crystal(ctx, 0, 3, 18, 27);
    ctx.restore();
  }

  const torches = {
    map1: [[44, 46], [186, 46], [312, 46], [513, 12], [24, 112], [553, 112], [24, 366], [553, 366]],
    map3: [[24, 252], [216, 112], [454, 112], [840, 183], [694, 287], [936, 347], [264, 384], [838, 486], [506, 535]],
    map5: [[24, 66], [118, 66], [216, 66], [311, 66], [407, 66], [694, 66], [790, 66], [1032, 66],
      [24, 137], [24, 280], [24, 424], [24, 568], [24, 711], [1032, 137], [1032, 280], [1032, 424], [1032, 568], [1032, 711]],
  };
  let amberLight;
  let blueLight;

  function lightSprite(color) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 144;
    glow(canvas.getContext('2d'), 72, 72, 72, color);
    return canvas;
  }

  function drawSceneLights(ctx, map, time) {
    if (!time || !hasPaintedScene(map.id)) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const flames = torches[map.id];
    if (flames) {
      amberLight ??= lightSprite('#ffa538');
      const size = map.id === 'map3' ? 85 : 58;
      for (const [x, y] of flames) {
        ctx.globalAlpha = 0.15 + 0.07 * Math.sin(time * 0.0041 + x) + 0.04 * Math.sin(time * 0.013 + y);
        ctx.drawImage(amberLight, x - size / 2, y - size / 2, size, size);
      }
    }
    if (map.id === 'map4') {
      blueLight ??= lightSprite('#78d9ff');
      for (let i = 0; i < 8; i++) {
        const x = (i % 2 ? 260 : 708) + 38 * Math.sin(i * 5);
        const y = 332 + i * 24;
        ctx.globalAlpha = 0.11 + 0.09 * Math.sin(time * 0.0015 + i * 2);
        ctx.drawImage(blueLight, x - 34, y - 4, 68, 8);
      }
    }
    if (map.id === 'map5') {
      blueLight ??= lightSprite('#78d9ff');
      ctx.globalAlpha = 0.3 + 0.17 * Math.sin(time * 0.0017);
      ctx.drawImage(blueLight, 487, -30, 130, 130);
      ctx.fillStyle = '#b3edff';
      for (let i = 0; i < 18; i++) {
        const x = (i % 2 ? 10 : 12) * T + 11 + (i * 73) % 27;
        const y = 165 + (i * 19) % 206;
        ctx.globalAlpha = 0.25 + 0.24 * Math.sin(time * 0.0019 + 4 * i);
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }
    ctx.restore();
  }

  function forestLogReady() {
    if (!forestLog) {
      forestLog = new Image();
      forestLog.decoding = 'async';
      forestLog.src = 'assets/map-scenery/forest-fallen-log.png';
    }
    return forestLog.complete && forestLog.naturalWidth > 0;
  }

  function drawForestLog(ctx, map) {
    const { x, y } = map.logBlockers[0];
    const width = T * map.logBlockers.length;
    ctx.save();
    ctx.translate(x * T + width / 2, y * T + 46);
    ctx.fillStyle = '#18201180';
    ctx.beginPath();
    ctx.ellipse(0, -6, width / 2, 7, 0, 0, 2 * Math.PI);
    ctx.fill();
    if (forestLogReady()) {
      ctx.drawImage(forestLog, -width / 2, -49, width, 49);
    } else {
      ctx.fillStyle = '#543820';
      ctx.fillRect(-42, -28, 84, 23);
      ctx.fillStyle = '#9b6a42';
      ctx.fillRect(-42, -25, 84, 6);
      ctx.fillStyle = '#d9ad6e';
      ctx.beginPath();
      ctx.ellipse(42, -16, 5, 11, 0, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawAltarGate(ctx, map, x, y, open) {
    if (map.id !== 'map5' || !hasPaintedScene(map.id)) return false;
    ctx.save();
    ctx.translate(x * T, y * T);
    const surface = ctx.createLinearGradient(0, 0, open ? T : 0, open ? 0 : T);
    if (open) {
      surface.addColorStop(0, '#362931');
      surface.addColorStop(0.5, '#a57e50');
      surface.addColorStop(1, '#342b36');
      ctx.fillStyle = surface;
      ctx.fillRect(0, 0, T, T);
      ctx.fillStyle = '#c99f60';
      ctx.fillRect(3, 0, 4, T);
      ctx.fillRect(41, 0, 4, T);
      for (let row = 0; row < T; row += 12) {
        ctx.fillStyle = '#564744';
        ctx.fillRect(8, row, 32, 12);
        stroke(ctx, [[9, row + 1], [39, row + 1]], '#efe0a7', 1.1);
        stroke(ctx, [[15, row + 5], [20, row + 5], [24, row + 8], [28, row + 5], [33, row + 5]], '#dab678a1', 0.95);
      }
    } else {
      surface.addColorStop(0, '#131321');
      surface.addColorStop(0.5, '#090e18');
      surface.addColorStop(1, '#14182c');
      ctx.fillStyle = surface;
      ctx.fillRect(0, 0, T, T);
      ctx.fillStyle = '#8d725a';
      ctx.fillRect(0, 0, T, 5);
      ctx.fillRect(0, T - 5, T, 5);
      glow(ctx, 28, 24, 17, '#5986a746');
      ctx.fillStyle = '#a7cee89c';
      for (let i = 0; i < 14; i++) ctx.fillRect((7 + i * 13) % T, 7 + (i * 19) % 34, 1, 1);
    }
    ctx.restore();
    return true;
  }

  function drawChasm(ctx, map, x, y) {
    if (!ready(map.id) || map.index < 3) return false;
    // The altar's star-filled chasms are already part of the restored painting.
    if (map.id === 'map5' && hasPaintedScene(map.id)) return true;
    const ice = map.index === 4;
    const rim = ice ? '#9bd4ecb8' : map.index === 5 ? '#ae87a78c' : '#8d949c91';
    const left = map.grid[y]?.[x - 1] === 'X' ? 0 : 4;
    const right = map.grid[y]?.[x + 1] === 'X' ? T : T - 4;
    const top = map.grid[y - 1]?.[x] === 'X' ? 0 : 3;
    const bottom = map.grid[y + 1]?.[x] === 'X' ? T : T - 3;
    const bend = Math.sin(x * 19 + y * 13) * 3;
    const a = [left, top], b = [right, top], c = [right, bottom], d = [left, bottom];
    ctx.save();
    ctx.translate(x * T, y * T);
    const localDepth = ctx.createLinearGradient(0, 0, T, 0);
    localDepth.addColorStop(0, ice ? '#285879' : '#272234');
    localDepth.addColorStop(0.45, '#080914');
    localDepth.addColorStop(1, ice ? '#315d7c' : '#332437');
    fillShape(ctx, [a, [20, top ? top + 4 : 0], b, [right - bend, 23], c, [24, bottom], d, [left + bend, 28]], localDepth);
    if (left) stroke(ctx, [a, [left + bend, 28], d], rim, 1.25);
    if (right !== T) stroke(ctx, [b, [right - bend, 23], c], rim, 1.25);
    if (top) stroke(ctx, [a, [20, top + 4], b], rim, 1.1);
    if (bottom !== T) stroke(ctx, [d, c], rim, 1.1);
    if (ice) {
      stroke(ctx, [[left + bend, 28], [1, 30], [0, 35]], '#d1ecf695', 1);
      stroke(ctx, [[right - bend, 23], [45, 18], [48, 20]], '#d1ecf695', 1);
    }
    ctx.restore();
    return true;
  }

  function drawIceBridge(ctx, map, x, y, frozen) {
    if (map.index !== 4 || !ready(map.id)) return false;
    ctx.save();
    ctx.translate(x * T, y * T);
    const gulf = ctx.createLinearGradient(0, 0, T, 0);
    gulf.addColorStop(0, '#253654');
    gulf.addColorStop(0.5, '#0b1021');
    gulf.addColorStop(1, '#263753');
    ctx.fillStyle = gulf;
    ctx.fillRect(0, 0, T, T);
    const after = map.grid[y + 1]?.[x] === 'b';
    const before = map.grid[y - 1]?.[x] === 'b';
    const texture = atlases.get(map.id).textures?.[3];
    const bank = texture ? ctx.createPattern(texture, 'repeat') : ctx.createLinearGradient(0, 0, T, 0);
    if (!texture) {
      bank.addColorStop(0, '#5e98b8');
      bank.addColorStop(0.48, '#a0d0e4');
      bank.addColorStop(1, '#4f83a7');
    }
    if (frozen) {
      const outline = [[6, 0], [40, 0], [44, 17], [40, 30], [42, T], [7, T], [4, 31], [7, 15]];
      fillShape(ctx, outline, bank);
      stroke(ctx, [[6, 0], [7, 15], [4, 31], [7, T]], '#b4d8e9d0', 1.6);
      stroke(ctx, [[40, 0], [44, 17], [40, 30], [42, T]], '#a7dbf5c6', 1.6);
      stroke(ctx, [[7, 15], [25, 9], [28, 26], [40, 30]], '#d0f2fa92', 1);
      stroke(ctx, [[4, 31], [28, 26], [32, T]], '#ade4f392', 1);
    } else {
      if (!before) {
        fillShape(ctx, [[2, 0], [46, 0], [38, 11], [29, 8], [23, 16], [15, 10], [10, 13]], bank);
        stroke(ctx, [[2, 1], [10, 13], [15, 10], [23, 16], [29, 8], [38, 11], [46, 1]], '#a5d5edb7', 1);
      }
      if (!after) {
        fillShape(ctx, [[4, T], [11, 35], [17, 40], [27, 32], [34, 40], [40, 38], [46, T]], bank);
        stroke(ctx, [[4, T], [11, 35], [17, 40], [27, 32], [34, 40], [40, 38], [46, T]], '#a5d5edb7', 1);
      }
    }
    ctx.restore();
    return true;
  }

  SD.mapScenery = {
    ready, paint, hasPaintedScene, drawSceneLights, forestLogReady, drawForestLog, drawAltarGate, drawChasm, drawIceBridge,
  };
  window.addEventListener('load', () => {
    for (const id of Object.keys(themes)) ready(id);
  }, { once: true });
})(window.SD);
