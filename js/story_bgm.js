/* 《寂静之所》 — 剧情与主页实录音轨配置（Kevin MacLeod，CC BY 4.0）
 * 音频文件位于 assets/bgm/，均经节选、4 秒等功率无缝循环交叉淡化与 -15.5 LUFS 响度母带处理。
 * 完整署名与剪辑说明见 assets/bgm/CREDITS.md。
 * cues 按「第几镜（0 起）开始出现哪首配乐」排列，随情绪转折切曲并交叉淡化。
 */
(function (SD) {
  'use strict';
  const tracks = {
  "menu": {
    "file": "assets/bgm/menu-grand.mp3",
    "title": "Long Road Ahead",
    "mood": "凯旋高潮合唱与铜管：古圣所誓言与黎明",
    "credit": "\"Long Road Ahead\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100588",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100588",
    "fallback": null
  },
  "map1": {
    "file": "assets/bgm/map1-explore.mp3",
    "title": "Wholesome",
    "mood": "温暖田园木吉他：第 1 层探索配乐",
    "credit": "\"Wholesome\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1900022",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1900022",
    "fallback": null
  },
  "map2": {
    "file": "assets/bgm/map2-explore.mp3",
    "title": "Myst on the Moor",
    "mood": "雾林迷雾弦乐：第 2 层探索配乐",
    "credit": "\"Myst on the Moor\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600007",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1600007",
    "fallback": null
  },
  "map3": {
    "file": "assets/bgm/map3-explore.mp3",
    "title": "Oppressive Gloom",
    "mood": "地窟幽暗回响：第 3 层探索配乐",
    "credit": "\"Oppressive Gloom\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100885",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100885",
    "fallback": null
  },
  "map4": {
    "file": "assets/bgm/map4-explore.mp3",
    "title": "Frozen Star",
    "mood": "冰窖冷晶氛围：第 4 层探索配乐",
    "credit": "\"Frozen Star\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100356",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100356",
    "fallback": null
  },
  "map5": {
    "file": "assets/bgm/map5-explore.mp3",
    "title": "Gregorian Chant",
    "mood": "圣咏庄严人声：第 5 层探索配乐",
    "credit": "\"Gregorian Chant\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600052",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1600052",
    "fallback": null
  },
  "ancient-echoes": {
    "file": "assets/bgm/ancient-echoes.mp3",
    "title": "Shores of Avalon",
    "mood": "古圣所回响：空灵女声与凯尔特弦乐",
    "credit": "\"Shores of Avalon\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100633",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100633",
    "fallback": "menu"
  },
  "medieval-sanctum": {
    "file": "assets/bgm/medieval-sanctum.mp3",
    "title": "Angevin",
    "mood": "古老修会与誓约：中世纪笛与鲁特琴",
    "credit": "\"Angevin\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1200110",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1200110",
    "fallback": "menu"
  },
  "silent-tide": {
    "file": "assets/bgm/silent-tide.mp3",
    "title": "Dreamlike",
    "mood": "沉默异变：阴郁钢琴与低频铺底",
    "credit": "\"Dreamlike\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100410",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100410",
    "fallback": "menu"
  },
  "grief-piano": {
    "file": "assets/bgm/grief-piano.mp3",
    "title": "Heartbreaking",
    "mood": "母爱失声与离别刺痛：独奏钢琴",
    "credit": "\"Heartbreaking\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100208",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100208",
    "fallback": "menu"
  },
  "mist-forest": {
    "file": "assets/bgm/mist-forest.mp3",
    "title": "Immersed",
    "mood": "雾语林地迷雾：环境弦乐与氛围长音",
    "credit": "\"Immersed\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600010",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1600010",
    "fallback": "menu"
  },
  "crypt-dread": {
    "file": "assets/bgm/crypt-dread.mp3",
    "title": "Spider Eyes",
    "mood": "地窟诡谲：暗弦、变音钟与不协和钢琴",
    "credit": "\"Spider Eyes\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100526",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100526",
    "fallback": "menu"
  },
  "frost-fear": {
    "file": "assets/bgm/frost-fear.mp3",
    "title": "Disquiet",
    "mood": "冰面恐惧与不安：独白式钢琴",
    "credit": "\"Disquiet\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1500036",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1500036",
    "fallback": "menu"
  },
  "frost-crystal": {
    "file": "assets/bgm/frost-crystal.mp3",
    "title": "Frost Waltz",
    "mood": "霜语晶光：钢片琴、钟琴与弦乐圆舞曲",
    "credit": "\"Frost Waltz\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100516",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100516",
    "fallback": "menu"
  },
  "altar-spirit": {
    "file": "assets/bgm/altar-spirit.mp3",
    "title": "At Rest",
    "mood": "祭坛聆听与安魂：钢琴、人声、弦乐与合唱",
    "credit": "\"At Rest\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100748",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100748",
    "fallback": "menu"
  },
  "release-airy": {
    "file": "assets/bgm/release-airy.mp3",
    "title": "Peaceful Desolation",
    "mood": "开阔释然：弦乐铺底与舒展旋律",
    "credit": "\"Peaceful Desolation\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1200017",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1200017",
    "fallback": "menu"
  },
  "warm-memory": {
    "file": "assets/bgm/warm-memory.mp3",
    "title": "Touching Moments Four - Melody",
    "mood": "约定与炉边温情：叙事钢琴旋律",
    "credit": "\"Touching Moments Four - Melody\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100040",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100040",
    "fallback": "menu"
  },
  "reunion-hope": {
    "file": "assets/bgm/reunion-hope.mp3",
    "title": "Eternal Hope",
    "mood": "潮退与重逢：渐强钢琴、圆号、弦乐与合唱",
    "credit": "\"Eternal Hope\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100238",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100238",
    "fallback": "menu"
  },
  "fallen-dirge": {
    "file": "assets/bgm/fallen-dirge.mp3",
    "title": "Lamentation",
    "mood": "沉默结局挽歌：独奏竖琴",
    "credit": "\"Lamentation\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100607",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100607",
    "fallback": "menu"
  },
  "sanctum-choir": {
    "file": "assets/bgm/sanctum-choir.mp3",
    "title": "Tempting Secrets",
    "mood": "圣咏启示：弦乐、长笛与进场合唱",
    "credit": "\"Tempting Secrets\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300038",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1300038",
    "fallback": "menu"
  },
  "story-beginning": {
    "file": "assets/bgm/story-beginning.mp3",
    "title": "Our Story Begins",
    "mood": "使命与启程：木管、弦乐、铜管与合唱渐强",
    "credit": "\"Our Story Begins\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100856",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100856",
    "fallback": "menu"
  },
  "at-launch": {
    "file": "assets/bgm/at-launch.mp3",
    "title": "At Launch",
    "mood": "史诗铜管与弦乐：远征与出发的厚重行进",
    "credit": "\"At Launch\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100539",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100539",
    "fallback": "menu"
  },
  "dark-descent": {
    "file": "assets/bgm/dark-descent.mp3",
    "title": "The Descent",
    "mood": "深渊与贪婪压迫：圆号长号与沉重打击乐",
    "credit": "\"The Descent\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1200094",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1200094",
    "fallback": "menu"
  },
  "prelude-action": {
    "file": "assets/bgm/prelude-action.mp3",
    "title": "Prelude and Action",
    "mood": "危机与冲突：弦乐急促节奏推向鼓点行动",
    "credit": "\"Prelude and Action\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100887",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100887",
    "fallback": "menu"
  },
  "brass-faceoff": {
    "file": "assets/bgm/brass-faceoff.mp3",
    "title": "Faceoff",
    "mood": "终局对峙：弦乐合唱推向辉煌铜管高潮",
    "credit": "\"Faceoff\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100403",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100403",
    "fallback": "menu"
  },
  "brass-triumph": {
    "file": "assets/bgm/brass-triumph.mp3",
    "title": "Five Armies",
    "mood": "圣所解放与阳光凯旋：嘹亮铜管与弦乐华彩",
    "credit": "\"Five Armies\" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/",
    "url": "https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100875",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "isrc": "USUAN1100875",
    "fallback": "menu"
  }
};
  const cues = {
  "intro": [
    [
      0,
      "ancient-echoes"
    ],
    [
      2,
      "silent-tide"
    ],
    [
      3,
      "grief-piano"
    ],
    [
      4,
      "story-beginning"
    ]
  ],
  "gate": [
    [
      0,
      "medieval-sanctum"
    ],
    [
      3,
      "silent-tide"
    ],
    [
      5,
      "ancient-echoes"
    ]
  ],
  "forest": [
    [
      0,
      "silent-tide"
    ],
    [
      2,
      "mist-forest"
    ],
    [
      5,
      "warm-memory"
    ]
  ],
  "crypt": [
    [
      0,
      "sanctum-choir"
    ],
    [
      3,
      "dark-descent"
    ],
    [
      5,
      "crypt-dread"
    ]
  ],
  "ice": [
    [
      0,
      "prelude-action"
    ],
    [
      1,
      "silent-tide"
    ],
    [
      3,
      "frost-crystal"
    ],
    [
      4,
      "frost-fear"
    ]
  ],
  "altar": [
    [
      0,
      "frost-fear"
    ],
    [
      2,
      "altar-spirit"
    ],
    [
      5,
      "sanctum-choir"
    ]
  ],
  "homecoming": [
    [
      0,
      "altar-spirit"
    ],
    [
      2,
      "reunion-hope"
    ]
  ],
  "silence": [
    [
      0,
      "dark-descent"
    ],
    [
      2,
      "fallen-dirge"
    ],
    [
      4,
      "grief-piano"
    ]
  ],
  "lastpage": [
    [
      0,
      "warm-memory"
    ],
    [
      4,
      "brass-triumph"
    ]
  ],
  "release": [
    [
      0,
      "altar-spirit"
    ],
    [
      1,
      "sanctum-choir"
    ],
    [
      3,
      "release-airy"
    ]
  ],
  "accord": [
    [
      0,
      "altar-spirit"
    ],
    [
      2,
      "warm-memory"
    ]
  ]
};
  function cueTrack(filmId, shotIndex) {
    const list = cues[filmId];
    if (!list || !list.length) return null;
    let chosen = list[0][1];
    for (const [from, key] of list) if (shotIndex >= from) chosen = key;
    return tracks[chosen] ? chosen : null;
  }
  SD.STORY_BGM = { tracks, cues, cueTrack };
  if (SD.audio && typeof SD.audio.registerTracks === 'function') SD.audio.registerTracks(tracks);
})(window.SD);
