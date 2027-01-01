/* 分镜播放器。首页、入场、结局、回响录共享同一条播放与转场路径。 */
(function (SD) {
  'use strict';
  const $ = id => document.getElementById(id);
  const art = SD.comicArt;
  const speeds = [1, 1.5, 2, 3];
  const rateKey = 'ymyj_story_speed';
  const legacyRateKey = 'silent_sanctum_film_speed';
  function loadSpeed() {
    try {
      const saved = Number(localStorage.getItem(rateKey) ?? localStorage.getItem(legacyRateKey));
      if (speeds.includes(saved)) return saved;
    } catch (_) {}
    return 1;
  }
  async function frame(film, shot) {
    const [id, index] = film.frames?.[shot] || [film.id, shot];
    return { id, index, image: await art.load(id) };
  }
  const prepare = film => Promise.all(film.shots.map((_, i) => frame(film, i)));
  function makeShot(lines, index) {
    let duration = 0;
    const cues = lines.map(text => {
      const start = duration;
      duration += Math.max(2.25, text.length / 7.45 + .22);
      return {start, text};
    });
    duration += index===5 ? 1.15 : .26;
    return {duration, cues};
  }
  const films = SD.comics.map((film, i) => {
    const shots = film.shots.map(makeShot);
    // 较长的章节按比例收紧停顿，短促的对白仍留出阅读时间。
    if (i>=1 && i<=5) {
      const ratio = Math.min(1, 58 / shots.reduce((sum,s) => sum+s.duration,0));
      for (const shot of shots) {
        shot.duration *= ratio;
        for (const cue of shot.cues) cue.start *= ratio;
      }
    }
    const theme = i === 0 ? 'menu' : i <= 5 ? i : film.id === 'silence' ? 'fail' : 'win';
    return { ...film, shots, theme };
  });
  let active = false, revealing = false;
  function updateIsChannelPaused(a) {
    const k = a.getActiveRecordedTrack && a.getActiveRecordedTrack();
    const ch = k ? a.channels.get(k) : null;
    return !ch || !ch.audio || ch.audio.paused;
  }

  function play(number=0, done=null, withEpilogue=false) {
    if (active) return;
    active = true;
    const root = $('screen-intro'), stage = root.querySelector('.film'), canvas = $('film-art');
    const pause = $('film-pause'), next = $('film-next'), prev = $('film-prev');
    const speed = $('film-speed'), speedValue = $('film-speed-val');
    const pauseText = $('film-pause-text');
    const bgmBtn = $('film-bgm');
    // 剧情覆盖层一打开就硬停封面主题曲，封面曲绝不在剧情里残留。
    SD.audio.stopAllBgm();
    let badgeTickAt = 0, bgmAutoPausedByTab = false;
    let playbackRate = loadSpeed();
    const caption = $('film-text'), cloud = $('film-cloud');
    const priorFocus = document.activeElement, priorMusic = SD.audio.currentTheme;
    const behind = Array.from($('app').children).filter(el => el!==root && !el.inert);
    const events = new AbortController();
    const listen = (el,type,fn,capture=false) => el.addEventListener(type,fn,{capture,signal:events.signal});
    const drawCloud = art.clouds(cloud);
    let film, frames, paint, index, cue, typedCount = -1, elapsed, paused = false, state, fadeTime, last, motion;
    const reduceMotionQuery = matchMedia('(prefers-reduced-motion: reduce)');
    let pending = withEpilogue ? films.find(f => f.id === 'lastpage') : null;
    const prepared = pending && prepare(pending);
    const bgmKey = () => (SD.STORY_BGM && SD.STORY_BGM.cueTrack(film.id, index)) || film.theme;
    function applyCue() {
      const key = bgmKey();
      if (key) SD.audio.setBgmTheme(key);
    }
    behind.forEach(el => el.inert=true);
    $('banner-container').replaceChildren();
    root.hidden = false;
    stage.hidden = false;
    cloud.hidden = true;
    function setState(value) {
      root.dataset.state = state = value;
    }
    function controls() {
      prev.disabled = !index;
      const label = index===5 ? '结束本段' : '下一镜';
      next.title = label+'（→）';
      next.setAttribute('aria-label',label);
      const action = paused ? '继续' : '暂停';
      pause.title = action+'（空格或点击画面）';
      pause.setAttribute('aria-label',action);
      pauseText.textContent = action;
      pause.classList.toggle('is-paused', !!paused);
      pause.querySelector('path').setAttribute('d',paused ? 'M6 4 19 12 6 20Z' : 'M8 5v14M16 5v14');
      speedValue.textContent = playbackRate+'×';
      speed.classList.toggle('is-fast', playbackRate !== 1);
      speed.title = '剧情倍速：当前 '+playbackRate+'×（点击或按 S 键切换）';
      speed.setAttribute('aria-label', '剧情倍速，当前 '+playbackRate+' 倍');
      root.dataset.speed = String(playbackRate);
      updateBgmBadge(true);
    }
    function updateBgmBadge(force=false) {
      if (!bgmBtn || !film) return;
      const now = performance.now();
      if (!force && now - badgeTickAt < 700) return;
      badgeTickAt = now;
      const a = SD.audio;
      const activeKey = a.getActiveRecordedTrack?.() || bgmKey();
      const ch = activeKey ? a.channels.get(activeKey) : null;
      const silent = a.muted || a.bgmMuted || a.bgmPaused || paused || !ch || !ch.audio || ch.audio.paused;
      bgmBtn.classList.toggle('is-muted', silent);
      bgmBtn.setAttribute('aria-label', silent ? '开启配乐' : '配乐静音');
      bgmBtn.title = silent ? '配乐已静音或未开启（点击开启）' : '配乐开启中（点击静音）';
      root.dataset.bgm = activeKey || '';
      root.dataset.bgmPlaying = !silent ? '1' : '0';
    }
    function draw(cut=false) {
      const shot = film.shots[index];
      const { id, index: sourceShot, image } = frames[index];
      paint(image, id, sourceShot, elapsed, shot.duration, cut);
      const line = shot.cues.findLast(c => c.start<=elapsed) || shot.cues[0];
      const lineChanged = cue!==line;
      if (lineChanged) {
        cue = line;
        typedCount = -1;
        caption.classList.toggle('finale',index===5 && cue===shot.cues.at(-1));
        motion?.cancel();
      }
      if (lineChanged) {
        const frag = document.createDocumentFragment();
        for (const ch of line.text) {
          const sp = document.createElement('span');
          sp.textContent = ch;
          sp.style.opacity = '0';
          frag.appendChild(sp);
        }
        caption.replaceChildren(frag);
      }
      // 一行一条依次展现 + 打字机逐字点亮：完整句子保留在 DOM（textContent 始终为整句，无障碍友好），
      // 画面上未打到的字透明不可见；暂停、步进或减弱动态时立即全部点亮。
      const total = line.text.length;
      const cueIdx = shot.cues.indexOf(line);
      const nextStart = cueIdx >= 0 && cueIdx + 1 < shot.cues.length ? shot.cues[cueIdx + 1].start : shot.duration;
      const windowSec = Math.max(.8, nextStart - line.start);
      // 约 12 字/秒（1× 下约 83ms/字，逐字清晰可辨），倍速时同步加快，并保证在该句展示窗口 72% 前打完，不挡下一句。
      const charsPerSec = Math.max(12 * playbackRate, total / (windowSec * .72));
      const localT = Math.max(0, elapsed - line.start);
      const shown = (paused || cut || reduceMotionQuery.matches)
        ? total
        : Math.max(1, Math.min(total, Math.floor(localT * charsPerSec) + 1));
      if (lineChanged || shown !== typedCount) {
        const spans = caption.children;
        for (let k = 0; k < spans.length; k++) spans[k].style.opacity = k < shown ? '1' : '0';
        typedCount = shown;
      }
      root.classList.toggle('film-typing', !paused && !cut && shown < total);
    }
    function setShot(n,cut) {
      index = n;
      root.dataset.shot = String(index+1);
      elapsed = 0;
      controls();
      draw(cut);
      applyCue();
      if (!paused && n>0 && !cut) SD.audio.play('page');
    }
    function begin(f, preparedFrames) {
      film = done && f.brief ? { ...f, shots: f.brief.map((text,i) => makeShot([text],i)) } : f;
      frames = preparedFrames;
      paint = art.painter(canvas);
      paused = false;
      SD.audio.setBgmPaused(false);
      root.dataset.film = film.id;
      $('film-chapter').textContent = film.chapter;
      $('film-title').textContent = film.title;
      setShot(0,true);
      if (SD.audio.ctx) SD.audio.play('cloud-part');
      pause.focus({preventScroll:true});
    }
    function finishFilm() {
      if (state!=='playing' && state!=='loading') return;
      paused = false;
      SD.audio.setBgmPaused(false);
      controls();
      fadeTime = 0;
      motion?.finish();
      setState('cover');
      cloud.hidden = false;
      if (!SD.audio.ctx) SD.audio.init();
      SD.audio.play('cloud-cover');
    }
    async function covered() {
      setState('covered');
      if (pending) {
        const img = await prepared;
        begin(pending,img);
        pending = null;
      } else {
        stage.hidden = true;
        revealing = true;
        SD.audio.setBgmPaused(false);
        if (done) done();
        else if (SD.ui && SD.ui.screen === 'title') SD.audio.setBgmTheme('menu');
        else if (SD.ui && SD.ui.screen === 'play' && SD.world && SD.world.map) SD.audio.setBgmTheme(SD.world.map.theme);
        else SD.audio.stopAllBgm();
        SD.audio.play('cloud-part');
      }
      fadeTime = 0;
      last = performance.now();
      setState('reveal');
    }
    function close() {
      events.abort();
      paused = false;
      SD.audio.setBgmPaused(false);
      motion?.cancel();
      behind.forEach(el => el.inert=false);
      root.hidden = true;
      revealing = active = false;
      root.classList.remove('film-typing');
      setState('closed');
      if (SD.ui.screen==='name') {
        $('input-player-name').focus({preventScroll:true});
        $('input-player-name').select();
      } else if (priorFocus?.isConnected && priorFocus.getClientRects().length) priorFocus.focus({preventScroll:true});
    }
    function tick(now) {
      if (!active) return;
      const dt = Math.min(.24,(now-last)/1000);
      if (!document.hidden && dt>=.031) {
        last = now;
        if (state==='cover' || state==='reveal') {
          const opening = state==='reveal';
          fadeTime += dt;
          const p = Math.min(1,fadeTime/(opening ? 1.46 : .68));
          drawCloud(opening, p*p*(3-2*p));
          if (p===1) {
            if (!opening) covered();
            else {
              cloud.hidden = true;
              if (revealing) { close(); return; }
              setState('playing');
            }
          }
        } else if (state==='playing' && !paused) {
          elapsed += dt * playbackRate;
          if (elapsed>=film.shots[index].duration) {
            if (index===5) finishFilm();
            else setShot(index+1,false);
          } else draw();
          updateBgmBadge();
        }
      }
      requestAnimationFrame(tick);
    }
    function toggle() {
      if (state!=='playing') return;
      paused = !paused;
      SD.audio.setBgmPaused(paused);
      if (paused) { motion?.finish(); draw(true); }
      last = performance.now();
      controls();
    }
    function seek(step) {
      if (state!=='playing') return;
      if (index+step>5) return finishFilm();
      last = performance.now();
      setShot(Math.max(0,index+step),true);
    }
    listen($('btn-intro-go'),'click',finishFilm);
    listen(pause,'click',toggle);
    listen(canvas,'click',toggle);
    listen(next,'click',()=>seek(1));
    listen(prev,'click',()=>seek(-1));
    function cycleSpeed() {
      playbackRate = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
      last = performance.now();
      motion?.updatePlaybackRate(playbackRate);
      try { localStorage.setItem(rateKey, String(playbackRate)); } catch (_) {}
      controls();
    }
    listen(speed,'click',cycleSpeed);
    if (bgmBtn) listen(bgmBtn,'click',()=>{
      const a = SD.audio;
      a.init();
      const chNow = a.getActiveRecordedTrack() ? a.channels.get(a.getActiveRecordedTrack()) : null;
      const audible = !a.muted && !a.bgmMuted && !a.bgmPaused && !paused && chNow && chNow.audio && !chNow.audio.paused && chNow.audio.volume > 0.01;
      if (audible) a.setBgmMuted(true);
      else {
        a.setVolumes(a.bgmVolume, a.sfxVolume, false);
        a.bgmMuted = false;
        if (paused || a.bgmPaused) { paused = false; a.setBgmPaused(false); last = performance.now(); controls(); }
        a.setBgmMuted(false);
        a.resumeBgmNow();
      }
      last = performance.now();
      updateBgmBadge(true);
    });
    listen(document,'visibilitychange',()=>{
      last = performance.now();
      const pausedByTab = document.hidden && state === 'playing';
      if (pausedByTab && !paused) {
        // 切后台导致自动静音时，回到页面继续播放剧情而不是把 BGM 留在暂停态。
        bgmAutoPausedByTab = true;
      }
      SD.audio.setBgmPaused(document.hidden || (!!paused && state === 'playing'));
      if (!document.hidden && bgmAutoPausedByTab) {
        bgmAutoPausedByTab = false;
        if (!paused || state !== 'playing') SD.audio.setBgmPaused(false);
      }
    });
    listen(window,'resize',()=>{ if (state==='playing' || (state==='reveal' && !revealing)) draw(true); });
    // 首次启动没有点击首页按钮，浏览器在第一次手势后才能开启音频。
    if (!SD.audio.ctx) {
      for (const type of ['pointerdown','keydown']) {
        window.addEventListener(type,()=>SD.audio.init(),{once:true,capture:true,signal:events.signal});
      }
    }
    listen(window,'keydown',e=>{
      e.stopImmediatePropagation();
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const action = {Escape:finishFilm,Space:toggle,ArrowLeft:()=>seek(-1),ArrowRight:()=>seek(1),KeyS:cycleSpeed}[e.code];
      if (action) {
        e.preventDefault();
        if (!e.repeat) action();
      }
    },true);
    setState('loading');
    caption.textContent = '';
    $('film-title').textContent = films[number].title;
    $('film-chapter').textContent = films[number].chapter;
    canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
    prepare(films[number]).then(preparedFrames=>{
      if (state!=='loading') return;
      setState('playing');
      begin(films[number], preparedFrames);
      last = performance.now();
    });
    last = performance.now();
    requestAnimationFrame(tick);
  }

  function canReplay(i) {
    const st = SD.state.data;
    if (i === 0) return true;
    if (!st) return false;
    if (i <= 5) return !!(st.mapIntrosSeen?.[i] || st.positions[i] || st.clearedMaps[i]);
    return !!films[i] && SD.finale.seen(st, films[i].id);
  }

  function gallery() {
    SD.ui.openModal({
      id:'gallery', title:'回响录', sub:'重温已经走过的章节与结局。', cls:'modal-lg',
      body:'<div class="film-list">'+films.map((film,i)=>{
        const open = canReplay(i);
        const label = open ? film.chapter+' · '+film.title :
          i<=5 ? '抵达第'+i+'层后开启' : film.id==='lastpage' ? '集齐五处线索，读懂初代咏者的心愿' : '未经历的结局';
        return '<button class="btn" data-film="'+film.id+'" '+(open?'':'disabled')+
          '><canvas width="416" height="234" aria-hidden="true"></canvas><span>'+label+'</span></button>';
      }).join('')+'</div>',
      foot:'<button class="btn" data-close="1">返回选关</button>',
      onMount(box) {
        SD.ui.bindCloseBtns(box);
        box.querySelectorAll('[data-film]').forEach((btn,i)=>{
          if (btn.disabled) return;
          frame(films[i], 0).then(({ image, id, index }) => art.draw(btn.querySelector('canvas'), image, id, index, 2, 5));
          btn.onclick = ()=>play(i);
        });
      }
    });
  }
  SD.prologue = {
    play, gallery, canReplay,
    enter(mapIndex,done) { play(mapIndex,done); },
    present(id, extra) {
      const index = films.findIndex(film => film.id === id);
      if (!SD.autoplay.running && index >= 6) play(index, null, extra);
    },
    get active() { return active; },
    get revealing() { return revealing; }
  };
})(window.SD);
