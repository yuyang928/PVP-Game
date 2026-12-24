
import Phaser from "phaser";

import { drawRock, drawRockFrame } from "./rock.js";
import { drawPaper } from "./paper.js";
import { drawScissors } from "./scissor.js";

import { Game, ARENA_WIDTH, ARENA_HEIGHT } from "./game.ts";
import type { Player, Box, Elem, Direction } from "./game.ts";

const SPEED = 220;

type Selection = {
    element: Elem;
    controls: "wasd" | "arrows";
};

type VisualPlayer = {
    id: number;
    element: Elem;
    graphics: any;
    label: Phaser.GameObjects.Text;
    keys: any;
    attackKey: Phaser.Input.Keyboard.Key;
    dashKey: Phaser.Input.Keyboard.Key;
    facing: Direction;
    runTime: number;
    scaleX: number;
    scaleY: number;
    angle: number;
};

class ArenaScene extends Phaser.Scene {
    logic = new Game();
    onGameReady?: () => void;
    onGameError?: (error: unknown) => void; 

    visualPlayers: VisualPlayer[] = [];
    boxVisuals = new Map<number, Phaser.GameObjects.Container>();

    constructor() {
        super("Arena");
    }

    create() {
    try {
        this.createGame();
    } catch (error) {
        this.onGameError?.(error);
    }
}

createGame() {
    this.createArena();

    this.logic.addPlayer(1, selections[0].element, 300, 1500);
    this.logic.addPlayer(2, selections[1].element, 700, 1500);

    this.visualPlayers = this.logic.players.map((player: Player, index: number) => {
        return this.createPlayer(player, selections[index]);
    });

    this.logic.addBox(1, "rock", 450, 1300);
    this.logic.addBox(2, "paper", 550, 1700);
    this.logic.addBox(3, "life", 300, 1900);
    this.logic.addBox(4, "scissors", 700, 1200);
    this.logic.addBox(5, "empty", 500, 2100);

    this.syncBoxes();

    this.cameras.main.setBounds(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    this.logic.start_game();
    this.updateCamera();
    this.onGameReady?.();
}



    createArena() {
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
    }

    createCharacter(element: Elem, x: number, y: number): any {
        if (element === "rock") return drawRock(this, x, y);
        if (element === "paper") return drawPaper(this, x, y);
        return drawScissors(this, x, y);
    }

    createPlayer(player: Player, selection: Selection): VisualPlayer {
        const character = this.createCharacter(
            player.element,
            player.x,
            player.y
        );

        if (!character) {
            throw new Error(
                selection.element + " drawing function did not return a character"
            );
        }

        character.setPosition(player.x, player.y);

        let keys;

        if (selection.controls === "wasd") {
            keys = this.input.keyboard!.addKeys({
                up: "W",
                down: "S",
                left: "A",
                right: "D"
            });
        } else {
            keys = this.input.keyboard!.addKeys({
                up: "UP",
                down: "DOWN",
                left: "LEFT",
                right: "RIGHT"
            });
        }

        const attackKey = this.input.keyboard!.addKey(
            selection.controls === "wasd" ? "F" : "FORWARD_SLASH"
        );

        const dashKey = this.input.keyboard!.addKey(
            selection.controls === "wasd" ? "SPACE" : "ENTER"
        );

        const label = this.add.text(
            player.x,
            player.y - 85,
            "P" + player.id + " | Lives: " + player.lives,
            {
                fontSize: "20px",
                color: player.id === 1 ? "#94c4ff" : "#f1a1a1"
            }
        );

        label.setOrigin(0.5);
        label.setDepth(10);

        return {
            id: player.id,
            element: player.element,
            graphics: character,
            label,
            keys,
            attackKey,
            dashKey,
            facing: "-y",
            runTime: 0,
            scaleX: character.scaleX,
            scaleY: character.scaleY,
            angle: character.angle
        };
    }

    getLogicPlayer(id: number): Player | undefined {
        return this.logic.players.find((p: Player) => p.id === id);
    }

    getDirection(dx: number, dy: number): Direction | null {
        if (dx > 0) return "+x";
        if (dx < 0) return "-x";
        if (dy > 0) return "+y";
        if (dy < 0) return "-y";
        return null;
    }

    handleInput(visual: VisualPlayer, delta: number) {
        const player = this.getLogicPlayer(visual.id);

        if (!player || this.logic.state !== "on") return;

        let dx = 0;
        let dy = 0;

        if (visual.keys.right.isDown) dx++;
        if (visual.keys.left.isDown) dx--;
        if (visual.keys.up.isDown) dy--;
        if (visual.keys.down.isDown) dy++;

        if (dx !== 0 || dy !== 0) {
            const length = Math.sqrt(dx * dx + dy * dy);

            dx = dx / length;
            dy = dy / length;

            const direction = this.getDirection(dx, dy);
            if (direction) visual.facing = direction;

            this.logic.move_player(
                player,
                dx * SPEED * delta / 1000,
                dy * SPEED * delta / 1000
            );
        }

        // Attack in the direction the player is facing.
        if (Phaser.Input.Keyboard.JustDown(visual.attackKey)) {
            this.logic.check_attack(player, visual.facing);
        }

        // Dash in the direction the player is facing.
        if (Phaser.Input.Keyboard.JustDown(visual.dashKey)) {
            this.logic.dash_player(player, visual.facing);
        }
    }

    animatePlayer(visual: VisualPlayer, moving: boolean, delta: number) {
        const character = visual.graphics;

        if (moving) {
            visual.runTime += delta;
        } else {
            visual.runTime = 0;
        }

        const wave = Math.sin(visual.runTime * 0.015);

        if (visual.element === "rock") {
            drawRockFrame(character, wave * 15);
        } else if (visual.element === "paper") {
            character.setScale(
                visual.scaleX * (1 + wave * 0.06),
                visual.scaleY * (1 - wave * 0.06)
            );

            character.setAngle(visual.angle + wave * 5);
        } else {
            character.setScale(
                visual.scaleX,
                visual.scaleY * (1 + wave * 0.04)
            );

            character.setAngle(visual.angle + wave * 10);
        }
    }

    syncPlayers(delta: number) {
        for (const visual of this.visualPlayers) {
            const player = this.getLogicPlayer(visual.id);

            // A dead player has been removed from the game.
            if (!player) {
                visual.graphics.destroy();
                visual.label.destroy();
                continue;
            }

            // If a box changes the player's element, replace the character.
            if (visual.element !== player.element) {
                visual.graphics.destroy();

                visual.element = player.element;
                visual.graphics = this.createCharacter(
                    player.element,
                    player.x,
                    player.y
                );

                visual.scaleX = visual.graphics.scaleX;
                visual.scaleY = visual.graphics.scaleY;
                visual.angle = visual.graphics.angle;
            }

            visual.graphics.setPosition(player.x, player.y);

            const moving =
                visual.keys.up.isDown ||
                visual.keys.down.isDown ||
                visual.keys.left.isDown ||
                visual.keys.right.isDown;

            this.animatePlayer(visual, moving, delta);

            visual.label.setPosition(player.x, player.y - 85);
            visual.label.setText(
                "P" + player.id + " | Lives: " + player.lives
            );

            // Show when temporary immunity is active.
            visual.graphics.setAlpha(player.immune ? 0.5 : 1);
        }

        this.visualPlayers = this.visualPlayers.filter(visual =>
            this.getLogicPlayer(visual.id) !== undefined
        );
    }

    syncBoxes() {
        const existingIds = new Set(
            this.logic.boxes.map((box:Box) => box.id)
        );

        // Remove visuals for boxes that no longer exist.
        for (const [id, container] of this.boxVisuals) {
            if (!existingIds.has(id)) {
                container.destroy(true);
                this.boxVisuals.delete(id);
            }
        }

        // Create visuals for new boxes.
        for (const box of this.logic.boxes) {
            if (this.boxVisuals.has(box.id)) continue;

            const container = this.createBox(box);
            this.boxVisuals.set(box.id, container);
        }
    }

    createBox(box: Box): Phaser.GameObjects.Container {
        const container = this.add.container(box.x, box.y);

        const rectangle = this.add.rectangle(
            0, 0, 60, 60, 0x687789
        );

        rectangle.setStrokeStyle(3, 0xffffff);

        const text = this.add.text(
            0, 0, this.getBoxLabel(box),
            {
                fontSize: "18px",
                color: "#ffffff",
                align: "center"
            }
        );

        text.setOrigin(0.5);

        container.add([rectangle, text]);
        container.setDepth(2);

        return container;
    }

    getBoxLabel(box: Box): string {
        if (box.content === "empty") return "?";
        if (box.content === "life") return "+1";

        return box.content.toUpperCase();
    }

    updateCamera() {
        if (this.visualPlayers.length === 0) return;

        const active = this.visualPlayers
            .map(v => this.getLogicPlayer(v.id))
            .filter((p): p is Player => p !== undefined);

        if (active.length === 0) return;

        const centerX = active.reduce((sum, p) => sum + p.x, 0) / active.length;
        const centerY = active.reduce((sum, p) => sum + p.y, 0) / active.length;

        const minX = Math.min(...active.map(p => p.x));
        const maxX = Math.max(...active.map(p => p.x));
        const minY = Math.min(...active.map(p => p.y));
        const maxY = Math.max(...active.map(p => p.y));

        const distanceX = maxX - minX;
        const distanceY = maxY - minY;

        const camera = this.cameras.main;

        const zoomX = camera.width / (distanceX + 500);
        const zoomY = camera.height / (distanceY + 400);

        const zoom = Math.min(1, zoomX, zoomY);

        camera.setZoom(zoom);
        camera.centerOn(centerX, centerY);
    }

    showGameOver() {
        const winner = this.logic.winner;

        const message = winner
            ? "Player " + winner.id + " wins!"
            : "Draw!";

        const text = this.add.text(
            this.cameras.main.centerX,
            this.cameras.main.centerY,
            message,
            {
                fontSize: "48px",
                color: "#ffffff",
                backgroundColor: "#202b3a",
                padding: { x: 20, y: 15 }
            }
        );

        text.setOrigin(0.5);
        text.setScrollFactor(0);
        text.setDepth(100);
    }

    update(time: number, delta: number) {
        if (this.logic.state === "over") {
            this.showGameOver();
        }

        if (this.logic.state !== "on") return;

        const safeDelta = Math.min(delta, 50);

        for (const visual of this.visualPlayers) {
            this.handleInput(visual, safeDelta);
        }

        this.syncPlayers(safeDelta);
        this.syncBoxes();
        this.updateCamera();
    }
}

let selections: Selection[] = [];

export function startGame(chosenPlayers: Selection[]): Promise<Phaser.Game> {
    if (chosenPlayers.length !== 2) {
        return Promise.reject(new Error("Exactly two players are required."));
    }

    selections = chosenPlayers;
    let game: Phaser.Game | undefined;

    return new Promise<Phaser.Game>((resolve, reject) => {
        const scene = new ArenaScene();

        scene.onGameReady = () => resolve(scene.game);
        scene.onGameError = error => reject(error);

        const config: Phaser.Types.Core.GameConfig = {
            type: Phaser.AUTO,
            width: window.innerWidth,
            height: window.innerHeight,
            backgroundColor: "#121923",
            parent: "game-container",
            scale: {
                mode: Phaser.Scale.RESIZE
            },
            scene: [scene]
        };

        game = new Phaser.Game(config);
    }).catch(error => {
        if (game) game.destroy(true);
        throw error;
    });
}
