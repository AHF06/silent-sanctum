/* Painted sprites for the board. Position, hitboxes and NPC state belong to World. */
(function (SD) {
  'use strict';
  const T = 48;
  const sheets = new Map();
  const mapSheets = ['gate', 'forest', 'crypt', 'ice', 'altar'];
  // Ordered by row in each atlas. Width is a ceiling, not a stretch target.
  const points = [
    [
      ['m1_clerk', 46, 47], ['m1_warden', 57], ['m1_traveler', 47], ['m1_groom', 54],
      ['m1_merchant', 54], ['m1_register', 37, 43], ['m1_stones', 35], ['m1_echo', 30],
    ],
    [
      ['m2_lampkeeper', 55], ['m2_elder', 48], ['m2_kid', 44], ['m2_deer', 44],
      ['m2_spirit', 37], ['m2_stone', 39], ['m2_signpost', 47], ['m2_stream', 19, 40],
      ['m2_echo', 18, 40],
    ],
    [
      ['m3_skeleton', 51], ['m3_scribe', 50, 45], ['m3_prisoner', 53], ['m3_guard', 57],
      ['m3_wraith', 53], ['m3_cache', 26, 41], ['m3_ambig', 41], ['m3_tablet', 47],
      ['m3_insc', 49], ['m3_well', 34, 44],
    ],
    [
      ['m4_gatekeeper', 59], ['m4_iceranger', 53], ['m4_pilgrim', 46], ['m4_crystals', 36],
      ['m4_insc', 42], ['m4_reflection', 43], ['m4_mech', 36, 43], ['m4_vane', 43],
      ['m4_pillar_echo', 48],
    ],
    [
      ['m5_scribe', 51], ['m5_west', 58], ['m5_east', 50], ['m5_armored', 57],
      ['m5_oldwoman', 52], ['m5_phantom', 61], ['m5_keeper', 58], ['m5_core', 35, 48],
      ['m5_whisper', 46], ['m5_stele', 35],
    ],
  ];
  const byId = new Map();
  for (const [map, entries] of points.entries()) {
    entries.forEach(([id, height, width = 44], index) => {
      byId.set(id, { sheet: mapSheets[map], index, width, height });
    });
  }

  const itemSprites = {
    jailer_key: ['items', 0], forest_key: ['items', 0], elder_letter: ['items', 1], elder_letter2: ['items', 1],
    unsent_letter: ['items', 1], order_roster: ['items', 2], broken_arrow: ['items', 3],
    wood_log: ['items', 4], dry_wood: ['items', 4], oil_lamp: ['items', 5], lantern: ['items', 5],
    knife: ['items', 6], wood_knife: ['items', 6], wedding_ring: ['items', 7], ancient_slab: ['items', 8],
    ice_shard: ['items', 9], order_badge: ['items', 10], sanctuary_seal: ['items', 11],
    thimble: ['detail', 0], candle_half: ['detail', 1], torch: ['detail', 2], comb: ['detail', 3],
    nameplate: ['detail', 4], pilgrim_button: ['detail', 5], frozen_prayer: ['detail', 6],
  };

  // Source rectangles [x, y, width, height] measured from the transparent atlases.
  // Static bounds let file:// and HTTP draw the same sprites without reading canvas pixels.
  const atlasRects = {
    gate: [
      [74, 18, 224, 337], [443, 9, 180, 344], [771, 22, 247, 326], [1199, 9, 145, 344],
      [60, 375, 207, 337], [442, 374, 206, 329], [793, 379, 216, 319], [1192, 375, 146, 324],
      [123, 750, 120, 321], [487, 735, 119, 335], [793, 739, 220, 328], [1145, 731, 237, 340],
    ],
    forest: [
      [43, 21, 263, 334], [385, 14, 316, 333], [787, 31, 208, 315], [1143, 19, 244, 331],
      [67, 387, 216, 321], [443, 373, 193, 334], [804, 378, 208, 334], [1107, 456, 318, 185],
      [60, 827, 238, 163], [389, 755, 300, 291], [749, 745, 303, 317], [1128, 809, 277, 197],
    ],
    crypt: [
      [85, 24, 226, 319], [430, 28, 237, 313], [833, 21, 139, 330], [1187, 1, 171, 351],
      [72, 377, 216, 336], [433, 432, 226, 224], [747, 392, 315, 295], [1170, 374, 201, 334],
      [82, 737, 194, 337], [413, 779, 260, 269], [789, 765, 228, 286], [1138, 744, 258, 323],
    ],
    ice: [
      [95, 6, 181, 353], [438, 19, 214, 340], [784, 80, 248, 257], [1193, 10, 165, 348],
      [63, 384, 225, 323], [452, 375, 177, 329], [780, 399, 252, 305], [1143, 375, 259, 338],
      [60, 730, 218, 347], [389, 762, 296, 292], [747, 808, 313, 192], [1131, 730, 280, 346],
    ],
    altar: [
      [36, 88, 291, 247], [445, 9, 189, 337], [813, 11, 184, 342], [1160, 16, 238, 334],
      [75, 408, 211, 292], [445, 370, 175, 345], [787, 369, 225, 343], [1154, 455, 233, 195],
      [105, 731, 149, 342], [421, 753, 239, 306], [816, 733, 171, 341], [1178, 733, 171, 341],
    ],
    items: [
      [58, 70, 268, 268], [389, 84, 312, 231], [756, 40, 304, 318], [1115, 57, 308, 283],
      [30, 415, 306, 276], [462, 384, 164, 317], [755, 439, 301, 239], [1165, 471, 203, 156],
      [35, 791, 288, 237], [471, 760, 143, 277], [768, 755, 272, 290], [1124, 753, 286, 292],
    ],
    hero: [
      [154, 7, 134, 427], [549, 22, 235, 400], [986, 22, 242, 398], [1422, 23, 248, 396],
      [95, 467, 247, 398], [525, 468, 263, 396], [973, 468, 257, 397], [1404, 510, 249, 346],
    ],
    detail: [
      [109, 122, 226, 242], [538, 117, 236, 262], [928, 58, 372, 375], [1357, 111, 397, 271],
      [29, 557, 393, 230], [531, 546, 254, 239], [907, 508, 402, 332], [1368, 487, 380, 375],
    ],
    'codex-gear': [
      [90, 26, 241, 320], [455, 40, 203, 301], [779, 30, 271, 305], [1145, 37, 266, 303],
      [40, 380, 305, 321], [392, 381, 307, 321], [746, 381, 318, 321], [1100, 381, 312, 326],
      [34, 737, 318, 331], [406, 765, 294, 271], [859, 731, 88, 330], [1133, 745, 241, 306],
    ],
    inventory: [
      [52, 99, 561, 431], [711, 141, 461, 374],
      [76, 723, 480, 438], [660, 752, 544, 356],
    ],
    woodland: [
      [98, 48, 342, 399], [542, 102, 451, 336], [1095, 66, 342, 375],
      [77, 618, 359, 287], [577, 501, 351, 480], [1155, 498, 249, 496],
    ],
    hat_wreath: [
      [203, 17, 112, 55],
    ],
    hat_iron: [
      [207, 27, 104, 51],
    ],
    hat_crystal: [
      [209, 8, 100, 70],
    ],
    hat_rune: [
      [207, 28, 104, 51],
    ],
  };

  const hatKeys = { hat_wreath: 'wreath', hat_iron: 'iron', hat_crystal: 'crystal', hat_rune: 'rune' };
  function ready(name) {
    if (!name) return false;
    if (!sheets.has(name)) {
      const image = new Image();
      image.decoding = 'async';
      sheets.set(name, image);
      const backHat = name.endsWith('-up');
      const hat = hatKeys[backHat ? name.slice(0, -3) : name];
      const ext = name.startsWith('walk-') ? '.webp' : '.png';
      image.src = hat ? 'assets/hero-portrait/hats/' + hat + (backHat ? '-up.webp' : '-down.webp')
        : 'assets/map-cast/' + name + ext;
    }
    const image = sheets.get(name);
    return image.complete && image.naturalWidth > 0;
  }

  function sprite(name, index) {
    if (!ready(name)) return null;
    // The two hero sheets share the same pose bounds and foot anchors.
    const rect = atlasRects[name === 'hero-no-bag' ? 'hero' : name]?.[index];
    return rect ? { image: sheets.get(name), rect } : null;
  }

  function shape(ctx, art, cx, foot, width, height) {
    const scale = Math.min(width / art.rect[2], height / art.rect[3]);
    const w = art.rect[2] * scale, h = art.rect[3] * scale;
    ctx.drawImage(art.image, ...art.rect, cx - w / 2, foot - h, w, h);
    return { w, h };
  }

  function draw(ctx, sheet, index, cx, foot, width, height) {
    const art = sprite(sheet, index);
    if (!art) return false;
    shape(ctx, art, cx, foot, width, height);
    return true;
  }

  function point(ctx, pt, now, motion) {
    const entry = byId.get(pt.id);
    if (!entry) return false;
    // Only apparitions hover. Grounded figures stay anchored while the light moves.
    const spirit = ['m2_spirit', 'm3_wraith', 'm4_crystals', 'm5_west', 'm5_phantom', 'm5_keeper'].includes(pt.id);
    const hover = spirit && motion ? Math.sin(now / 660 + pt.x) * 1.45 - 1.5 : 0;
    return draw(ctx, entry.sheet, entry.index, pt.x * T + 24, pt.y * T + 43 + hover, entry.width, entry.height);
  }

  function headOffset(pt) {
    const entry = byId.get(pt.id);
    return entry && ready(entry.sheet) ? Math.min(-8, 42 - entry.height) : -8;
  }

  const portraitLight = {
    gate: ['#8f704e', '#29201a'], forest: ['#637675', '#1b2928'], crypt: ['#626e7c', '#222328'],
    ice: ['#6689a3', '#202b41'], altar: ['#786082', '#282035'],
  };
  const portraitFocus = {
    m1_traveler: 0.64, m1_merchant: 0.62, m2_lampkeeper: 0.47, m2_elder: 0.42,
    m2_kid: 0.65, m3_skeleton: 0.36, m3_scribe: 0.38, m3_prisoner: 0.56,
    m4_iceranger: 0.61, m4_pilgrim: 0.57, m5_scribe: 0.64, m5_oldwoman: 0.60,
  };
  const fullPortraits = new Set(['m2_deer', 'm2_spirit', 'm3_wraith', 'm4_crystals', 'm5_west', 'm5_phantom', 'm5_keeper']);

  function paintIcon(canvas, palette, silhouette, sheet, render) {
    const size = canvas.width;
    const height = canvas.height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    let background;
    if (palette && !silhouette) {
      const [light, dark] = portraitLight[palette];
      background = ctx.createRadialGradient(size * .45, height * .38, 0, size * .52, height * .51, Math.max(size, height) * .69);
      background.addColorStop(0, light);
      background.addColorStop(1, dark);
    }

    function paint() {
      if (!canvas.isConnected) return;
      if (background) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, size, height);
      } else {
        ctx.clearRect(0, 0, size, height);
      }
      if (sheet && !ready(sheet)) return;
      render(ctx, size);
      if (silhouette) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = '#6E675D';
        ctx.fillRect(0, 0, size, height);
        ctx.restore();
      }
    }
    if (sheet) ready(sheet);
    const image = sheets.get(sheet);
    if (image && !image.complete) image.addEventListener('load', paint, { once: true });
    paint();
  }

  function portrait(canvas, pointId, { silhouette = false } = {}) {
    const entry = byId.get(pointId);
    if (!entry) return;
    const { sheet, index } = entry;
    paintIcon(canvas, sheet, silhouette, sheet, (ctx, size) => {
      const art = sprite(sheet, index);
      if (!art) return;
      if (silhouette || SD.TEXTS[pointId]?.kind === 'device' || fullPortraits.has(pointId)) {
        shape(ctx, art, size / 2, size * .92, size * .84, size * .83);
        return;
      }
      // Use the actor's actual head and shoulders from the board sprite.
      const [x, y, w, h] = art.rect;
      const cropHeight = Math.round(h * .57);
      const cropWidth = Math.min(w, cropHeight);
      const focus = portraitFocus[pointId] ?? .5;
      const offset = Math.max(0, Math.min(w - cropWidth, Math.round(w * focus - cropWidth / 2)));
      const scale = (size - 7) / cropHeight;
      const width = cropWidth * scale;
      ctx.drawImage(art.image, x + offset, y, cropWidth, cropHeight, (size - width) / 2, 7, width, size - 7);
    });
  }

  function pointPreview(canvas, pointId) {
    const entry = byId.get(pointId);
    if (!entry) return;
    const { sheet, index } = entry;
    paintIcon(canvas, sheet, false, sheet, (ctx, width) => {
      const height = canvas.height;
      draw(ctx, sheet, index, width / 2, height * .93, width * .87, height * .87);
    });
  }

  // These records depict the same point sprites that appear when exploring the map.
  const codexObjectPoints = {
    'OBJ-01': 'm1_register', 'OBJ-04': 'm1_echo',
    'OBJ-05': 'm2_stone', 'OBJ-06': 'm2_signpost', 'OBJ-07': 'm2_stream', 'OBJ-08': 'm2_echo',
    'OBJ-09': 'm3_insc', 'OBJ-10': 'm3_tablet', 'OBJ-11': 'm3_ambig', 'OBJ-12': 'm3_well', 'OBJ-13': 'm3_cache',
    'OBJ-15': 'm4_vane', 'OBJ-16': 'm4_reflection', 'OBJ-17': 'm4_pillar_echo',
    'OBJ-20': 'm5_whisper', 'OBJ-21': 'm5_stele',
  };
  const codexGear = {
    visit_tag: 0, dungeon_rune: 1, codex_page: 2, jailer_key: 3,
    cloak_gray: 4, cloak_green: 5, cloak_purple: 6, cloak_ice: 7, cloak_gold: 8,
    acc_bag: 9, acc_icicle: 10, acc_rune: 11,
  };
  const inventorySprites = {
    register_book: ['inventory', 0], guide_stone: ['inventory', 1],
    ice_claw: ['inventory', 2], prayer_line: ['inventory', 3],
    old_letter: itemSprites.elder_letter, oiled_lamp: itemSprites.oil_lamp,
    spare_torch: itemSprites.torch, bag_item: ['codex-gear', codexGear.acc_bag],
  };

  function equipmentSource(id) {
    if (Object.hasOwn(codexGear, id)) return ['codex-gear', codexGear[id]];
    if (Object.hasOwn(hatKeys, id)) return [id, 0];
    return itemSprites[id] || inventorySprites[id];
  }

  function codexObject(canvas, id, palette, silhouette, flags) {
    const point = byId.get(codexObjectPoints[id]);
    if (point) {
      paintSpriteIcon(canvas, [point.sheet, point.index], palette, silhouette);
      return;
    }
    if (id === 'OBJ-03' || id === 'OBJ-19') {
      paintIcon(canvas, palette, silhouette, null, (ctx, size) => codexPlaques(ctx, size, id === 'OBJ-19', flags));
      return;
    }
    if (id === 'OBJ-02') {
      paintIcon(canvas, palette, silhouette, 'gate', (ctx, size) => {
        const onWest = flags.candle_w_lit || flags.candles_lit;
        const onEast = flags.candle_e_lit || flags.candles_lit;
        draw(ctx, 'gate', onWest ? 9 : 8, size * .34, size * .91, size * .3, size * .78);
        draw(ctx, 'gate', onEast ? 9 : 8, size * .67, size * .86, size * .28, size * .69);
      });
      return;
    }
    const source = {
      'OBJ-14': ['crypt', 10],
      'OBJ-18': ['ice', flags.shell_1_open && flags.shell_2_open && flags.shell_3_open ? 10 : 9],
      'OBJ-22': ['altar', flags.mirror_aligned?.length ? 11 : 10],
    }[id];
    if (source) paintSpriteIcon(canvas, source, palette, silhouette);
  }

  function codexPlaques(ctx, size, altar, flags) {
    const tiles = altar ? SD.MAPS[4].stairsTiles : [...SD.MAPS[0].stoneTiles].sort((a, b) => a.x - b.x);
    const sigils = { sun: '日', moon: '月', star: '星' };
    ctx.save();
    const scale = (size - 10) / (tiles.length * T);
    ctx.translate(5, (size - T * scale) / 2);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    for (const [i, tile] of tiles.entries()) {
      const active = altar ? flags.m5_stairs_done || flags.stairsProg?.includes(tile.sigil) : flags.stoneSeq?.includes(tile.year);
      plaque(ctx, i * T, 0, active, altar);
      ctx.fillStyle = '#f5dfab';
      ctx.font = SD.art.canvasFont(altar ? 19 : 12, 'bold');
      ctx.fillText(altar ? sigils[tile.sigil] : tile.year, i * T + T / 2, altar ? 31 : 22);
      if (!altar) {
        ctx.font = SD.art.canvasFont(10);
        ctx.fillText(tile.label.split('·')[1].trim(), i * T + T / 2, 36);
      }
    }
    ctx.restore();
  }

  function paintSpriteIcon(canvas, [sheet, index], palette, silhouette) {
    paintIcon(canvas, palette, silhouette, sheet, (ctx, size) => {
      const art = sprite(sheet, index);
      if (!art) return;
      // Center wide items such as crowns and keys rather than aligning them to a floor.
      const scale = Math.min(size * .83 / art.rect[2], size * .83 / art.rect[3]);
      const height = art.rect[3] * scale;
      shape(ctx, art, size / 2, (size + height) / 2, size * .83, size * .83);
    });
  }

  function equipmentIcon(canvas, id) {
    const source = equipmentSource(id);
    if (source) paintSpriteIcon(canvas, source);
  }

  function codexIcon(canvas, entry, silhouette, flags) {
    const map = SD.MAPS.find(level => level.name === entry.mapTag);
    const palette = mapSheets[(map?.index ?? 1) - 1];
    if (entry.cat === '器物录') {
      codexObject(canvas, entry.id, palette, silhouette, flags);
      return;
    }
    const source = equipmentSource(entry.itemId || entry.outfitId);
    if (source) paintSpriteIcon(canvas, source, palette, silhouette);
  }

  function scene(ctx, obj, flags, frame, motion) {
    const x = obj.x * T + 24, foot = obj.y * T + 45;
    if (obj.type === 'candle') {
      const lit = flags[obj.id + '_lit'] || flags.candles_lit;
      return draw(ctx, 'gate', lit ? 9 : 8, x, foot, 34, lit ? 45 : 38);
    }
    if (obj.type === 'campfire') {
      return draw(ctx, 'forest', 9, x, foot, 46, 35 + (motion && frame % 2 ? 1 : 0));
    }
    if (obj.type === 'bridge_fix') return draw(ctx, 'forest', 10, x, foot, 40, 35);
    if (obj.type === 'pillar_extra') return draw(ctx, 'crypt', 8, x, foot, 39, 48);
    if (obj.type === 'lever') {
      if (!(flags.boulderPauseUntil > Date.now())) return draw(ctx, 'crypt', 10, x, foot, 40, 36);
      ctx.save();
      ctx.translate(x * 2, 0);
      ctx.scale(-1, 1);
      const drawn = draw(ctx, 'crypt', 10, x, foot, 40, 36);
      ctx.restore();
      return drawn;
    }
    if (obj.type === 'ice_shell') {
      const broken = flags['shell_' + obj.index + '_open'];
      return draw(ctx, 'ice', broken ? 10 : 9, x, foot, 43, broken ? 17 : 38);
    }
    if (obj.type === 'pillar_mirror') {
      const aligned = flags.mirror_aligned?.includes(obj.index);
      return draw(ctx, 'altar', aligned ? 11 : 10, x, foot, 42, 51);
    }
    return false;
  }

  function pickup(ctx, obj, size) {
    const entry = equipmentSource(obj.itemId);
    return Boolean(entry && draw(ctx, ...entry, obj.x * T + 24, obj.y * T + 35, size, size * 0.81));
  }

  function boulder(ctx, x, foot) {
    return draw(ctx, 'items', 8, x, foot, 35, 27);
  }

  function doorSheet(map, open) {
    return open ? 'gate' : mapSheets[map.index - 1];
  }

  function doorReady(map, open) {
    return ready(doorSheet(map, open));
  }

  function door(ctx, map, ch, x, y, open) {
    const cx = x * T + 24, foot = y * T + T;
    const sheet = doorSheet(map, open);
    // An open doorway uses the recessed passage in the gate atlas.
    if (open) return draw(ctx, sheet, 11, cx, foot, 45, 49);
    if (sheet === 'gate') return draw(ctx, sheet, 10, cx, foot, 42, 51);
    if (sheet === 'crypt') return draw(ctx, sheet, ch === 'a' ? 6 : 11, cx, foot, 44, 51);
    if (sheet === 'ice') return draw(ctx, sheet, 11, cx, foot, 42, 53);
    return false;
  }

  function exit(ctx, map, x, y) {
    const height = map.index === 1 ? 41 : 48;
    ctx.save();
    if (map.index === 3 || map.index === 4) ctx.filter = 'saturate(.55) hue-rotate(170deg)';
    const painted = draw(ctx, 'gate', 11, x * T + 24, y * T + 43, 43, height);
    ctx.restore();
    return painted;
  }

  function forestClearing(ctx) {
    if (!ready('woodland')) return;
    const stones = [[1.42, 3.56, 20], [1.7, 3.6, 11], [6.63, 1.55, 20], [7.51, 5.77, 21], [7.77, 5.79, 10]];
    for (const [x, y, width] of stones) draw(ctx, 'woodland', 3, x * T, y * T, width, width * .68);
    draw(ctx, 'woodland', 2, 6.52 * T, 1.64 * T, 34, 13);
    draw(ctx, 'woodland', 4, 7.23 * T, 5.74 * T, 21, 21);
  }

  function forestWildlife(ctx, time, motion) {
    if (!ready('woodland')) return;
    const phase = motion ? time / 920 : 0;
    const twitch = motion ? Math.pow(Math.max(0, Math.sin(time / 650)), 20) : 0;
    draw(ctx, 'woodland', 0, 1.84 * T, 3.27 * T, 28, 27 + 1.3 * twitch);

    ctx.save();
    ctx.translate(7.2 * T + Math.sin(phase) * 15, 5.37 * T + Math.sin(phase * 2) * 4);
    ctx.rotate(Math.sin(phase) * .48);
    if (motion) ctx.scale(.72 + Math.abs(Math.cos(time / 43)) * .28, 1);
    draw(ctx, 'woodland', 1, 0, 6, 19, 14);
    ctx.restore();
  }

  function forestHedge(ctx, x, y, open) {
    const hedge = sprite('woodland', 5);
    if (!hedge) return false;
    ctx.save();
    ctx.translate(x * T, y * T);
    const inset = open ? 8 : 13;
    const width = open ? 16 : 26;
    ctx.drawImage(hedge.image, ...hedge.rect, inset - width / 2, 1, width, 46);
    ctx.translate(T, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(hedge.image, ...hedge.rect, inset - width / 2, 1, width, 46);
    ctx.restore();
    if (open) {
      ctx.beginPath();
      for (const offset of [11, 23, 35]) {
        ctx.moveTo(x * T + 21, y * T + offset + 3);
        ctx.lineTo(x * T + 24, y * T + offset);
        ctx.lineTo(x * T + 27, y * T + offset + 3);
      }
      ctx.save();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#e5ca80';
      ctx.stroke();
      ctx.restore();
    }
    return true;
  }

  function forestTile(ctx, kind, x, y, state) {
    if (kind === 'u') return forestHedge(ctx, x, y, state);
    if (!ready('forest')) return false;
    ctx.save();
    ctx.translate(x * T, y * T);
    if (kind === 'S') {
      if (!state) ctx.filter = 'saturate(.64) sepia(.25) brightness(1.15)';
      draw(ctx, 'forest', 11, 24, 40, 44, 29);
    } else if (kind === 'k') {
      const bed = ctx.createLinearGradient(0, 28, 0, 44);
      bed.addColorStop(0, '#8d8170');
      bed.addColorStop(0.48, '#3f352d');
      bed.addColorStop(1, '#251e18');
      ctx.fillStyle = bed;
      ctx.fillRect(4, 36, 40, 8);
      for (let i = 0; i < 4; i++) {
        const left = 5 + i * 10;
        const iron = ctx.createLinearGradient(left, 0, left + 8, 0);
        iron.addColorStop(0, '#574a41');
        iron.addColorStop(0.48, state ? '#777977' : '#dacdc0');
        iron.addColorStop(1, '#885b42');
        ctx.fillStyle = iron;
        ctx.beginPath();
        ctx.moveTo(left, 38);
        ctx.lineTo(left + 4, state ? 34 : 15 + i % 2 * 3);
        ctx.lineTo(left + 10, 39);
        ctx.fill();
      }
    } else if (state) {
      const timber = ctx.createLinearGradient(5, 0, 43, 0);
      timber.addColorStop(0, '#4d382d');
      timber.addColorStop(0.28, '#a98659');
      timber.addColorStop(0.69, '#7d5939');
      timber.addColorStop(1, '#513528');
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = timber;
        ctx.fillRect(7 + (i % 3), i * 9.6, 35 - (i % 3), 8.4);
        ctx.fillStyle = '#c09c676a';
        ctx.fillRect(11, i * 9.6 + 1.1, 26, 0.8);
        ctx.fillStyle = '#3a2e23';
        ctx.fillRect(12, i * 9.6 + 3, 1.3, 1.3);
        ctx.fillRect(36, i * 9.6 + 3, 1.3, 1.3);
      }
    } else {
      draw(ctx, 'forest', 10, 24, 34, 43, 25);
    }
    ctx.restore();
    return true;
  }

  function plaque(ctx, x, y, active, purple) {
    ctx.save();
    ctx.translate(x, y);
    const edge = ctx.createLinearGradient(5, 3, 32, 45);
    edge.addColorStop(0, active ? '#c7a261' : '#9e815c');
    edge.addColorStop(1, purple ? '#3a2f37' : '#493625');
    const face = ctx.createLinearGradient(0, 4, 34, 43);
    face.addColorStop(0, active ? '#856536' : purple ? '#574656' : '#674b33');
    face.addColorStop(1, active ? '#4a3827' : purple ? '#352c3d' : '#35271f');
    ctx.shadowColor = '#0f0b12aa';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 3;
    ctx.beginPath();
    ctx.moveTo(7, 4); ctx.lineTo(41, 4); ctx.lineTo(45, 8); ctx.lineTo(44, 41);
    ctx.lineTo(39, 44); ctx.lineTo(5, 43); ctx.lineTo(3, 9); ctx.closePath();
    ctx.fillStyle = face;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = active ? '#dfb8729b' : '#baa4817d';
    for (const [cx, cy] of [[9, 10], [39, 10], [9, 38], [39, 38]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 1.25, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.restore();
  }

  const heroSides = { cloak_gray: 1, cloak_green: 2, cloak_purple: 3, cloak_ice: 4, cloak_gold: 5 };
  const walkCycles = {
    down: { centers: [204, 581, 960, 1338], order: [0, 1, 2, 7, 4, 5, 6, 3], width: 340, height: 510, inset: 0,
      cloth: 'M222 541L302 504L470 601L590 325L625 300L541 504L587 598L704 499L799 554L706 284L570 227L527 322L470 249L447 392L489 425L446 515L397 492L389 406L409 385L402 242L315 272Z M267 1117L320 849L365 809L411 1026Z M625 839L682 845L737 1068L650 996Z' },
    up: { centers: [206, 590, 975, 1359], order: [0, 1, 2, 7, 4, 5, 6, 3], width: 340, height: 510, inset: 0,
      cloth: 'M245 505L298 451L534 611L385 306L462 234L549 231L612 343L656 455L715 436L779 518L555 624L437 344L557 667L375 819L301 1089L216 947L340 552Z M555 444L595 402L634 448L593 486Z' },
    side: { centers: [208, 590, 974, 1359], order: [0, 1, 2, 3, 4, 5, 6, 7], width: 324, height: 486, inset: 9,
      cloth: 'M230 578L338 522L532 611L580 392L543 300L484 394L411 252L299 273Z M358 563L415 556L349 731L385 808L90 1170L218 863Z' },
  };
  const cloakDyes = {
    cloak_green: ['#516e39', '#afc676', .32], cloak_purple: ['#755781', '#d590dc', .24],
    cloak_ice: ['#9dbbcc', '#c3edff', .78], cloak_gold: ['#b89055', '#fff2ad', .9],
  };
  function heroSideSheet(equipped) {
    return equipped.accessory === 'acc_bag' ? 'hero' : 'hero-no-bag';
  }

  function walkView(dir) {
    return dir === 'left' || dir === 'right' ? 'side' : dir;
  }

  function walkSheet(view, withBag) {
    return 'walk-' + view + (withBag ? '' : '-no-bag');
  }

  function walkHat(equipped, dir) {
    return hatKeys[equipped.hat] ? equipped.hat + (dir === 'up' ? '-up' : '') : null;
  }

  function walkPendant(equipped, dir) {
    const id = equipped.accessory;
    return dir !== 'up' && (id === 'acc_icicle' || id === 'acc_rune');
  }

  function heroVersion(equipped, dir, frame = 0) {
    const view = walkView(dir);
    const side = view === 'side';
    return [SD.art.heroPortraitReady(equipped, dir), side && ready(heroSideSheet(equipped)),
      (side || frame) && ready(walkHat(equipped, dir)),
      frame && ready(walkSheet(view, equipped.accessory === 'acc_bag')),
      frame && walkPendant(equipped, dir) && ready('codex-gear')].join(':');
  }

  function drawHeroShadow(ctx) {
    ctx.fillStyle = '#17151a56';
    ctx.beginPath();
    ctx.ellipse(64, 183, 37, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWalkingHero(ctx, equipped, dir, frame) {
    const view = walkView(dir);
    const sheet = walkSheet(view, equipped.accessory === 'acc_bag');
    if (!ready(sheet)) return false;
    const cycle = walkCycles[view];
    const cell = cycle.order[frame - 1];
    const x = cycle.centers[cell % 4] - cycle.width / 2;
    const y = Math.floor(cell / 4) * 512 + cycle.inset;
    const sample = [x, y, cycle.width, cycle.height];
    const image = sheets.get(sheet);
    ctx.save();
    if (dir === 'left') { ctx.translate(128, 0); ctx.scale(-1, 1); }
    ctx.save();
    ctx.scale(1 / 8, 1 / 8);
    ctx.drawImage(image, ...sample, 0, 0, 1024, 1536);
    const dye = cloakDyes[equipped.cloak];
    if (dye) {
      if (typeof cycle.cloth === 'string') cycle.cloth = new Path2D(cycle.cloth);
      ctx.save();
      ctx.clip(cycle.cloth, 'evenodd');
      ctx.globalCompositeOperation = 'color';
      ctx.globalAlpha = equipped.cloak === 'cloak_gold' ? .93 : .8;
      ctx.fillStyle = dye[0];
      ctx.fillRect(0, 0, 1024, 1536);
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = dye[2];
      ctx.fillStyle = dye[1];
      ctx.fillRect(0, 0, 1024, 1536);
      ctx.restore();
      // Keep transparent edges without reading image pixels at runtime.
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(image, ...sample, 0, 0, 1024, 1536);
    }
    ctx.restore();

    const hat = walkHat(equipped, dir);
    if (ready(hat)) {
      if (view === 'side') shape(ctx, sprite(hat, 0), 66, 19, 24, 16);
      else ctx.drawImage(sheets.get(hat), 0, 1, 128, 192);
    }
    if (walkPendant(equipped, dir)) {
      const pendant = sprite('codex-gear', codexGear[equipped.accessory]);
      if (pendant) shape(ctx, pendant, view === 'side' ? 77 : 64, 47, 8, 12);
    }
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    drawHeroShadow(ctx);
    ctx.restore();
    return true;
  }

  function hero(equipped, dir, frame) {
    const side = walkView(dir) === 'side';
    const index = equipped.cloak === 'cloak_gray' ? 0 : (heroSides[equipped.cloak] ?? 1);
    const art = side ? sprite(heroSideSheet(equipped), index) : null;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 192;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    if (frame && drawWalkingHero(ctx, equipped, dir, frame)) return c;
    if (!art && !SD.art.heroPortraitReady(equipped, dir)) return null;
    drawHeroShadow(ctx);
    ctx.translate(64, 188);
    if (dir === 'left') ctx.scale(-1, 1);
    if (art) {
      const { w, h } = shape(ctx, art, 0, 0, 121, 178);
      const hat = equipped.hat && hatKeys[equipped.hat] ? sprite(equipped.hat, 0) : null;
      if (hat) shape(ctx, hat, w * 0.1, -h * 0.85, h * 0.22, h * 0.17);
      if (equipped.accessory === 'acc_icicle' || equipped.accessory === 'acc_rune') {
        const trim = equipped.accessory === 'acc_icicle' ? '#a7d4de' : '#c69b5d';
        ctx.fillStyle = trim;
        ctx.fillRect(w * 0.16, -h * 0.67, 4, 7);
      }
    } else {
      const portrait = SD.art.drawHeroHD(equipped, dir === 'up' ? 'up' : 'down', 0, 4);
      ctx.drawImage(portrait, 8, 0, 112, 192, -64, -185, 128, 188);
    }
    return c;
  }

  SD.mapCast = { ready, point, headOffset, portrait, pointPreview, codexIcon, equipmentIcon, scene, pickup, boulder, door, doorReady, exit, forestClearing, forestWildlife, forestTile, plaque, hero, heroVersion };
  window.addEventListener('load', () => {
    for (const name of [...mapSheets, 'hero', 'hero-no-bag', 'items', 'detail', 'woodland']) ready(name);
    for (const view of Object.keys(walkCycles)) {
      ready(walkSheet(view, false));
      ready(walkSheet(view, true));
    }
  }, { once: true });
})(window.SD);
