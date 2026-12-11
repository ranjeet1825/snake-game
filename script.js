const homeScreen = document.getElementById("homeScreen");
const gameScreen = document.getElementById("gameScreen");
const resultScreen = document.getElementById("resultScreen");

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GRID_SIZE = 20;
const TILE_COUNT = canvas.width / GRID_SIZE;

const playerInput = document.getElementById("playerName");
const difficultyInput = document.getElementById("difficulty");

const scoreElement = document.getElementById("score");
const bestElement = document.getElementById("bestScore");
const overlay = document.getElementById("overlay");

let playerName = "Player";
let difficulty = "medium";

let snake = [];
let food = {};
let direction = { x: 1, y: 0 };
let nextDirection = { x: 1, y: 0 };

let score = 0;
let foodEaten = 0;
let bestScore = 0;

let gameRunning = false;
let gamePaused = false;
let soundEnabled = true;

let lastTime = 0;
let moveTimer = 0;
let moveSpeed = 140;
let animationId = null;
let foodPulse = 0;

const foodTypes = ["🍳", "🥛"];

const speedSettings = {
  easy: 190,
  medium: 140,
  hard: 90
};

// ---------------- SCREEN MANAGEMENT ----------------

function showScreen(screen) {
  [homeScreen, gameScreen, resultScreen].forEach(item => {
    item.classList.add("hidden");
  });

  screen.classList.remove("hidden");
}

// ---------------- BEST SCORE ----------------

function getBestScore() {
  try {
    return Number(
      localStorage.getItem("snakeBest_" + difficulty)
    ) || 0;
  } catch {
    return 0;
  }
}

function saveBestScore() {
  try {
    localStorage.setItem(
      "snakeBest_" + difficulty,
      String(bestScore)
    );
  } catch {
    // Game can still run if storage is unavailable.
  }
}

// ---------------- START GAME ----------------

document.getElementById("startBtn").addEventListener("click", () => {
  playerName = playerInput.value.trim();

  if (!playerName) {
    showToast("Please enter your player name!");
    playerInput.focus();
    return;
  }

  difficulty = difficultyInput.value;
  bestScore = getBestScore();

  document.getElementById("displayName").textContent = playerName;
  bestElement.textContent = bestScore;

  showScreen(gameScreen);
  startGame();
});

function startGame() {
  cancelAnimationFrame(animationId);

  snake = [
    { x: 8, y: 10 },
    { x: 7, y: 10 },
    { x: 6, y: 10 },
    { x: 5, y: 10 }
  ];

  direction = { x: 1, y: 0 };
  nextDirection = { x: 1, y: 0 };

  score = 0;
  foodEaten = 0;

  moveSpeed = speedSettings[difficulty];
  moveTimer = 0;
  lastTime = 0;

  gameRunning = true;
  gamePaused = false;

  overlay.classList.add("hidden");

  document.getElementById("pauseBtn").textContent = "⏸ PAUSE";
  document.getElementById("statusText").textContent = "GAME RUNNING";

  updateScore();
  createFood();
  drawGame();

  animationId = requestAnimationFrame(gameLoop);
}

// ---------------- FOOD GENERATION ----------------

function createFood() {
  let validPosition = false;

  while (!validPosition) {
    food = {
      x: Math.floor(Math.random() * TILE_COUNT),
      y: Math.floor(Math.random() * TILE_COUNT),
      type: foodTypes[Math.floor(Math.random() * foodTypes.length)]
    };

    validPosition = !snake.some(segment =>
      segment.x === food.x && segment.y === food.y
    );
  }
}

// ---------------- GAME LOOP ----------------

function gameLoop(timestamp) {
  if (!gameRunning || gamePaused) return;

  if (!lastTime) lastTime = timestamp;

  const elapsed = Math.min(timestamp - lastTime, 100);
  lastTime = timestamp;

  moveTimer += elapsed;
  foodPulse += elapsed * 0.005;

  if (moveTimer >= moveSpeed) {
    moveTimer = 0;
    updateGame();
  }

  drawGame();

  animationId = requestAnimationFrame(gameLoop);
}

// ---------------- SNAKE MOVEMENT ----------------

function updateGame() {
  direction = { ...nextDirection };

  const head = {
    x: snake[0].x + direction.x,
    y: snake[0].y + direction.y
  };

  // Wall collision
  if (
    head.x < 0 ||
    head.x >= TILE_COUNT ||
    head.y < 0 ||
    head.y >= TILE_COUNT
  ) {
    endGame("wall");
    return;
  }

  const eating = head.x === food.x && head.y === food.y;

  // Self collision
  // The last tail segment moves away if the snake is not eating.
  const bodyToCheck = eating ? snake : snake.slice(0, -1);

  if (bodyToCheck.some(segment =>
    segment.x === head.x && segment.y === head.y
  )) {
    endGame("self");
    return;
  }

  snake.unshift(head);

  if (eating) {
    score += 10;
    foodEaten++;

    updateScore();
    playSound("eat");
    showFoodEffect(head.x, head.y);

    if (score > bestScore) {
      bestScore = score;
      bestElement.textContent = bestScore;
      saveBestScore();
      showToast("🏆 NEW HIGH SCORE!");
    }

    // Increase speed gradually
    moveSpeed = Math.max(
      55,
      speedSettings[difficulty] - Math.floor(score / 50) * 8
    );

    createFood();
  } else {
    snake.pop();
  }
}

// ---------------- DRAW GAME ----------------

function drawGame() {
  // Background
  ctx.fillStyle = "#07130f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Grid lines
  ctx.strokeStyle = "rgba(57,255,136,0.075)";
  ctx.lineWidth = 1;

  for (let i = 0; i <= TILE_COUNT; i++) {
    ctx.beginPath();
    ctx.moveTo(i * GRID_SIZE, 0);
    ctx.lineTo(i * GRID_SIZE, canvas.height);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * GRID_SIZE);
    ctx.lineTo(canvas.width, i * GRID_SIZE);
    ctx.stroke();
  }

  // Food animation
  drawFood();

  // Snake body
  snake.forEach((segment, index) => {
    const x = segment.x * GRID_SIZE;
    const y = segment.y * GRID_SIZE;

    const padding = index === 0 ? 1 : 2;

    if (index === 0) {
      ctx.fillStyle = "#aaffc7";
      ctx.shadowColor = "#39ff88";
      ctx.shadowBlur = 17;
    } else {
      const brightness = Math.max(0.45, 1 - index * 0.018);
      ctx.fillStyle = `rgba(57,255,136,${brightness})`;
      ctx.shadowColor = "#39ff88";
      ctx.shadowBlur = 7;
    }

    roundRect(
      ctx,
      x + padding,
      y + padding,
      GRID_SIZE - padding * 2,
      GRID_SIZE - padding * 2,
      5
    );

    ctx.fill();

    ctx.shadowBlur = 0;

    // Snake head eyes
    if (index === 0) {
      drawSnakeEyes(x, y);
    }
  });
}

// ---------------- SNAKE EYES ----------------

function drawSnakeEyes(x, y) {
  ctx.fillStyle = "#062116";

  let eye1;
  let eye2;

  if (direction.x === 1) {
    eye1 = [x + 14, y + 5];
    eye2 = [x + 14, y + 13];
  } else if (direction.x === -1) {
    eye1 = [x + 5, y + 5];
    eye2 = [x + 5, y + 13];
  } else if (direction.y === -1) {
    eye1 = [x + 5, y + 5];
    eye2 = [x + 13, y + 5];
  } else {
    eye1 = [x + 5, y + 14];
    eye2 = [x + 13, y + 14];
  }

  [eye1, eye2].forEach(eye => {
    ctx.beginPath();
    ctx.arc(eye[0], eye[1], 1.8, 0, Math.PI * 2);
    ctx.fill();
  });
}

// ---------------- FOOD DRAWING ----------------

function drawFood() {
  const x = food.x * GRID_SIZE + GRID_SIZE / 2;
  const y = food.y * GRID_SIZE + GRID_SIZE / 2;

  const scale = 1 + Math.sin(foodPulse) * 0.1;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Glow
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);

  ctx.fillStyle = "rgba(255,220,100,0.12)";
  ctx.shadowColor = "#ffe66d";
  ctx.shadowBlur = 18;
  ctx.fill();

  ctx.shadowBlur = 0;

  // Egg or milk emoji
  ctx.font = "17px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(food.type, 0, 1);

  ctx.restore();
}

// ---------------- ROUND RECTANGLE ----------------

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

// ---------------- SCORE ----------------

function updateScore() {
  scoreElement.textContent = score;
}

// ---------------- FOOD EFFECT ----------------

function showFoodEffect(gridX, gridY) {
  const particles = document.getElementById("particles");

  const canvasRect = canvas.getBoundingClientRect();

  const x = canvasRect.left +
    (gridX + 0.5) * canvasRect.width / TILE_COUNT;

  const y = canvasRect.top +
    (gridY + 0.5) * canvasRect.height / TILE_COUNT;

  const popup = document.createElement("div");

  popup.textContent = "+10";
  popup.style.position = "fixed";
  popup.style.left = x + "px";
  popup.style.top = y + "px";
  popup.style.transform = "translate(-50%, -50%)";
  popup.style.color = "#39ff88";
  popup.style.fontFamily = "Orbitron, sans-serif";
  popup.style.fontWeight = "900";
  popup.style.fontSize = "17px";
  popup.style.textShadow = "0 0 12px #39ff88";
  popup.style.animation = "scorePop .8s forwards";

  particles.appendChild(popup);

  setTimeout(() => popup.remove(), 900);
}

// ---------------- CONTROLS ----------------

function changeDirection(newDirection) {
  if (!gameRunning || gamePaused) return;

  // Prevent moving directly backwards
  if (
    newDirection.x === -direction.x &&
    newDirection.y === -direction.y
  ) {
    return;
  }

  nextDirection = newDirection;
}

document.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();

  const directions = {
    arrowup: { x: 0, y: -1 },
    w: { x: 0, y: -1 },

    arrowdown: { x: 0, y: 1 },
    s: { x: 0, y: 1 },

    arrowleft: { x: -1, y: 0 },
    a: { x: -1, y: 0 },

    arrowright: { x: 1, y: 0 },
    d: { x: 1, y: 0 }
  };

  if (directions[key]) {
    event.preventDefault();
    changeDirection(directions[key]);
  }

  if (key === " " || key === "escape") {
    event.preventDefault();

    if (gameRunning) {
      togglePause();
    }
  }
});

// Mobile buttons
document.querySelectorAll(".direction").forEach(button => {
  const directions = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };

  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    changeDirection(directions[button.dataset.direction]);
  });
});

// ---------------- PAUSE / RESUME ----------------

function togglePause() {
  if (!gameRunning) return;

  if (!gamePaused) {
    gamePaused = true;

    cancelAnimationFrame(animationId);

    overlay.classList.remove("hidden");

    document.getElementById("overlayIcon").textContent = "⏸️";
    document.getElementById("overlayTitle").textContent = "PAUSED";
    document.getElementById("overlayMessage").textContent =
      "Take a break. Your snake is waiting!";

    document.getElementById("overlayButton").textContent = "RESUME";
    document.getElementById("pauseBtn").textContent = "▶ RESUME";

    document.getElementById("statusText").textContent = "GAME PAUSED";
  } else {
    resumeGame();
  }
}

function resumeGame() {
  gamePaused = false;
  lastTime = 0;

  overlay.classList.add("hidden");

  document.getElementById("pauseBtn").textContent = "⏸ PAUSE";
  document.getElementById("statusText").textContent = "GAME RUNNING";

  animationId = requestAnimationFrame(gameLoop);
}

document.getElementById("pauseBtn").addEventListener("click", togglePause);

document.getElementById("overlayButton").addEventListener("click", () => {
  if (gameRunning && gamePaused) {
    resumeGame();
  } else {
    startGame();
  }
});

// ---------------- GAME OVER ----------------

function endGame(reason) {
  gameRunning = false;
  gamePaused = false;

  cancelAnimationFrame(animationId);

  playSound("gameover");

  document.getElementById("statusText").textContent = "GAME OVER";

  if (reason === "wall") {
    showToast("💥 You hit the wall!");
  } else {
    showToast("🐍 The snake bit itself!");
  }

  setTimeout(showResult, 900);
}

function showResult() {
  document.getElementById("finalName").textContent = playerName;
  document.getElementById("finalScore").textContent = score;
  document.getElementById("finalBest").textContent = bestScore;
  document.getElementById("foodCount").textContent = foodEaten;

  const title = document.getElementById("resultTitle");
  const icon = document.getElementById("resultIcon");
  const message = document.getElementById("resultMessage");

  if (score >= 100) {
    title.textContent = "AMAZING!";
    title.style.color = "#39ff88";
    icon.textContent = "🏆";
    message.textContent = "You are a Snake Master!";
    launchCelebration();
  } else if (score >= 50) {
    title.textContent = "GREAT GAME!";
    title.style.color = "#00e5ff";
    icon.textContent = "🥇";
    message.textContent = "Nice performance! Keep growing!";
    launchCelebration();
  } else {
    title.textContent = "GAME OVER";
    title.style.color = "#ff5b72";
    icon.textContent = "🐍";
    message.textContent = "Good attempt! Can you beat your score?";
  }

  showScreen(resultScreen);
}

// ---------------- RESTART ----------------

document.getElementById("restartBtn").addEventListener("click", () => {
  startGame();
  showToast("New game started!");
});

document.getElementById("playAgainBtn").addEventListener("click", () => {
  showScreen(gameScreen);
  startGame();
});

// ---------------- HOME ----------------

function goHome() {
  gameRunning = false;
  gamePaused = false;

  cancelAnimationFrame(animationId);

  overlay.classList.add("hidden");

  showScreen(homeScreen);
}

document.getElementById("homeBtn").addEventListener("click", goHome);
document.getElementById("overlayHome").addEventListener("click", goHome);
document.getElementById("resultHomeBtn").addEventListener("click", goHome);

// ---------------- SOUND EFFECTS ----------------

function playSound(type) {
  if (!soundEnabled) return;

  try {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    const audio = new AudioContextClass();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();

    oscillator.connect(gain);
    gain.connect(audio.destination);

    const soundSettings = {
      eat: { frequency: 750, duration: 0.12 },
      gameover: { frequency: 180, duration: 0.5 },
      click: { frequency: 400, duration: 0.08 }
    };

    const sound = soundSettings[type];

    if (!sound) {
      audio.close();
      return;
    }

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(
      sound.frequency,
      audio.currentTime
    );

    if (type === "eat") {
      oscillator.frequency.exponentialRampToValueAtTime(
        1100,
        audio.currentTime + sound.duration
      );
    }

    gain.gain.setValueAtTime(0.12, audio.currentTime);

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audio.currentTime + sound.duration
    );

    oscillator.start();
    oscillator.stop(audio.currentTime + sound.duration);

    oscillator.onended = () => audio.close();
  } catch (error) {
    console.log("Audio unavailable");
  }
}

document.getElementById("soundBtn").addEventListener("click", event => {
  soundEnabled = !soundEnabled;

  event.currentTarget.textContent = soundEnabled ? "🔊" : "🔇";

  showToast(soundEnabled ? "Sound enabled" : "Sound muted");
});

// ---------------- CELEBRATION ----------------

function launchCelebration() {
  const particles = document.getElementById("particles");

  const symbols = ["⭐", "✨", "🎉", "💚", "🏆"];

  for (let i = 0; i < 35; i++) {
    const particle = document.createElement("span");

    particle.className = "particle";
    particle.textContent =
      symbols[Math.floor(Math.random() * symbols.length)];

    particle.style.left = Math.random() * 100 + "vw";
    particle.style.top = "-30px";
    particle.style.animationDelay = Math.random() * 1.5 + "s";

    particles.appendChild(particle);

    setTimeout(() => particle.remove(), 4000);
  }
}

// ---------------- TOAST ----------------

let toastTimer;

function showToast(message) {
  const toast = document.getElementById("toast");

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2200);
}

// ---------------- BACKGROUND STARS ----------------

const stars = document.getElementById("stars");

for (let i = 0; i < 35; i++) {
  const star = document.createElement("span");

  star.textContent = "✦";
  star.style.position = "absolute";
  star.style.left = Math.random() * 100 + "%";
  star.style.top = Math.random() * 100 + "%";
  star.style.color = "#39ff88";
  star.style.opacity = Math.random() * 0.5;
  star.style.fontSize = (8 + Math.random() * 12) + "px";
  star.style.animation = `blink ${1 + Math.random() * 3}s infinite`;

  stars.appendChild(star);
}

// ---------------- EXTRA ANIMATION ----------------

const animationStyle = document.createElement("style");

animationStyle.textContent = `
  @keyframes scorePop {
    0% {
      opacity: 1;
      transform: translate(-50%, -50%) scale(.7);
    }
    100% {
      opacity: 0;
      transform: translate(-50%, -150%) scale(1.4);
    }
  }
`;

document.head.appendChild(animationStyle);