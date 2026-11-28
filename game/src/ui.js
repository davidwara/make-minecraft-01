// DOM overlay: HUD readouts, toasts, the title screen and the end card.
// Keeping this in HTML/CSS instead of WebGL keeps the text crisp in screenshots.

export class UI {
  constructor(root) {
    this.root = root;
    this.onStart = null;
    this.onRestart = null;
    this.onMute = null;
    this.toastTimer = 0;
    this.build();
  }

  build() {
    this.root.innerHTML = `
      <div class="hud">
        <div class="hud-left">
          <div class="brand">UPDRAFT<small>skyforge quarry</small></div>
          <div class="score"><span id="score">0</span><em>pts</em></div>
        </div>
        <div class="hud-right">
          <div class="clock" id="clock">4:00</div>
          <div class="hearts" id="hearts"></div>
          <div class="wisps" id="wisps"></div>
        </div>
        <div class="hud-bottom">
          <div class="island-meter">
            <div class="meter-label"><span>SKY ISLAND</span><b id="island-count">0 / 120</b></div>
            <div class="meter-track"><div class="meter-fill" id="island-fill"></div></div>
          </div>
          <div class="pack">
            <span class="chip" id="pack">12</span>
            <span class="pack-label">sky-stone to place</span>
          </div>
          <div class="keys">
            <span><b>WASD</b> move</span>
            <span><b>SPACE</b> jump</span>
            <span><b>LMB</b> mine</span>
            <span><b>RMB</b> place</span>
            <span><b>M</b> mute</span>
          </div>
        </div>
        <div class="crosshair" id="crosshair"><i></i><i></i></div>
        <div class="toast" id="toast"></div>
        <div class="mute-chip" id="mute">sound on</div>
      </div>

      <div class="screen start" id="screen-start">
        <div class="panel">
          <div class="eyebrow">a four-minute voxel sandbox</div>
          <h1>UPDRAFT</h1>
          <h2>Skyforge Quarry</h2>
          <p class="lede">Every block you mine launches out of the pit and locks onto a
          floating island above your head. Stack 120 blocks before the day runs out.</p>
          <ul class="rules">
            <li><b>Mine</b> moss, stone and gemstone — each block flies to the sky.</li>
            <li><b>Grow</b> the island to 120 sky-stone to win the day.</li>
            <li><b>Beware</b> wisps: they tear blocks back off your island.</li>
            <li><b>Place</b> sky-stone with a right-click to bridge and climb.</li>
          </ul>
          <button class="cta" id="start-btn">Drop into the quarry</button>
          <div class="note">mouse to look · esc to release · built for the make.fun voxel bounty</div>
        </div>
      </div>

      <div class="screen end hidden" id="screen-end">
        <div class="panel">
          <div class="eyebrow" id="end-eyebrow">the day ended</div>
          <h1 id="end-title">ISLAND UP</h1>
          <p class="lede" id="end-reason">island complete</p>
          <div class="stats">
            <div><span>score</span><b id="end-score">0</b></div>
            <div><span>island</span><b id="end-island">0</b></div>
            <div><span>time left</span><b id="end-time">0:00</b></div>
            <div><span>best</span><b id="end-best">0</b></div>
          </div>
          <button class="cta" id="restart-btn">Mine another day</button>
          <div class="note">press R or click to restart</div>
        </div>
      </div>
    `;

    this.el = {
      score: this.root.querySelector('#score'),
      clock: this.root.querySelector('#clock'),
      hearts: this.root.querySelector('#hearts'),
      wisps: this.root.querySelector('#wisps'),
      islandCount: this.root.querySelector('#island-count'),
      islandFill: this.root.querySelector('#island-fill'),
      pack: this.root.querySelector('#pack'),
      crosshair: this.root.querySelector('#crosshair'),
      toast: this.root.querySelector('#toast'),
      mute: this.root.querySelector('#mute'),
      start: this.root.querySelector('#screen-start'),
      end: this.root.querySelector('#screen-end'),
      endTitle: this.root.querySelector('#end-title'),
      endEyebrow: this.root.querySelector('#end-eyebrow'),
      endReason: this.root.querySelector('#end-reason'),
      endScore: this.root.querySelector('#end-score'),
      endIsland: this.root.querySelector('#end-island'),
      endTime: this.root.querySelector('#end-time'),
      endBest: this.root.querySelector('#end-best'),
    };

    this.root.querySelector('#start-btn').addEventListener('click', () => {
      if (this.onStart) this.onStart();
    });
    this.root.querySelector('#restart-btn').addEventListener('click', () => {
      if (this.onRestart) this.onRestart();
    });
    this.el.mute.addEventListener('click', () => {
      if (this.onMute) this.onMute();
    });
  }

  update(s) {
    this.el.score.textContent = String(Math.round(s.score));
    this.el.clock.textContent = formatTime(s.timeLeft);
    this.el.clock.classList.toggle('urgent', s.timeLeft <= 30);
    this.el.islandCount.textContent = `${s.island} / ${s.goal}`;
    const pct = Math.max(0, Math.min(1, s.island / s.goal));
    this.el.islandFill.style.width = `${(pct * 100).toFixed(1)}%`;
    this.el.pack.textContent = String(s.pack);
    this.el.wisps.textContent = s.wisps > 0 ? `${s.wisps} wisp${s.wisps > 1 ? 's' : ''}` : '';

    const hearts = [];
    for (let i = 0; i < 3; i++) {
      hearts.push(`<i class="${i < s.hearts ? 'on' : 'off'}"></i>`);
    }
    if (this.el.hearts.dataset.n !== String(s.hearts)) {
      this.el.hearts.innerHTML = hearts.join('');
      this.el.hearts.dataset.n = String(s.hearts);
    }
  }

  setScreen(name) {
    this.el.start.classList.toggle('hidden', name !== 'start');
    this.el.end.classList.toggle('hidden', name !== 'end');
    this.root.classList.toggle('playing', name === 'none');
  }

  setEnd(info) {
    this.el.endTitle.textContent = info.win ? 'ISLAND UP' : 'DUSK FALLS';
    this.el.endEyebrow.textContent = info.win ? 'day 1 complete' : 'the day ran out';
    this.el.endReason.textContent = info.reason;
    this.el.endScore.textContent = String(Math.round(info.score));
    this.el.endIsland.textContent = `${info.island} / ${info.goal}`;
    this.el.endTime.textContent = formatTime(info.timeLeft);
    this.el.endBest.textContent = String(Math.round(info.best));
    this.el.end.classList.toggle('win', !!info.win);
  }

  toast(text) {
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    this.toastTimer = 2.4;
  }

  tick(dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.el.toast.classList.remove('show');
    }
  }

  setMuted(muted) {
    this.el.mute.textContent = muted ? 'sound off' : 'sound on';
    this.el.mute.classList.toggle('off', muted);
  }
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
