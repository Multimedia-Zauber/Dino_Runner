const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const highScoreEl = document.getElementById("highScore");
const speedEl = document.getElementById("speed");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startBtn = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");
const jumpBtn = document.getElementById("jumpBtn");
const duckBtn = document.getElementById("duckBtn");

const GROUND_Y = 300;
let running = false;
let paused = false;
let gameOver = false;
let lastTime = 0;
let score = 0;
let speed = 340;
let spawnTimer = 0;
let nextSpawn = 1.2;
let cloudTimer = 0;

let highScore = Number(localStorage.getItem("offlineRunnerHighScore") || 0);

const dino = {
  x: 90,
  y: GROUND_Y - 54,
  w: 46,
  h: 54,
  vy: 0,
  gravity: 1850,
  jumpForce: -700,
  grounded: true,
  ducking: false,
  anim: 0
};

let obstacles = [];
let clouds = [];
let dust = [];

function resetGame() {
  score = 0;
  speed = 340;
  spawnTimer = 0;
  nextSpawn = 1.15;
  cloudTimer = 0;
  obstacles = [];
  clouds = [];
  dust = [];
  dino.y = GROUND_Y - dino.h;
  dino.vy = 0;
  dino.grounded = true;
  dino.ducking = false;
  running = false;
  paused = false;
  gameOver = false;
  updateHud();
  showOverlay("Offline Runner", "Leertaste, Pfeil hoch oder Klick zum Springen.", "Start");
}

function startGame() {
  if (gameOver) resetGame();
  running = true;
  paused = false;
  overlay.classList.remove("visible");
  lastTime = performance.now();
}

function showOverlay(title, text, btn) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  startBtn.textContent = btn;
  overlay.classList.add("visible");
}

function jump() {
  if (!running && !gameOver) {
    startGame();
  }
  if (!running || paused || gameOver) return;

  if (dino.grounded) {
    dino.vy = dino.jumpForce;
    dino.grounded = false;
    dino.ducking = false;
  }
}

function setDuck(on) {
  if (!running || paused || gameOver) return;
  dino.ducking = on && dino.grounded;
}

function spawnObstacle() {
  const difficulty = Math.min(1, score / 1800);
  const allowBird = score > 350 && Math.random() < 0.28 + difficulty * 0.18;

  if (allowBird) {
    const heights = [GROUND_Y - 42, GROUND_Y - 82, GROUND_Y - 122];
    const y = heights[Math.floor(Math.random() * heights.length)];
    obstacles.push({
      type: "bird",
      x: canvas.width + 30,
      y,
      w: 48,
      h: 30,
      flap: 0
    });
  } else {
    const variants = [
      { w: 24, h: 48 },
      { w: 34, h: 62 },
      { w: 52, h: 46 }
    ];
    const v = variants[Math.floor(Math.random() * variants.length)];
    obstacles.push({
      type: "cactus",
      x: canvas.width + 30,
      y: GROUND_Y - v.h,
      w: v.w,
      h: v.h
    });
  }

  const minGap = Math.max(0.72, 1.25 - speed / 1200);
  nextSpawn = minGap + Math.random() * 0.85;
}

function spawnCloud() {
  clouds.push({
    x: canvas.width + 80,
    y: 55 + Math.random() * 110,
    s: 0.6 + Math.random() * 0.8
  });
}

function update(dt) {
  if (!running || paused || gameOver) return;

  score += dt * 10;
  speed = Math.min(720, 340 + score * 0.16);

  dino.anim += dt * (speed / 50);

  dino.vy += dino.gravity * dt;
  dino.y += dino.vy * dt;

  const currentH = dino.ducking ? 34 : 54;

  if (dino.y + currentH >= GROUND_Y) {
    dino.y = GROUND_Y - currentH;
    dino.vy = 0;
    dino.grounded = true;
  }

  spawnTimer += dt;
  if (spawnTimer >= nextSpawn) {
    spawnTimer = 0;
    spawnObstacle();
  }

  cloudTimer += dt;
  if (cloudTimer > 1.8) {
    cloudTimer = 0;
    if (Math.random() < 0.7) spawnCloud();
  }

  for (const o of obstacles) {
    o.x -= speed * dt;
    if (o.type === "bird") o.flap += dt * 10;
  }

  for (const c of clouds) {
    c.x -= speed * 0.08 * c.s * dt;
  }

  if (dino.grounded && !dino.ducking && Math.random() < 0.2) {
    dust.push({
      x: dino.x + 6,
      y: GROUND_Y - 4,
      life: 0.35,
      vx: -50 - Math.random() * 60
    });
  }

  for (const p of dust) {
    p.x += p.vx * dt;
    p.life -= dt;
  }

  obstacles = obstacles.filter(o => o.x + o.w > -40);
  clouds = clouds.filter(c => c.x > -120);
  dust = dust.filter(p => p.life > 0);

  checkCollision();

  if (score > highScore) {
    highScore = Math.floor(score);
    localStorage.setItem("offlineRunnerHighScore", String(highScore));
  }

  updateHud();
}

function checkCollision() {
  const h = dino.ducking ? 34 : 54;
  const y = dino.ducking ? GROUND_Y - h : dino.y;

  const px = dino.x + 6;
  const py = y + 5;
  const pw = dino.w - 12;
  const ph = h - 8;

  for (const o of obstacles) {
    const ox = o.x + 4;
    const oy = o.y + 4;
    const ow = o.w - 8;
    const oh = o.h - 8;

    if (
      px < ox + ow &&
      px + pw > ox &&
      py < oy + oh &&
      py + ph > oy
    ) {
      endGame();
      return;
    }
  }
}

function endGame() {
  gameOver = true;
  running = false;
  showOverlay("Game Over", `Score: ${Math.floor(score)} · Highscore: ${highScore}`, "Nochmal");
}

function togglePause() {
  if (gameOver || !running) return;
  paused = !paused;
  if (paused) {
    showOverlay("Pause", "Drücke P oder Weiter.", "Weiter");
  } else {
    overlay.classList.remove("visible");
    lastTime = performance.now();
  }
}

function updateHud() {
  scoreEl.textContent = String(Math.floor(score)).padStart(5, "0");
  highScoreEl.textContent = String(highScore).padStart(5, "0");
  speedEl.textContent = (speed / 340).toFixed(1) + "x";
}

function drawBackground() {
  const dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  ctx.fillStyle = dark ? "#171717" : "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = dark ? "#ddd" : "#333";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(canvas.width, GROUND_Y);
  ctx.stroke();

  const offset = (performance.now() * speed * 0.00016) % 42;
  ctx.fillStyle = dark ? "#aaa" : "#555";
  for (let x = -offset; x < canvas.width; x += 42) {
    ctx.fillRect(x, GROUND_Y + 9, 18, 2);
  }
}

function drawCloud(c) {
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = "#999";
  ctx.beginPath();
  ctx.arc(c.x, c.y, 15 * c.s, 0, Math.PI * 2);
  ctx.arc(c.x + 18 * c.s, c.y - 7 * c.s, 19 * c.s, 0, Math.PI * 2);
  ctx.arc(c.x + 40 * c.s, c.y, 14 * c.s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDino() {
  const dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  ctx.save();

  const h = dino.ducking ? 34 : 54;
  const y = dino.ducking ? GROUND_Y - h : dino.y;

  ctx.translate(dino.x, y);
  ctx.fillStyle = dark ? "#eee" : "#333";

  if (dino.ducking) {
    ctx.fillRect(7, 8, 34, 20);
    ctx.fillRect(35, 4, 15, 14);
    ctx.fillRect(0, 17, 12, 9);
    ctx.fillRect(10, 27, 9, 7);
    ctx.fillRect(30, 27, 9, 7);
    ctx.fillStyle = dark ? "#171717" : "#fff";
    ctx.fillRect(43, 7, 3, 3);
  } else {
    ctx.fillRect(15, 8, 24, 34);
    ctx.fillRect(31, 2, 19, 20);
    ctx.fillRect(5, 29, 19, 11);
    ctx.fillRect(0, 34, 10, 7);

    const step = Math.sin(dino.anim) > 0;
    ctx.fillRect(step ? 15 : 23, 40, 7, 14);
    ctx.fillRect(step ? 28 : 18, 40, 7, 14);

    ctx.fillStyle = dark ? "#171717" : "#fff";
    ctx.fillRect(43, 6, 3, 3);
  }

  ctx.restore();
}

function drawCactus(o) {
  const dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  ctx.fillStyle = dark ? "#eee" : "#333";
  ctx.fillRect(o.x + o.w * 0.36, o.y, o.w * 0.28, o.h);
  ctx.fillRect(o.x, o.y + o.h * 0.45, o.w * 0.42, o.h * 0.16);
  ctx.fillRect(o.x, o.y + o.h * 0.28, o.w * 0.16, o.h * 0.32);
  ctx.fillRect(o.x + o.w * 0.58, o.y + o.h * 0.3, o.w * 0.42, o.h * 0.16);
  ctx.fillRect(o.x + o.w * 0.84, o.y + o.h * 0.12, o.w * 0.16, o.h * 0.34);
}

function drawBird(o) {
  const dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  ctx.fillStyle = dark ? "#eee" : "#333";
  ctx.fillRect(o.x + 10, o.y + 9, 28, 15);
  ctx.fillRect(o.x + 35, o.y + 5, 12, 12);

  const wingUp = Math.sin(o.flap) > 0;
  if (wingUp) {
    ctx.beginPath();
    ctx.moveTo(o.x + 18, o.y + 10);
    ctx.lineTo(o.x + 26, o.y - 4);
    ctx.lineTo(o.x + 34, o.y + 11);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(o.x + 18, o.y + 20);
    ctx.lineTo(o.x + 29, o.y + 34);
    ctx.lineTo(o.x + 34, o.y + 18);
    ctx.fill();
  }
}

function drawDust() {
  const dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  ctx.fillStyle = dark ? "#aaa" : "#777";
  for (const p of dust) {
    ctx.globalAlpha = Math.max(0, p.life / 0.35);
    ctx.fillRect(p.x, p.y, 3, 3);
  }
  ctx.globalAlpha = 1;
}

function draw() {
  drawBackground();
  clouds.forEach(drawCloud);
  drawDust();
  obstacles.forEach(o => o.type === "cactus" ? drawCactus(o) : drawBird(o));
  drawDino();

  if (score > 0 && Math.floor(score) % 500 < 8) {
    ctx.save();
    ctx.fillStyle = "#888";
    ctx.font = "bold 18px Arial";
    ctx.fillText("LEVEL UP!", canvas.width - 125, 40);
    ctx.restore();
  }
}

function loop(ts) {
  const dt = Math.min((ts - lastTime) / 1000 || 0, 0.033);
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", e => {
  const key = e.key.toLowerCase();

  if (key === " " || key === "arrowup" || key === "w") {
    e.preventDefault();
    jump();
  }

  if (key === "arrowdown" || key === "s") {
    e.preventDefault();
    setDuck(true);
  }

  if (key === "p") {
    e.preventDefault();
    if (paused) startGame();
    else togglePause();
  }
});

window.addEventListener("keyup", e => {
  const key = e.key.toLowerCase();
  if (key === "arrowdown" || key === "s") setDuck(false);
});

canvas.addEventListener("pointerdown", jump);
jumpBtn.addEventListener("pointerdown", jump);
duckBtn.addEventListener("pointerdown", () => setDuck(true));
duckBtn.addEventListener("pointerup", () => setDuck(false));
duckBtn.addEventListener("pointerleave", () => setDuck(false));

startBtn.addEventListener("click", () => {
  if (paused) {
    paused = false;
    startGame();
  } else {
    startGame();
  }
});

restartBtn.addEventListener("click", resetGame);

resetGame();
requestAnimationFrame(loop);
