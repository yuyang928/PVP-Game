
import Phaser from "phaser";
import { drawRock, drawRockFrame } from "./rock.js";
import { drawPaper } from "./paper.js";
import { drawScissors } from "./scissor.js";

const ARENA_WIDTH = 1000;
const ARENA_HEIGHT = 3000;
const SPEED = 220;

let selections = [];

export function startGame(chosenPlayers) {
    selections = chosenPlayers;
    let game;

    return new Promise((resolve, reject) => {
        const config = {
            type: Phaser.AUTO,
            width: window.innerWidth,
            height: window.innerHeight,
            backgroundColor: "#121923",
            parent: "game-container",
            scale: {
                mode: Phaser.Scale.RESIZE
            },
            scene: {
                create: function () {
                    try {
                        create.call(this);
                        resolve();
                    } catch (error) {
                        reject(error);
                    }
                },
                update: update
            }
        };

        game = new Phaser.Game(config);
    }).catch(error => {
        if (game) game.destroy(true);
        throw error;
    });
}

function createPlayer(scene, selection, x, y, id) {
    let character;

    if (selection.element === "rock") {
        character = drawRock(scene, x, y);
    } else if (selection.element === "paper") {
        character = drawPaper(scene, x, y);
    } else if (selection.element === "scissors") {
        character = drawScissors(scene, x, y);
    }

    if (!character) {
        throw new Error(selection.element + " drawing function did not return a character");
    }

    character.setPosition(x, y);

    let keys;

    if (selection.controls === "wasd") {
        keys = scene.input.keyboard.addKeys({
            up: "W",
            down: "S",
            left: "A",
            right: "D"
        });
    } else {
        keys = scene.input.keyboard.addKeys({
            up: "UP",
            down: "DOWN",
            left: "LEFT",
            right: "RIGHT"
        });
    }

    const label = scene.add.text(x, y - 85, "P" + id, {
        fontSize: "20px",
        color: id === 1 ? "#94c4ff" : "#f1a1a1"
    });

    label.setOrigin(0.5);
    label.setDepth(10);

    return {
        id: id,
        element: selection.element,
        graphics: character,
        keys: keys,
        label: label,
        runTime: 0,
        scaleX: character.scaleX,
        scaleY: character.scaleY,
        angle: character.angle
    };
}

function create() {
    const grid = this.add.graphics();

    grid.fillStyle(0x202b3a);
    grid.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    grid.lineStyle(1, 0x354659, 0.6);

    for (let x = 0; x <= ARENA_WIDTH; x += 100) {
        grid.lineBetween(x, 0, x, ARENA_HEIGHT);
    }

    for (let y = 0; y <= ARENA_HEIGHT; y += 100) {
        grid.lineBetween(0, y, ARENA_WIDTH, y);
    }

    grid.lineStyle(5, 0x8992a0);
    grid.strokeRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    this.player1 = createPlayer(this, selections[0], 300, 1500, 1);
    this.player2 = createPlayer(this, selections[1], 700, 1500, 2);

    this.players = [this.player1, this.player2];

    this.cameras.main.setBounds(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    updateCamera(this);
}

function animatePlayer(player, moving, delta) {
    const character = player.graphics;

    if (moving) {
        player.runTime += delta;
    } else {
        player.runTime = 0;
    }

    const wave = Math.sin(player.runTime * 0.015);

    if (player.element === "rock") {
        drawRockFrame(character, wave * 15);
    } else if (player.element === "paper") {
        character.setScale(player.scaleX * (1 + wave * 0.06), player.scaleY * (1 - wave * 0.06));
        character.setAngle(player.angle + wave * 5);
    } else if (player.element === "scissors") {
        character.setScale(player.scaleX, player.scaleY * (1 + wave * 0.04));
        character.setAngle(player.angle + wave * 10);
    }
}

function movePlayer(player, delta) {
    let dx = 0;
    let dy = 0;

    if (player.keys.right.isDown) dx += 1;
    if (player.keys.left.isDown) dx -= 1;
    if (player.keys.up.isDown) dy -= 1;
    if (player.keys.down.isDown) dy += 1;

    const character = player.graphics;
    const oldX = character.x;
    const oldY = character.y;

    if (dx !== 0 || dy !== 0) {
        const length = Math.sqrt(dx * dx + dy * dy);

        character.x += (dx / length) * SPEED * delta / 1000;
        character.y += (dy / length) * SPEED * delta / 1000;
    }

    character.x = Phaser.Math.Clamp(character.x, 80, ARENA_WIDTH - 80);
    character.y = Phaser.Math.Clamp(character.y, 80, ARENA_HEIGHT - 80);

    const moving = character.x !== oldX || character.y !== oldY;

    animatePlayer(player, moving, delta);

    player.label.setPosition(character.x, character.y - 85);
}

function updateCamera(scene) {
    const p1 = scene.player1.graphics;
    const p2 = scene.player2.graphics;
    const camera = scene.cameras.main;

    const centerX = (p1.x + p2.x) / 2;
    const centerY = (p1.y + p2.y) / 2;

    const distanceX = Math.abs(p1.x - p2.x);
    const distanceY = Math.abs(p1.y - p2.y);

    const baseZoom = Math.max(camera.width / ARENA_WIDTH, camera.height / ARENA_HEIGHT);

    const zoom = Math.min(baseZoom, camera.width / (distanceX + 220), camera.height / (distanceY + 220));

    camera.setZoom(zoom);
    camera.centerOn(centerX, centerY);
}

function update(time, delta) {
    if (!this.players) return;

    for (const player of this.players) {
        movePlayer(player, Math.min(delta, 50));
    }

    updateCamera(this);
}