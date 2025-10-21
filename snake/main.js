'use strict';
(function () {
  // Canvas & sizing
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // Board logical size (grid) and visual size (CSS)
  const GRID_COLS = 32;
  const GRID_ROWS = 24;
  const CSS_WIDTH = Math.min(640, Math.floor(window.innerWidth * 0.95));
  const CSS_HEIGHT = Math.round(CSS_WIDTH * (3 / 4)); // keep 4:3

  // Timing & gameplay
  const INITIAL_STEP_MS = 110;
  const MIN_STEP_MS = 60;
  const SPEEDUP_EVERY = 4; // apples to speed up
  const SPEEDUP_DELTA = 4; // ms faster each time

  // Colors
  const COLOR_BG = '#0b0e14';
  const COLOR_GRID = 'rgba(255,255,255,0.04)';
  const COLOR_SNAKE = '#53d769';
  const COLOR_SNAKE_HEAD = '#7dff9b';
  const COLOR_FOOD = '#ff5d5d';

  // UI elements
  const scoreEl = document.getElementById('score');
  const highScoreEl = document.getElementById('highScore');
  const overlayEl = document.getElementById('overlay');
  const overlayTextEl = document.getElementById('overlayText');
  const pauseBtn = document.getElementById('pauseBtn');
  const restartBtn = document.getElementById('restartBtn');

  // High score persistence
  const HIGH_SCORE_KEY = 'snake_high_score_v1';
  let highScore = Number(localStorage.getItem(HIGH_SCORE_KEY) || '0');
  highScoreEl.textContent = String(highScore);

  // Derived sizes
  let cellWidthCss = CSS_WIDTH / GRID_COLS;
  let cellHeightCss = CSS_HEIGHT / GRID_ROWS;

  // Internal state
  /** @type {{x:number,y:number}[]} */
  let snake = [];
  /** @type {{x:number,y:number}} */
  let food = { x: 10, y: 10 };
  /** @type {{x:number,y:number}} */
  let direction = { x: 1, y: 0 };
  /** @type {{x:number,y:number}} */
  let nextDirection = { x: 1, y: 0 };
  let score = 0;
  let stepMs = INITIAL_STEP_MS;
  let applesEaten = 0;

  let lastTs = 0;
  let accumulator = 0;
  let isGameOver = false;
  let isPaused = false;

  // Setup canvas with DPR for crisp rendering
  function setupCanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = CSS_WIDTH + 'px';
    canvas.style.height = CSS_HEIGHT + 'px';
    canvas.width = Math.floor(CSS_WIDTH * dpr);
    canvas.height = Math.floor(CSS_HEIGHT * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initGame() {
    snake = [
      { x: 6, y: 12 },
      { x: 5, y: 12 },
      { x: 4, y: 12 },
    ];
    direction = { x: 1, y: 0 };
    nextDirection = { x: 1, y: 0 };
    score = 0;
    stepMs = INITIAL_STEP_MS;
    applesEaten = 0;
    isGameOver = false;
    isPaused = false;
    accumulator = 0;
    lastTs = 0;
    scoreEl.textContent = String(score);
    hideOverlay();
    placeFood();
  }

  function hideOverlay() { overlayEl.classList.add('hidden'); }
  function showOverlay(message) {
    overlayTextEl.textContent = message;
    overlayEl.classList.remove('hidden');
  }

  // Input handling
  const keyToDir = {
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    KeyW: { x: 0, y: -1 },
    KeyS: { x: 0, y: 1 },
    KeyA: { x: -1, y: 0 },
    KeyD: { x: 1, y: 0 },
  };

  function isOpposite(a, b) { return a.x + b.x === 0 && a.y + b.y === 0; }

  function onKeyDown(e) {
    if (keyToDir[e.code]) {
      e.preventDefault();
      const newDir = keyToDir[e.code];
      if (!isOpposite(newDir, direction)) {
        nextDirection = newDir;
      }
      if (isGameOver) {
        restart();
      } else if (isPaused) {
        togglePause(false);
      }
    } else if (e.code === 'KeyP' || e.code === 'Space') {
      e.preventDefault();
      if (!isGameOver) togglePause(!isPaused);
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      restart();
    }
  }

  function togglePause(shouldPause) {
    isPaused = shouldPause;
    if (isPaused) {
      showOverlay('暂停');
    } else {
      hideOverlay();
    }
    pauseBtn.textContent = isPaused ? '继续' : '暂停';
  }

  function restart() {
    initGame();
  }

  // Food placement avoiding snake
  function placeFood() {
    const occupied = new Set(snake.map(s => s.x + ',' + s.y));
    let x, y;
    do {
      x = Math.floor(Math.random() * GRID_COLS);
      y = Math.floor(Math.random() * GRID_ROWS);
    } while (occupied.has(x + ',' + y));
    food = { x, y };
  }

  // Game step
  function step() {
    direction = nextDirection;
    const head = snake[0];
    const newHead = { x: head.x + direction.x, y: head.y + direction.y };

    // Wall collision
    if (newHead.x < 0 || newHead.x >= GRID_COLS || newHead.y < 0 || newHead.y >= GRID_ROWS) {
      endGame();
      return;
    }

    // Self collision
    for (let i = 0; i < snake.length; i++) {
      const seg = snake[i];
      if (seg.x === newHead.x && seg.y === newHead.y) {
        endGame();
        return;
      }
    }

    // Move
    snake.unshift(newHead);

    // Eat?
    if (newHead.x === food.x && newHead.y === food.y) {
      score += 1;
      applesEaten += 1;
      scoreEl.textContent = String(score);
      if (score > highScore) {
        highScore = score;
        localStorage.setItem(HIGH_SCORE_KEY, String(highScore));
        highScoreEl.textContent = String(highScore);
      }
      if (applesEaten % SPEEDUP_EVERY === 0 && stepMs > MIN_STEP_MS) {
        stepMs = Math.max(MIN_STEP_MS, stepMs - SPEEDUP_DELTA);
      }
      placeFood();
    } else {
      snake.pop();
    }
  }

  function endGame() {
    isGameOver = true;
    showOverlay('游戏结束');
  }

  // Rendering
  function drawGrid() {
    ctx.strokeStyle = COLOR_GRID;
    ctx.lineWidth = 1;
    // vertical
    for (let c = 1; c < GRID_COLS; c++) {
      const x = c * cellWidthCss + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CSS_HEIGHT);
      ctx.stroke();
    }
    // horizontal
    for (let r = 1; r < GRID_ROWS; r++) {
      const y = r * cellHeightCss + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CSS_WIDTH, y);
      ctx.stroke();
    }
  }

  function drawRoundedRect(x, y, w, h, r) {
    const rr = Math.min(r, Math.min(w, h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawSnake() {
    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      const x = seg.x * cellWidthCss + 2;
      const y = seg.y * cellHeightCss + 2;
      const w = cellWidthCss - 4;
      const h = cellHeightCss - 4;
      const radius = Math.min(w, h) * 0.25;
      ctx.fillStyle = i === 0 ? COLOR_SNAKE_HEAD : COLOR_SNAKE;
      drawRoundedRect(x, y, w, h, radius);
      ctx.fill();
    }
  }

  function drawFood() {
    const margin = Math.min(cellWidthCss, cellHeightCss) * 0.15;
    const x = food.x * cellWidthCss + margin;
    const y = food.y * cellHeightCss + margin;
    const w = cellWidthCss - margin * 2;
    const h = cellHeightCss - margin * 2;
    drawRoundedRect(x, y, w, h, Math.min(w, h) * 0.3);
    ctx.fillStyle = COLOR_FOOD;
    ctx.fill();
  }

  function render() {
    ctx.fillStyle = COLOR_BG;
    ctx.fillRect(0, 0, CSS_WIDTH, CSS_HEIGHT);
    drawGrid();
    drawFood();
    drawSnake();
  }

  // Main loop
  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const dt = ts - lastTs;
    lastTs = ts;

    if (!isGameOver && !isPaused) {
      accumulator += dt;
      while (accumulator >= stepMs) {
        accumulator -= stepMs;
        step();
      }
    }

    render();
    requestAnimationFrame(frame);
  }

  // Wire events
  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('blur', () => { if (!isGameOver) togglePause(true); });
  pauseBtn.addEventListener('click', () => { if (!isGameOver) togglePause(!isPaused); });
  restartBtn.addEventListener('click', restart);

  // Boot
  setupCanvas();
  initGame();
  requestAnimationFrame(frame);
})();
