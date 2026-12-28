
import { Player, Game } from "./game";
import type { Direction } from "./game";

export type BotDecision = {
    dx: number;
    dy: number;
    attack: Direction | null;
};

export class Bot extends Player {
    readonly isBot = true;

    constructor(id: string, x: number, y: number, element: "rock" | "paper" | "scissors") {
        super(element, id, x, y);
    }

    decide(game: Game): BotDecision {
        const noAction: BotDecision = {
            dx: 0,
            dy: 0,
            attack: null
        };

        if (game.state !== "on" || this.lives <= 0) {
            return noAction;
        }

        // Find the nearest living human player.
        const targets = game.players.filter(
            p => p.id !== this.id &&
                 p.lives > 0 &&
                 !("isBot" in p)
        );

        if (targets.length === 0) return noAction;

        let target = targets[0];
        let nearestDistance = Infinity;

        for (const player of targets) {
            const distance = Math.hypot(
                player.x - this.x,
                player.y - this.y
            );

            if (distance < nearestDistance) {
                nearestDistance = distance;
                target = player;
            }
        }

        const differenceX = target.x - this.x;
        const differenceY = target.y - this.y;

        // Attack if the target is within range and aligned.
        const attack = this.chooseAttack(target);

        // Choose a movement direction that gets closer
        // without moving into a box.
        const movement = this.chooseMovement(game, target);

        return {
            dx: movement.dx,
            dy: movement.dy,
            attack
        };
    }

    private chooseAttack(target: Player): Direction | null {
        if (Date.now() < this.attack_timer) return null;

        const dx = target.x - this.x;
        const dy = target.y - this.y;

        const horizontalAlignment =
            Math.abs(dy) < this.hitbox_height / 2 +
                           target.hitbox_height / 2 + 10;

        const verticalAlignment =
            Math.abs(dx) < this.hitbox_width / 2 +
                           target.hitbox_width / 2 + 10;

        const horizontalRange =
            this.hitbox_width / 2 +
            target.hitbox_width / 2 +
            100;

        const verticalRange =
            this.hitbox_height / 2 +
            target.hitbox_height / 2 +
            100;

        if (horizontalAlignment && Math.abs(dx) <= horizontalRange) {
            return dx >= 0 ? "+x" : "-x";
        }

        if (verticalAlignment && Math.abs(dy) <= verticalRange) {
            return dy >= 0 ? "+y" : "-y";
        }

        return null;
    }

    private chooseMovement(
        game: Game,
        target: Player
    ): { dx: number; dy: number } {

        const directions = [
            { dx: 1, dy: 0 },
            { dx: -1, dy: 0 },
            { dx: 0, dy: 1 },
            { dx: 0, dy: -1 },
            { dx: 1, dy: 1 },
            { dx: 1, dy: -1 },
            { dx: -1, dy: 1 },
            { dx: -1, dy: -1 }
        ];

        const STEP = 25;

        let bestDirection = { dx: 0, dy: 0 };
        let bestScore = Infinity;

        for (const direction of directions) {
            const length = Math.hypot(direction.dx, direction.dy);

            const dx = direction.dx / length * STEP;
            const dy = direction.dy / length * STEP;

            const nextX = this.x + dx;
            const nextY = this.y + dy;

            // Keep the predicted position inside the arena.
            if (
                nextX < this.hitbox_width / 2 ||
                nextX > 2400 - this.hitbox_width / 2 ||
                nextY < this.hitbox_height / 2 ||
                nextY > 3000 - this.hitbox_height / 2
            ) {
                continue;
            }

            const nextHitbox = {
                left: nextX - this.hitbox_width / 2,
                right: nextX + this.hitbox_width / 2,
                top: nextY - this.hitbox_height / 2,
                bottom: nextY + this.hitbox_height / 2
            };

            // Reject directions that collide with boxes.
            const hitsBox = game.boxes.some(box =>
                game.checkHitboxCollision(
                    nextHitbox,
                    box.get_hitbox()
                )
            );

            if (hitsBox) continue;

            // Prefer directions that reduce distance to the target.
            const distance = Math.hypot(
                target.x - nextX,
                target.y - nextY
            );

            if (distance < bestScore) {
                bestScore = distance;
                bestDirection = {
                    dx: direction.dx / length,
                    dy: direction.dy / length
                };
            }
        }

        return bestDirection;
    }
}
