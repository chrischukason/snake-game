// Game Configuration
const GRID_SIZE = 20;
const CANVAS_SIZE = 400;
const CELL_SIZE = CANVAS_SIZE / GRID_SIZE;

// Level Configuration
const LEVELS = [
    { name: 'Easy', speed: 150, scoreThreshold: 0 },
    { name: 'Medium', speed: 100, scoreThreshold: 50 },
    { name: 'Hard', speed: 70, scoreThreshold: 100 },
    { name: 'Expert', speed: 50, scoreThreshold: 200 }
];

// Game State
let game = null;
let gameLoop = null;
let isPaused = false;

// DOM Elements
const startScreen = document.getElementById('startScreen');
const gameScreen = document.getElementById('gameScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const gameCanvas = document.getElementById('gameCanvas');
const ctx = gameCanvas.getContext('2d');
const currentScoreEl = document.getElementById('currentScore');
const currentLevelEl = document.getElementById('currentLevel');
const levelScoreEl = document.getElementById('levelScore');
const highScoreDisplay = document.getElementById('highScoreDisplay');
const finalScoreEl = document.getElementById('finalScore');
const finalLevelEl = document.getElementById('finalLevel');
const levelScoresEl = document.getElementById('levelScores');

// Initialize high score display
updateHighScoreDisplay();

// Event Listeners
document.querySelectorAll('.level-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const level = parseInt(btn.dataset.level);
        startGame(level);
    });
});

document.getElementById('restartBtn').addEventListener('click', () => {
    if (game) {
        startGame(game.startingLevel);
    }
});

document.getElementById('menuBtn').addEventListener('click', () => {
    showScreen('startScreen');
    if (gameLoop) {
        cancelAnimationFrame(gameLoop);
    }
});

document.getElementById('pauseBtn').addEventListener('click', () => {
    togglePause();
});

// Keyboard Controls
document.addEventListener('keydown', (e) => {
    if (!game || game.gameOver || isPaused) {
        if (e.key === ' ' || e.key === 'Enter') {
            if (game && game.gameOver) {
                startGame(game.startingLevel);
            } else if (isPaused) {
                togglePause();
            }
        }
        return;
    }

    const key = e.key.toLowerCase();
    const directions = {
        'arrowup': 'up',
        'arrowdown': 'down',
        'arrowleft': 'left',
        'arrowright': 'right',
        'w': 'up',
        's': 'down',
        'a': 'left',
        'd': 'right'
    };

    if (directions[key]) {
        game.changeDirection(directions[key]);
    }
});

// Game Classes
class Snake {
    constructor() {
        this.body = [
            { x: 10, y: 10 },
            { x: 9, y: 10 },
            { x: 8, y: 10 }
        ];
        this.direction = 'right';
        this.nextDirection = 'right';
    }

    move() {
        this.direction = this.nextDirection;
        const head = { ...this.body[0] };

        switch (this.direction) {
            case 'up':
                head.y--;
                break;
            case 'down':
                head.y++;
                break;
            case 'left':
                head.x--;
                break;
            case 'right':
                head.x++;
                break;
        }

        this.body.unshift(head);
    }

    grow() {
        // Don't remove tail when growing
    }

    shrink() {
        this.body.pop();
    }

    checkCollision() {
        const head = this.body[0];

        // Wall collision
        if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
            return true;
        }

        // Self collision
        for (let i = 1; i < this.body.length; i++) {
            if (head.x === this.body[i].x && head.y === this.body[i].y) {
                return true;
            }
        }

        return false;
    }

    changeDirection(newDirection) {
        const opposites = {
            'up': 'down',
            'down': 'up',
            'left': 'right',
            'right': 'left'
        };

        if (newDirection !== opposites[this.direction]) {
            this.nextDirection = newDirection;
        }
    }

    draw(ctx) {
        this.body.forEach((segment, index) => {
            ctx.fillStyle = index === 0 ? '#667eea' : '#764ba2';
            ctx.fillRect(
                segment.x * CELL_SIZE + 1,
                segment.y * CELL_SIZE + 1,
                CELL_SIZE - 2,
                CELL_SIZE - 2
            );
        });
    }
}

class Food {
    constructor() {
        this.position = this.generatePosition();
    }

    generatePosition() {
        return {
            x: Math.floor(Math.random() * GRID_SIZE),
            y: Math.floor(Math.random() * GRID_SIZE)
        };
    }

    respawn(snakeBody) {
        let newPosition;
        let isOnSnake = true;

        while (isOnSnake) {
            newPosition = this.generatePosition();
            isOnSnake = snakeBody.some(segment => 
                segment.x === newPosition.x && segment.y === newPosition.y
            );
        }

        this.position = newPosition;
    }

    draw(ctx) {
        ctx.fillStyle = '#ff6b6b';
        ctx.fillRect(
            this.position.x * CELL_SIZE + 2,
            this.position.y * CELL_SIZE + 2,
            CELL_SIZE - 4,
            CELL_SIZE - 4
        );
    }
}

class Game {
    constructor(startingLevel) {
        this.startingLevel = startingLevel;
        this.currentLevel = startingLevel - 1;
        this.score = 0;
        this.levelScores = {};
        this.snake = new Snake();
        this.food = new Food();
        this.gameOver = false;
        this.lastUpdate = 0;
        this.initializeLevelScores();
    }

    initializeLevelScores() {
        for (let i = 1; i <= LEVELS.length; i++) {
            this.levelScores[i] = 0;
        }
    }

    update() {
        if (this.gameOver || isPaused) return;

        const now = Date.now();
        const levelConfig = LEVELS[this.currentLevel];
        const speed = levelConfig.speed;

        if (now - this.lastUpdate < speed) {
            return;
        }

        this.lastUpdate = now;
        this.snake.move();

        // Check food collision
        const head = this.snake.body[0];
        if (head.x === this.food.position.x && head.y === this.food.position.y) {
            this.snake.grow();
            this.score++;
            this.levelScores[this.currentLevel + 1]++;
            this.food.respawn(this.snake.body);
            this.updateDisplay();

            // Check level progression
            this.checkLevelProgression();
        } else {
            this.snake.shrink();
        }

        // Check collision
        if (this.snake.checkCollision()) {
            this.endGame();
        }
    }

    checkLevelProgression() {
        const levelConfig = LEVELS[this.currentLevel];
        const nextLevel = this.currentLevel + 1;

        if (nextLevel < LEVELS.length && this.score >= LEVELS[nextLevel].scoreThreshold) {
            this.currentLevel = nextLevel;
            this.updateDisplay();
        }
    }

    changeDirection(direction) {
        this.snake.changeDirection(direction);
    }

    endGame() {
        this.gameOver = true;
        this.saveHighScore();
        this.showGameOver();
    }

    saveHighScore() {
        const highScore = localStorage.getItem('snakeHighScore') || 0;
        if (this.score > parseInt(highScore)) {
            localStorage.setItem('snakeHighScore', this.score.toString());
            updateHighScoreDisplay();
        }
    }

    showGameOver() {
        finalScoreEl.textContent = this.score;
        finalLevelEl.textContent = this.currentLevel + 1;

        // Display level scores
        levelScoresEl.innerHTML = '<h3>Score by Level:</h3>';
        for (let i = 1; i <= LEVELS.length; i++) {
            const levelScore = this.levelScores[i] || 0;
            const levelName = LEVELS[i - 1].name;
            const div = document.createElement('div');
            div.className = 'level-score-item';
            div.textContent = `Level ${i} (${levelName}): ${levelScore} points`;
            levelScoresEl.appendChild(div);
        }

        showScreen('gameOverScreen');
    }

    updateDisplay() {
        currentScoreEl.textContent = this.score;
        currentLevelEl.textContent = this.currentLevel + 1;
        levelScoreEl.textContent = this.levelScores[this.currentLevel + 1] || 0;
    }

    draw() {
        // Clear canvas
        ctx.fillStyle = '#f8f9fa';
        ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

        // Draw grid
        ctx.strokeStyle = '#e0e0e0';
        ctx.lineWidth = 1;
        for (let i = 0; i <= GRID_SIZE; i++) {
            ctx.beginPath();
            ctx.moveTo(i * CELL_SIZE, 0);
            ctx.lineTo(i * CELL_SIZE, CANVAS_SIZE);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i * CELL_SIZE);
            ctx.lineTo(CANVAS_SIZE, i * CELL_SIZE);
            ctx.stroke();
        }

        // Draw food and snake
        this.food.draw(ctx);
        this.snake.draw(ctx);

        // Draw pause overlay
        if (isPaused) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
            ctx.fillStyle = 'white';
            ctx.font = '30px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('PAUSED', CANVAS_SIZE / 2, CANVAS_SIZE / 2);
        }
    }
}

// Game Functions
function startGame(startingLevel) {
    game = new Game(startingLevel);
    isPaused = false;
    showScreen('gameScreen');
    game.updateDisplay();
    gameLoop = requestAnimationFrame(gameUpdate);
}

function gameUpdate() {
    if (game && !game.gameOver) {
        game.update();
        game.draw();
        gameLoop = requestAnimationFrame(gameUpdate);
    }
}

function togglePause() {
    if (!game || game.gameOver) return;
    
    isPaused = !isPaused;
    const pauseBtn = document.getElementById('pauseBtn');
    pauseBtn.textContent = isPaused ? 'Resume' : 'Pause';
    
    if (!isPaused) {
        game.lastUpdate = Date.now();
        gameLoop = requestAnimationFrame(gameUpdate);
    }
}

function showScreen(screenId) {
    startScreen.classList.add('hidden');
    gameScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    
    document.getElementById(screenId).classList.remove('hidden');
}

function updateHighScoreDisplay() {
    const highScore = localStorage.getItem('snakeHighScore') || 0;
    highScoreDisplay.textContent = highScore;
}

