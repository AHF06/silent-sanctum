# 《寂静之所》手绘分镜制作记录

## 当前版本

本版九张图集由内置图像生成工具 ImageGen 绘制。沿用原剧本及六格顺序。人物由原分镜发展，地图只用于取色、材料纹样、建筑与道具。每张 PNG 为 1374 × 1145 像素，按两列三行从左到右阅读。

游戏优先读取 `assets/comic/ink/`。每章保留原版图集作后备。新版序章的过桥镜头与整章共用图集。播放器在 `js/prologue_art.js` 中按 `inkEdges` 裁切，`inkShots` 中的局部动画坐标从各格的左上角起算，裁切前每边预留 4 像素。更新素材时需要复核光源、轨迹与分隔线。系统启用减少动态效果时，所有分镜照常显示静帧。

| 章节 | 游戏内文件 | 场景与叙事 |
| --- | --- | --- |
| 序章 · 当世界失去声音 | `assets/comic/ink/intro.png` | 在缝上补丁的斗篷、封着红蜡的信和木桥之间延续旅人的身世。 |
| 第一章 · 誓门前庭 | `assets/comic/ink/gate.png` | 木梁菱纹和红毯指向北门。书记员提笔前，烛光照出登记簿上留空的归期。 |
| 第二章 · 雾语林地 | `assets/comic/ink/forest.png` | 树影与回响交织，老人手里的钥匙连接下一章。溪中三块踏石、提灯和营火将视线引到对岸。 |
| 第三章 · 缄默地窟 | `assets/comic/ink/crypt.png` | 从树形钥匙切入咏者封存誓言的往事，再沿铁门、水滴和火把回到残缺的石刻。 |
| 第四章 · 霜语冰窖 | `assets/comic/ink/ice.png` | 撞击时的裂光沿晶石扩散，回响被山巅吸走。冰面照见母亲，彼端的水晶骑士等待回答。 |
| 第五章 · 寂声祭坛 | `assets/comic/ink/altar.png` | 冰桥的光逐级移向门口，紫石地面与黄铜日月星纹接住白衣幻影。 |
| 真结局 · 当潮水退去 | `assets/comic/ink/homecoming.png` | 声音沿山脊回到村庄。晨钟、苹果和母亲的呼唤分别呼应序章。 |
| 普通失败结局 · 未能传达的话语 | `assets/comic/ink/silence.png` | 晶石与门缝的暖光暗去，钟楼和木桥只剩风中的枯叶。 |
| 隐藏结局 · 最后一页手记 | `assets/comic/ink/lastpage.png` | 五束回响会聚在书封。重回前庭时，老兵放下长矛，让晨光越过红毯。 |

## 原画提示词

每次将以下通用段落与对应章节的段落用一个换行符连接。第一张参考图是 `assets/comic/` 下同名的原版六格图集，第二张为对应地图的游戏实景。誓门前庭先绘制，再作为其余章节的画风参考。真结局和普通失败结局另外用新版序章与祭坛统一人物和场地。

```text
Redraw this game's six-panel cinematic storyboard as a FINISHED production sprite atlas. Reference 1 is the original animation sheet to reinterpret; retain story beats, order, character identities, proportions, and EXACT grid geometry. The overhead game map reference is ONLY for architecture, palettes, props, dark warm ink edging and surface patterns, NEVER for anatomy, camera or UI. Make a dramatic change of artistic medium: sumptuous hand-inked storybook illustration, rich lightly weathered gouache on warm textured vellum, very deliberate dark umber contour lines and delicate directional pen hatching. Rich physical details like wood grain, wrought metal pins, moss, patinated gold glints and stitched wool, restrained earthy pigments and soft luminous chiaroscuro. Cinematic framing in a finely drafted European fantasy graphic novel, beautifully layered receding planes. Strong specific acting, tender and convincing, characters are MORE dimensional than reference 1 with beautifully sculpted adult features, individual strands, reflected light in eyes, nuanced complexions, subtle freckles and pores, serious, believable natural anatomy and correct hands. Not anime, no 3D CG, not toy-like, no flat sprites. Never use proportions of the map icons. Where present the original slim young adult woman (age 22) has brown eyes, chestnut hair in ONE long braid tied with a russet orange bow, cream blouse, slate-blue wool cloak with narrow ochre hand-stitch trim and tan square patch low on back, caramel leather satchel and boots.
CRITICAL deliver a single landscape 6:5 image, 2 columns by 3 rows, all SIX equally sized 16:9 film stills flush to edges, aligned strictly at x=50%, y=33.33% and 66.67%. ONE scene per rectangle. Exactly straight cuts with no gutters, no outside margins, no extra panels. Keep important faces and action clear of the bottom 20% subtitle zone in each frame. Full bleed scenery to bottom. No captions, typography, readable lettering, speech balloons, numbers, arrows, borders, emblems outside the scenes, interface or watermarks. Maximum available detail.
```

### 序章 · 当世界失去声音

地图参考为誓门前庭。第三张参考图为新版誓门前庭。

```text
Reference 3 is our just-approved new timber hall episode, match its hand-inked graphic novel style, character design, shading and proportions, though the colors and environment change with this story. The prologue, a rich and warm pastoral medieval village in Whisper Valley, olive green, blue mountain mist and amber ochre. Map reference 2 for honey oak and brass, diamond trim, color and styling of indoor rooms. 
1. Epic sweep of medieval mountain valley at sunrise, large bronze bell with ancient tree relief foreground left, enormous ancient tree foreground right, a winding river village, timber bridge, stone abbey on cliff. 2. Ancient founders in cream robes with small candles ascending to vast arched sanctuary oak double doors with gold tree emblem above; same monastic architecture as ref3. 3. Daylight bustling timber market, distraught elderly fruit seller in yellow kerchief studies a red apple with confusion, young boy touches throat in alarm, loss of speech. 4. Tender portrait of her middle aged mother with brown hair in a bun and silver streaks wearing ivory blouse brown vest, in an oak cottage by a lit oil lamp and bright window, stitching a square ochre patch by hand onto daughter's slate blue cloak, opens lips to speak but cannot. 5. Last venerable singer offers a letter with red wax seal to the adult woman, eye contact, a pivotal moment. 6. Cinematic back view of her striding across a rustic arched wooden bridge with the letter tucked into leather satchel, patch on her cloak, braid and ribbon in breeze, ancient sanctuary on distant mountain, ochre leaves in wind, wide vista.
```

### 第一章 · 誓门前庭

地图参考为誓门前庭。

```text
The Oath Gate. Reference 2 is the game lobby. Avoid the open blue-sky castle look. The chapter needs dark old timber, clove and honey tones, almost black umber outlines, aged warm brass, crimson and muted gold lozenges woven into a rust-red runner on wide wood floorboards, diamond carvings on heavy beams, amber light caught in deep brown shade. 
Six panels in reading order:
1. Medium-wide at dusk. Tired traveler finally climbing mossed steps to a formidable arched oak double door, tall stone ramparts and ivy, tree-shaped gold seal above the ring knockers. 
2. Low angle portrait of grizzled white-bearded sentry in navy mantle over burnished brown mail gripping a long brass-tipped spear beside that wooden door. His weary skeptical eyes are watching approaching petitioners.
3. Inside the dim oak hall. An anxious young wife supports an ailing man, a proud scheming nobleman behind them closing his fist round a pendant. All adults, distinct histories. A carved diamond frieze and wall sconces.
4. Elevated diagonal looking down the long red diamond-pattern carpet of the game lobby towards the carved north door. Fading shadows of absent pilgrims, an abandoned broken walking stick, empty boots and a candle foreground. Clear, human-scale timber interior. 
5. Insert closeup: elderly hands turn the foxed page of a thick leather register. Many short dark scribble marks in the first column but final column starkly blank. Red wax, keys, quill, lit candle and brass corners.
6. The clerk actively inviting the traveler to speak. Warm two-shot in the exact wood-paneled gate lobby, traveler in three-quarter profile at left with a sealed letter. At right behind a little two-drawer oak counter a balding elderly scribe with round spectacles, trimmed white beard and black robes lifts a long single white feather quill above the open ledger, questioning, catching her eye. Tall lit candle on desk, austere wooden door with brass ring beyond.
```

### 第二章 · 雾语林地

地图参考为雾语林地。第三张参考图为新版誓门前庭。

```text
Reference 3 is our just-approved new timber hall episode, match its hand-inked graphic novel style, character design, shading and proportions, though the colors and environment change with this story. The lost hunters' wood. Moss olive, lichen greens, round layered dark evergreen canopy with pale gold rims, cool teal creek, glowing lanterns, pockets of blue fog.
1. The braided woman pushes out of a warm oaken arch, into the cool dense forest with a split wooden signpost. 2. Closeup of her troubled face recalling the last unreturned hunter's name on a ledger (rows of illegible sepia marks, last column blank). 3. Flashback forest foragers collect herbs and mushrooms under vast ancient tree, a small rabbit. 4. Ghostly silhouettes of lost people whisper on the twisting paths luring the traveler deeper, pale echoes thread through low fog and antlers. 5. A suspicious weathered bearded elder in a russet hood clenches an old brass bow key shaped like a tree, other woodsfolk shelter behind. 6. Close by triangular campfire the lamplighter polishes a glowing brass lantern with cloth while the woman approaches. Behind them a dark teal stream with three stepping stones, moss on outer two and ochre center, the broken wooden bridge and ivy-choked arch in the distance.
```

### 第三章 · 缄默地窟

地图参考为缄默地窟。第三张参考图为新版誓门前庭。

```text
Reference 3 is our just-approved new timber hall episode, match its hand-inked graphic novel style, character design, shading and proportions, though the colors and environment change with this story. The prison of recorded oaths. A cold damp soot grey ashlar dungeon, iron and rust, thin shafts of light, moss, piles of aging chain and flickering amber torchlight. Let the warmth of the past show in frames 2-3.
1. Woman holds up brass key shaped like a tree by entrance to forest cave, echo of old tree with a face. 2. Flashback warmly lit elder singer records two lovers taking vows in golden tree stained glass light. 3. A large luminous pale blue faceted lozenge crystal heart in a brass tree ring in solemn basilica, receiving delicate gold voice threads from singers below lifting their hands. 4. Extreme closeup treacherous young man in plum hood, dark hair and amber eyes, gloved hand greedy to control the crystal reflected in his eye. 5. The bow key turns in rusty lock, gates open on an ancient skeleton in manacles and scattered bones, rain seeping, barred dungeon cells. 6. Braided woman holds up a torch close inspecting a huge carved split-fork symbol on a cracked pillar, rusted manacles and a fallen guard's skeleton nearby, water underfoot.
```

### 第四章 · 霜语冰窖

地图参考为霜语冰窖。第三张参考图为新版誓门前庭。

```text
Reference 3 is our just-approved new timber hall episode, match its hand-inked graphic novel style, character design, shading and proportions, though the colors and environment change with this story. Frozen hall of echoes. Icy pale dusty cyan and pewter blue, frozen masonry and ice underfoot with dark spider cracks. Shadows in ice. 
1. Flashback the usurper's men in black and purple hoods storm the basilica against unarmed singers in white before a pale blue faceted crystal within a golden tree ring. 2. Closeup of treacherous young man in dark plum hood with black hair and amber eyes: iron pick strikes pale blue crystal, sparks spray, cracks like lightning! 3. Twilight village river valley to mountain monastery panoramic view, pale ribbons of voices sucked up into the mountain, storm looming. 4. Portcullis rises. Braided woman steps through frosted stone arch, sees frozen pond in vaulted hall, long icicles, half-buried bronze gear, frost-covered inscribed stele, broken crossing and small arch far away. 5. Over daughter's shoulder, her fingers touch cracked mirror-ice reflecting her mother's distressed face (middle-aged brown hair in bun with silver streaks, ivory blouse and brown vest), the mother struggles to speak. 6. Huge imposing crystal guardian with glowing amber eyes in heavy engraved steel plate armor with translucent ice pauldrons and crested icy helm, gauntlets resting on planted greatsword, blocks the small braided woman on frozen lake with thin black cracks.
```

### 第五章 · 寂声祭坛

地图参考为寂声祭坛。第三张参考图为新版誓门前庭。

```text
Reference 3 is our just-approved new timber hall episode, match its hand-inked graphic novel style, character design, shading and proportions, though the colors and environment change with this story. Change the altar from the old blue daylight to the palette and materials of reference 2, an immense chiaroscuro sanctum of dark plum and aubergine masonry, violet stone floor with black fissures, brass inlaid concentric circles and three golden sun, moon, star plaques, twin engraved standing stones, monumental archways, deep darkness. In center a glowing pale ice-blue faceted lozenge crystal suspended within a giant delicate golden tree ring.
1. Woman at bottom left of a chasm as shattered ice bridge re-forms toward a distant warm door at top right, fractured cyan ice. 2. Tight on her face, cold breath, clenched wool, real fear and restrained tears as she recalls her mother's face in the ice (middle aged brown hair in bun with silver streaks and a brown vest). 3. Grand reveal of the vast PURPLE sanctum from behind the woman, brass celestial plaques and circles, two flanking inscribed pillars, monumental sparkling crystal heart, moonbeam. 4. Flashback petitioners of various walks of life reaching towards the viewer with desperate open hands. 5. The dark crystal receives countless demands, closeup of the traveler reflected in the pale blue facets inside antique filigree, violet shadows. 6. In the same purple altar room the young woman opens her hand calmly and a radiant glowing white apparition with flowing long robes and long white hair rises between twin stone obelisks, ring behind.
```

### 真结局 · 当潮水退去

地图参考为寂声祭坛。第三、四张参考图依次为新版序章和寂声祭坛。

```text
Reference 3 is our new prologue (match people, bell and scenery) and reference 4 is the matching new altar chapter (match sanctuary), match its hand-inked graphic novel style, character design, shading and proportions, though the colors and environment change with this story. The true ending. Colors from violet altar to amber and dawn with the exact characters from prologue. 
1. Intimate young braided woman hands at heart, eyes glistening, speaks with great feeling about her mother, facing the luminous white-robed apparition who listens to her in a vast purple sanctuary. 2. The faceted ice blue diamond within its golden tree ring gently lights up in the vast dark violet hall, thousands of golden flecks of voice stream upwards, arches in the light, intact. 3. The golden voices sweep from the mountain through a vast landscape of snow, forest and river toward the little village seen from high in the sky. 4. Elderly man finishes his prayer in tears, swallows rise beside the same huge bronze bell with tree design on the left from prologue, sunrise. 5. Elderly lady from the prologue in mustard kerchief proudly holding up the same red apple laughing, children singing in medieval market; natural smiles of relief and joy. 6. Familiar curved wooden bridge at cottage in warm sunlight. Over the shoulder of daughter with orange bow and blue patched cloak, a deeply moving reunion: middle aged mother with silver streaks in dark bun, ivory blouse and brown vest before cottage reaches out with a tender smile, tears of joy and parted lips calling her daughter's name.
```

### 普通失败结局 · 未能传达的话语

地图参考为寂声祭坛。第三、四张参考图依次为新版序章和寂声祭坛。

```text
Reference 3 is our new prologue (match people, bell and scenery) and reference 4 is the matching new altar chapter (match sanctuary), match its hand-inked graphic novel style, character design, shading and proportions, though the colors and environment change with this story. The sorrowful ending. Muted, overcast winter blue, dusty violet and iron, restrained emotion and gentle naturalism.
1. Desperate young woman's open hand towards the dimming pale blue faceted crystal in curling gold tree frame in a purple stone temple, it catches light on her strained face. 2. A flashback, three hundred years ago purple-hooded invaders with iron weapons striking the same crystal cage showered by red sparks, no blood. 3. The white person with flowing hair and robes fading into smoke by the darkened crystal of the same temple. 4. Young woman alone leaving down the stairs away from the great wooden sanctuary double doors closing with a thin gap of light; cold grey mountains, traces of snow on stone. 5. Under an overcast sky the same bronze bell from prologue hangs in silence over the abandoned misty market with apple stalls and brown falling leaves. 6. Mother from prologue, silver-streaked hair in bun, ivory blouse and brown vest stands at cottage by the same curved wooden bridge with a fragile sad smile waving, unable to speak; daughter's braid with russet bow and shoulder at left. Cold blue winter light.
```

### 隐藏结局 · 最后一页手记

地图参考为誓门前庭。第三张参考图为新版誓门前庭。

```text
Reference 3 is our just-approved new timber hall episode, match its hand-inked graphic novel style, character design, shading and proportions, though the colors and environment change with this story. The secret epilogue. From dusky violet stone to copper and dawn, detailed tapestries of light, end where the story began. Match the sentry and inner gatehouse design from reference 3 precisely.
1. Five tiny golden lights with luminous wispy trails converging on a closed antique leather journal bearing the tree emblem on a stone lectern in vaulted, dusky purple sanctuary. 2. View looking down on the last page of the same opened book on wood desk with a pale pressed ginkgo leaf and white feather quill, tiny rows of abstract ink scrawl only. 3. The white bearded venerable founding singer in ivory robes stops writing and looks up thoughtfully. A faceted pale blue lozenge crystal set within brass tree filigree behind. 4. Close mother with silver-streaked dark hair in bun, ivory shirt and brown vest comforting and listening to her distressed adult daughter with the braid by warm kitchen fire, clay bowl of red apples. 5. Relief on face of elderly thick-browed white-haired bearded gate sentry from reference 3, weathered chainmail and leather gambeson, laying his long spear down on an oaken bench, dawn spills through gatehouse window. 6. Seen from behind he opens the same huge oak doors wide to the golden dawn, view from within gatehouse with red and gold diamond rug and diamond frieze, bright wildflowers, distant villagers in conversation and river valley beyond.
```


---

## 原版备份说明与提示词


九张图集均使用内置图像生成工具（ImageGen）制作，每段使用同一张[木桥参考图](./departure.png)。该图也直接用于序章第六镜。图集内每行两镜，从左到右、从上到下排列。重新制作时，将通用提示词和对应章节的分镜描述依次拼接，核对分隔线、角色、光源后再更新固定裁切和局部动效。

## 通用提示词

```text
Create a production sprite atlas for the storybook game Silent Sanctum — ONE rectangular picture in landscape ratio 6:5, maximum resolution, ideally 2688×2240. Strict grid of SIX richly composed, finished cinematic widescreen illustrations. TWO columns and THREE rows. All SIX rectangles MUST have exactly equal dimensions, wide 16:9 each. Split exactly at 50% width, 33.33% and 66.67% height. Straight thin dividers, edge to edge with NO margins, no tilted frames, no overlapping, absolutely no lettering, labels, UI, titles, speech balloons, or captions. All important faces and hands safely inside central 78% of each cell, clear of bottom subtitle space. Vary camera angles, natural body language and expressions. Each picture should be individually gorgeous when seen at full screen.
The attached sunny bridge illustration is the EXACT chosen game art reference. Use its fine supple colored linework, natural full color, simple beautifully designed cel-shaded shapes, graceful edges, crisp highlights and luminous air. Softly stylized hand-drawn adventure animation with a hint of American graphic novel, same youthful but not childish art, detailed believable faces with expressive eyes. Clean broad masses with delicate warm reflected light. Layered blue distances, clear fresh color and airy luminous depth even in darker night scenes. NO thick black outlines, no textures, grain, hatching, grunge, grayscale or sepia cast, no sketchiness, no photorealism or 3D. Exact character continuity wherever present: the heroine traveler is the original reference's slim young adult woman, chestnut brown hair in one long loose braid tied with burnt-orange ribbon, slate blue hooded cape with gold running stitch and square tan fabric patch, cream rolled sleeves, caramel leather satchel. Her mother, when present, is a middle-aged seamstress with dark hair streaked silver in a bun, warm brown eyes, chocolate vest over cream blouse. Sanctuary is pale stone with round gold tree insignia. No extra characters from reference unless requested.
```

## 序章 · 当世界失去声音

[intro.png](./intro.png)

```text
From warm golden sunshine to a quiet hush, and then hope. Six frames, row by row:
1. Spectacular sunrise establishing shot in the valley seen from the belfry. A great bronze hanging bell and its clapper at left, a big ancient oak framing the small stone village by a winding turquoise river below. Copper-red roofs, morning sun on right, a few flying birds.
2. Several ivory-robed singers carry candles in procession up steps to the monumental pale stone sanctuary on a mountain cliff, archway and circular golden tree emblem as in the reference, snow capped mountains. A memory centuries ago, late afternoon.
3. Market stall, close portrait of a gray-haired female apple seller wearing a mustard yellow headscarf staring at the red apple in her hand in disbelief, a boy beside her holding his throat, suddenly unable to sing, village rooftops beyond. Speechlessness, no symbols or text.
4. Close shot in a cozy cottage: the traveler's mother (silver-streaked dark hair in bun, brown vest, cream linen shirt) has stopped sewing the blue-gray cape with golden stitch and tan patch in her lap. She looks up anxiously, lips slightly parted as a single wisp escapes but no sound. Honey oil lamp on LEFT, blue window on right.
5. Intimate profile view. The final elderly village singer, white beard and eyebrows, dark blue robe with golden tree crest on the LEFT solemnly offering a small cream envelope sealed with red wax to the young woman traveler in profile on RIGHT in her newly repaired blue cloak.
6. Exactly the supplied bright image: the braided traveler in her blue cloak and orange ribbon crossing the bright wooden bridge on her way to the sanctuary.
```

## 第一章 · 誓门前庭

[gate.png](./gate.png)

```text
Honey candlelight and blue-gray mountain air. Set of six in strict reading order.
1. A low angle wide shot from behind the small traveler as she arrives after a long climb below great weathered double timber gates with round bronze crest, moss-covered stone flying buttresses, high mountains.
2. Medium portrait of a weathered, broad, white-bearded elderly sentry in worn mail and gambeson with a spear by the heavy wooden gate, watching, one side of his face catching the orange light.
3. A historical memory: close poignant group of middle-aged pilgrims at the gate, a poor woman tenderly supporting her ailing adult husband, a young fortune seeker in a fine cloak watches behind them, eyes calculating.
4. Dark stone vaulted hallway. We see long shadows of departing figures fading into deep darkness down a staircase. A single candle at front left, broken pilgrim staff abandoned on stairs.
5. Candlelit wooden registry room. Balding old male clerk, age 70, short gray beard, round spectacles, in a dark robe, sitting behind desk opening a massive aged ledger. Young traveler seen from behind, facing him.
6. Extreme closeup focused on the clerk's elderly hand lifting a long ivory feather quill at an angle to an immense open yellowed ledger marked with columns, tiny abstract ink scribbles on left, blank return column on right; black ink well, wavering candle flame. No readable words.
```

## 第二章 · 雾语林地

[forest.png](./forest.png)

```text
Palette shifts amber to sage green mist. Six separate full illustrations in reading order.
1. Looking out from the dark threshold through an open pair of great timber doors. The young cloaked traveler with satchel seen from behind, warm candle at left, facing a vast ancient forest in emerald mist.
2. Extreme closeup, the young woman's pensive eyes, remembered image of an aged ledger reflected in a translucent warm wash by her cheek. Cropped page with ink scrawl and blank column occupies the left half of shot, her eyes on right, no legible words.
3. Wide panoramic forest of towering twisted trees, lush moss-covered roots. A memory of two hooded herbalists picking herbs beside a hollow old oak with a few pale luminous whorls in the bark.
4. Darker dramatic shot. A lost adult pilgrim is following the vague faces of vaporous human echoes between old trees deeper into swirling pale forest fog. Expressive silver outlines, eerie, subtle.
5. Close portrait of a wary elderly male forest inhabitant in a worn russet hood, closing a rough hand over an iron key on a cord at his chest. Wary eyes, deep wrinkles, forest in soft focus.
6. A gray-haired older man in a brown wool coat on right wiping the glass of a brass lantern shining gold, crouching near a gently flowing woodland stream with stepping stones. In the distance on the left bank a tiny orange campfire sends up a slender plume of smoke into the dawn, a winding path disappears behind it.
```

## 第三章 · 缄默地窟

[crypt.png](./crypt.png)

```text
From timeworn russet memories to indigo slate shadows. Six full illustrations, reading order:
1. Close view from over her shoulder in a misty ancient forest, young traveler's expressive profile on left, an old iron key held up in the center, the huge bark of a gnarled tree beyond seems almost to have a face. Wisps of amber.
2. Three hundred years ago: a medieval robed scholarly cantor at a wedding carefully writing with feather quill on parchment in front, behind him a couple joining hands in a chapel. Clear warm gold.
3. Candle-bearing cantors under high stone arches lifting their hands toward a single enormous pale blue luminous faceted elongated diamond crystal cupped by curling bronze filigree. Golden wisps go into it.
4. Intimate portrait of one ambitious young dark-haired man in a purple hood with a hawkish nose, amber eyes and mouth in shadow, his black-gloved hand reaching, a tiny reflection of the same blue faceted crystal in his greedy eye.
5. In the present. Dramatic perspective of a partly opened iron prison gate, heavy antique key protruding from its lock in extreme foreground on right; past the door, bars, damp mossy passage and a long-dead jailer's skeleton. Cold dim blue.
6. The traveler holding a warm torch high in a dungeon, studying ancient deeply carved abstract inscriptions on a cracked stone pillar. Three broken pillars and hanging chains recede behind her in blue black. Thoughtful expression. No legible lettering.
```

## 第四章 · 霜语冰窖

[ice.png](./ice.png)

```text
Six separate full illustrations. From terracotta and iron to icy blue. Reading order:
1. In a violent memory inside a vaulted sanctuary, dark cowled invaders wielding iron weapons force their way past ivory robed cantors who shield a great glowing ice-blue crystal in an ornate bronze setting. Historic action scene, no blood.
2. Dark-haired adult male with amber eyes in a deep violet hood seen in profile at left. Close up at the instant his iron war pick strikes the ornate bronze cage around the great luminous pale-blue faceted diamond shaped crystal, fine amber sparks and radiating hairline cracks of darkness.
3. Aerial view of mountains and a valley at twilight. Thin pale ribbons of mist are pulled from a distant village across the pine forest toward a single mountaintop sanctuary under leaden storm clouds.
4. From behind the young woman traveler. A raised iron portcullis, frosted stone steps, a luminous vista of vast glacial cavern under towering icicles, swirling snow. A tiny amber torch in the gloom.
5. Tight shot over the young traveler's bowed shoulder gazing down at smooth lake ice. An eerily clear and tender reflection of her older seamstress mother with graying hair in a bun and parted lips appears inside the ice beneath tiny frost cracks, as if seen in a mirror.
6. Low angle. Massive humanoid guardian knight with a helmet and armor made of translucent angular frosted blue crystals stands immovable at the end of a long ice passage, faint golden eyes, tiny traveler in dark cloak facing it in foreground.
```

## 第五章 · 寂声祭坛

[altar.png](./altar.png)

```text
Six full illustrations in reading order. From cold blue shadows to old brass and pale turquoise light.
1. In a vast frozen cavern, a wide view of a broken glacial bridge reforming over an abyss in long sharp translucent frost shards, the lone young woman traveler on the edge holding a blue shard, strong leading lines to the far archway.
2. Emotional close profile of the young woman, chestnut braid with orange ribbon and slate blue cloak, eyes glistening, cheeks cold, white breath as she admits fear. In soft reflection in ice beyond: the shadowy face of her older seamstress mother.
3. A wide symmetrical view of a vast ritual hall beyond the bridge. Traveler's back in the foreground, worn stairs leading to a single immense pale blue faceted elongated diamond crystal held in ornate curling bronze filigree at the center of a stone altar. Two tall carved monoliths to each side, vaulted distant ceiling.
4. Crystal's terrible memory: a sea of frantic supplicants, desperate and greedy faces, hands reaching towards the viewer in violent foreshortening from the shadows, one bright amber slit of light. Anatomically accurate.
5. Close-up of the great blue faceted crystal dimming and sealed within curled antique bronze rib cage. The small reflection of the young female traveler can be seen within one facet. Almost black background.
6. Young traveler seen from back on the left facing a tall, serene, luminous white human figure in long gossamer robes rising from light in front of the altar at right, its face featureless, mist around its feet, the two pillars with small abstract golden incisions behind it.
```

## 真结局 · 当潮水退去

[homecoming.png](./homecoming.png)

```text
The good ending. Shift from cool teal to hazy amber light. Six full illustrations, reading order:
1. Medium portrait, the young traveler in her slate blue cloak earnestly speaking with hands at her heart in a vast dark temple, before a pale translucent white robed spirit listening seen from behind. A glimmer of warm amber in her dark eyes.
2. The monumental pale blue diamond-shaped crystal in a bronze filigree cradle at the altar bursting gently into a stream of tiny golden light fragments, reaching the stone arches. The shell stays intact. Radiant.
3. High, expansive panorama of whirling golden flecks streaming over snow mountains, a vast pine forest and river toward a distant cottage village under early sunlight. Luminous broken clouds.
4. At golden dawn in the village a trembling elderly man finishes a prayer under a huge carved bronze bell suspended at left from a timber belfry; startled swallows taking flight. Close up warm light on his joyous expression.
5. A close shot in a bustling medieval market, a gray-haired elderly woman wearing a mustard yellow headscarf selling apples, proudly holding a red apple and laughing with two children singing, crowd cheering in the sunlit distance. Radiant, natural smiles.
6. Intimate, moving reunion in warm sunlight on a rustic wooden bridge in the village. On the right, the gray-haired mother in vest and linen blouse standing before her cottage, smiling with tears in her eyes, mouth slightly open calling out, one hand against chest. On the left over-the-shoulder view of her young adult daughter just arrived, dark braid, returning her greeting. Warm, immersive.
```

## 普通失败结局 · 未能传达的话语

[silence.png](./silence.png)

```text
An elegiac ending, cool overcast blue sky, dusty violet shadows, winter air. Six separate full illustrations, reading order:
1. Close up, young traveler desperately holding out an open hand toward a monumental icy blue faceted diamond crystal in an ornate curling bronze filigree cage, her strained face catching the last faint streak of its light.
2. Memory of invaders in deep violet cowls with iron weapons battering the crystal's bronze cage in a temple, red sparks behind an angular iron gauntlet. Ominous ink, no blood.
3. A white apparition in a long thin robe dissolving into pale smoke beside the sealed darkened crystal in a now pitch-black stone sanctuary. A lone pinpoint of cold light.
4. High angle wide shot of a retreating solitary young cloaked traveler on the long outdoor steps outside immense closing wooden doors of a mountain sanctuary, thin slit of light between them.
5. Back in the medieval valley, a great bronze bell hanging motionless in foreground left, abandoned apple stalls in the village square below, muddy mist and bare trees, melancholy.
6. Across a wooden bridge at the cottage door, very expressive close medium view of the gray-haired mother, leaning forward with fragile silent smile, raised hand waving tenderly, parted lips. A few dead leaves blown by wind. The dark shoulder and braid of returning protagonist partially visible to left. No glow.
```

## 隐藏结局 · 最后一页手记

[lastpage.png](./lastpage.png)

```text
A secret epilogue. Warm old wood, amber light and ochre. Six full illustrations in reading order:
1. A dark vaulted stone sanctuary, FIVE tiny pale golden stars trailing five elegant luminous wisps from the shadows towards an ancient closed leather-bound journal on a stone reading desk. Warm shaft of light.
2. Close up from above, an antique handbound leather journal with a bronze clasp lying open on its last weathered, luminous parchment page, a quill, uneven rows of tiny illegible faded cursive and a pressed leaf, illuminated dust. No legible text.
3. A memory: an aged bald founder with a white beard dressed in ivory scribe's robes, thoughtful expression as he stops writing and looks up from his quill. A hazy blue faceted crystal in a bronze cage in the background. Close portrait.
4. A touching scene in a medieval kitchen: older woman with gray hair in bun in cream blouse with brown vest sitting by her weeping adult daughter with brown braid and gray cloak, listening intently, one hand resting on the daughter's arm. Amber lamplight. Hands anatomically correct.
5. At dawn, side view of a weathered elderly white-bearded sentry in old chainmail and brown gambeson laying his long spear lengthwise on a wood bench under a high narrow window. A ray of dawn crosses his face. He looks relieved.
6. From the dark interior of a gatehouse looking out, rear view of the same elderly white-haired sentry on the left pushing wide tall bronze-studded timber gates. Glorious golden light streams in from the sunlit valley with distant figures conversing. Brilliant dust floating, quiet and serene.
```

---

## 当前游戏内正式接入版本（6.0 油画版）

- 正式剧情底图使用半写实厚涂油画版，路径为 `assets/comic/oil/<filmId>-<1..6>.jpg`（9 章 × 6 镜共 54 张，1920×1080；`release`、`accord` 通过 `frames` 复用对应镜头）。`prologue_art.js` 优先加载油画版，按固定机位 `cover` 绘制，仅叠加轻量空气尘埃/薄雾，不偏移原画构图。
- 衣橱与角色主页立绘位于 `assets/hero-portrait/`（WebP RGBA 透明立绘，512×768，5 种斗篷 × 正/背，跨斗篷头脸部像素已对齐）。参考 `forest-6.jpg`、`altar-6.jpg` 中的女主角生成，保证同一少女、同一厚涂画风；底图挎包按剧情原画修成翻盖黄铜扣软皮包（仅露小角火漆信，无高竖白信封）。
- 头饰不画矢量代码环，而是 AI 生成的厚涂油画独立立件 `assets/hero-portrait/hats/<wreath|iron|crystal|rune>-<down|up>.webp`（正面拱弧与背面后弧造型不同），已预对齐至 512×768 画布（正面底部基线 y≈70–76、宽 94–108px，背面底部 y≈87–88、宽 100–102px，内置柔和发顶接触阴影）；`drawHeroHD` 直接叠画底图 + 头饰层 + 项链（`acc_icicle`/`acc_rune`）。地图小人独立使用原生 `drawHero(..., 4)` 4 倍超采样精灵。
