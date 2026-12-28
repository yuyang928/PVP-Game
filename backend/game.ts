
export type Elem = 'rock' | 'paper' | 'scissors';
export type Direction = '-y' | '+y' | '-x' | '+x';
type Obj = 'empty' | 'life' | Elem;

type Hitbox = {
    left: number;
    right: number;
    top: number;
    bottom: number;
};

export const ARENA_WIDTH = 2400;
export const ARENA_HEIGHT = 3000;

const DASH_DIST = 100;
const ATTACK_RANGE = 100;
const ATTACK_COOL = 2000;
const DASH_COOL = 1500;
const IMMUNE_DUR = 1000;

export class Player {
    id: string;
    x: number;
    y: number;
    hitbox_width = 70;
    hitbox_height = 50;
    lives = 3;
    immune_timer = 0;
    element: Elem;
    attack_timer = 0;
    dash_timer = 0;

    constructor(ele: Elem, id: string, x: number, y: number) {
        this.id = id;
        this.x = x;
        this.y = y;
        this.element = ele;
        this.immune_timer = Date.now() + IMMUNE_DUR;
    }

    add_life() {
        if (this.lives < 5) this.lives++;
    }

    get immune(): boolean {
        return Date.now() < this.immune_timer;
    }

    take_damage(): boolean {
        if (this.immune || this.lives <= 0) return false;

        this.lives--;
        this.immune_timer = Date.now() + IMMUNE_DUR;
        return true;
    }

    move(dx: number, dy: number) {
        this.x += dx;
        this.y += dy;

        this.x = Math.max(
            this.hitbox_width / 2,
            Math.min(ARENA_WIDTH - this.hitbox_width / 2, this.x)
        );

        this.y = Math.max(
            this.hitbox_height / 2,
            Math.min(ARENA_HEIGHT - this.hitbox_height / 2, this.y)
        );
    }

    attack(dir: Direction): Hitbox | null {
        if (Date.now() < this.attack_timer) return null;

        this.attack_timer = Date.now() + ATTACK_COOL;

        const halfW = this.hitbox_width / 2;
        const halfH = this.hitbox_height / 2;

        switch (dir) {
            case '+x':
                return {
                    left: this.x + halfW,
                    right: this.x + halfW + ATTACK_RANGE,
                    top: this.y - 10,
                    bottom: this.y + 10
                };
            case '-x':
                return {
                    left: this.x - halfW - ATTACK_RANGE,
                    right: this.x - halfW,
                    top: this.y - 10,
                    bottom: this.y + 10
                };
            case '+y':
                return {
                    left: this.x - 10,
                    right: this.x + 10,
                    top: this.y + halfH,
                    bottom: this.y + halfH + ATTACK_RANGE
                };
            case '-y':
                return {
                    left: this.x - 10,
                    right: this.x + 10,
                    top: this.y - halfH - ATTACK_RANGE,
                    bottom: this.y - halfH
                };
        }
    }

    dash(dx: number, dy: number): boolean {
        if (Date.now() < this.dash_timer || this.lives <= 0) {
            return false;
        }

        this.dash_timer = Date.now() + DASH_COOL;
        this.move(dx, dy);
        return true;
    }

    get_hitbox(): Hitbox {
        return {
            left: this.x - this.hitbox_width / 2,
            right: this.x + this.hitbox_width / 2,
            top: this.y - this.hitbox_height / 2,
            bottom: this.y + this.hitbox_height / 2
        };
    }

    get_swept_hitbox(dx: number, dy: number): Hitbox {
        const halfW = this.hitbox_width / 2;
        const halfH = this.hitbox_height / 2;

        return {
            left: Math.min(this.x, this.x + dx) - halfW,
            right: Math.max(this.x, this.x + dx) + halfW,
            top: Math.min(this.y, this.y + dy) - halfH,
            bottom: Math.max(this.y, this.y + dy) + halfH
        };
    }
}

export class Box {
    id: number;
    destroyed = false;
    x: number;
    y: number;
    hitbox_width = 60;
    hitbox_height = 60;
    content: Obj;

    constructor(x: number, y: number, id: number, content: Obj) {
        this.id = id;
        this.x = x;
        this.y = y;
        this.content = content;
    }

    destroy() {
        this.destroyed = true;
    }

    get_hitbox(): Hitbox {
        return {
            left: this.x - this.hitbox_width / 2,
            right: this.x + this.hitbox_width / 2,
            top: this.y - this.hitbox_height / 2,
            bottom: this.y + this.hitbox_height / 2
        };
    }
}

export type GameState = 'on' | 'over' | 'paused' | 'lobby';

export class Game {
    state: GameState = 'lobby';
    players: Player[] = [];
    boxes: Box[] = [];
    winner: Player | null = null;

    addPlayer(id: string, ele: Elem, x: number, y: number) {
        const player = new Player(ele, id, x, y);
        this.players.push(player);
        return player;
    }

    addBox(id: number, content: Obj, x: number, y: number) {
        const box = new Box(x, y, id, content);
        this.boxes.push(box);
        return box;
    }

    start_game() {
        this.state = 'on';
    }

    pause_game() {
        this.state = 'paused';
    }

    game_ends() {
        this.state = 'over';
    }

    move_player(p: Player, dx: number, dy: number) {
        if (this.state !== 'on' || p.lives <= 0) return;

        const oldX= p.x;
        const oldY= p.y;

        p.move(dx, dy);

        for (const q of this.players){
            if (q.id === p.id || q.lives <=0 || p.lives <=0) continue;

            if (this.checkHitboxCollision(p.get_hitbox(), q.get_hitbox())){
                this.resolveTouch(p,q);
                p.x= oldX;
                p.y = oldY;
                return;
            }
        }
        for (const b of this.boxes){
            if (this.checkHitboxCollision(p.get_hitbox(), b.get_hitbox())){
                p.x= oldX;
                p.y= oldY;
                return;
            }
        }
    }

    remove_dead_players() {
        const previousCount = this.players.length;
        this.players = this.players.filter(p => p.lives > 0);

        if (this.players.length < previousCount) {
            this.check_game_over();
        }
    }

    removeDestroyedBoxes() {
        this.boxes = this.boxes.filter(b => !b.destroyed);
    }

    check_game_over() {
        if (this.players.length <= 1) {
            this.winner = this.players[0] ?? null;
            this.state = 'over';
        }
    }

    checkHitboxCollision(a: Hitbox, b: Hitbox): boolean {
        return (
            a.left < b.right &&
            a.right > b.left &&
            a.top < b.bottom &&
            a.bottom > b.top
        );
    }

    checkCollision(a: Player | Box, b: Player | Box): boolean {
        return this.checkHitboxCollision(a.get_hitbox(), b.get_hitbox());
    }

    check_player_collisions() {
        for (let i = 0; i < this.players.length; i++) {
            for (let j = i + 1; j < this.players.length; j++) {
                const p1 = this.players[i];
                const p2 = this.players[j];

                if (p1.lives <= 0 || p2.lives <= 0) continue;

                if (this.checkCollision(p1, p2)) {
                    this.resolveTouch(p1, p2);
                }
            }
        }

        this.remove_dead_players();
    }

    resolveTouch(p1: Player, p2: Player) {
        if (p1.lives <= 0 || p2.lives <= 0) return;
        if (p1.element === p2.element) return;

        if (
            (p1.element === 'paper' && p2.element === 'rock') ||
            (p1.element === 'rock' && p2.element === 'scissors') ||
            (p1.element === 'scissors' && p2.element === 'paper')
        ) {
            p2.take_damage();
        } else {
            p1.take_damage();
        }
    }

    check_attack(p: Player, dir: Direction) {
        if (this.state !== 'on') return;

        const attackbox = p.attack(dir);
        if (!attackbox) return;

        for (const other of [...this.players]) {
            if (p.id === other.id || other.lives <= 0) continue;

            if (this.checkHitboxCollision(attackbox, other.get_hitbox())) {
                this.resolveAttack(p, other);
            }
        }

        for (const box of this.boxes) {
            if (this.checkHitboxCollision(attackbox, box.get_hitbox())) {
                box.destroy();
            }
        }

        this.removeDestroyedBoxes();
        this.remove_dead_players();
    }

    resolveAttack(p1: Player, p2: Player) {
        if (p1.lives <= 0 || p2.lives <= 0) return;

        if (
            (p2.element === 'paper' && p1.element === 'rock') ||
            (p2.element === 'rock' && p1.element === 'scissors') ||
            (p2.element === 'scissors' && p1.element === 'paper')
        ) {
            return;
        }

        p2.take_damage();
    }


    dash_player(p: Player, dir: Direction) {
        if (this.state !== 'on' || p.lives <= 0) return;
        if (Date.now() < p.dash_timer) return;

    // Find the boxes that form a consecutive chain in this direction.
        const chain = this.get_dash_box_chain(p, dir);

    // If there are no boxes, use the normal dash distance.
        const distance = chain.distance;

        let dx = 0;
        let dy = 0;

    switch (dir) {
        case '+x': dx = distance; break;
        case '-x': dx = -distance; break;
        case '+y': dy = distance; break;
        case '-y': dy = -distance; break;
    }

    // Calculate the final position.
        const targetX = p.x + dx;
        const targetY = p.y + dy;

    // Do not allow a dash that cannot finish inside the arena.
        if (
            targetX < p.hitbox_width / 2 ||
            targetX > ARENA_WIDTH - p.hitbox_width / 2 ||
            targetY < p.hitbox_height / 2 ||
            targetY > ARENA_HEIGHT - p.hitbox_height / 2
        ) {
            return;
        }

    // Check player collisions along the entire dash path.
        const swept = p.get_swept_hitbox(dx, dy);

        for (const other of [...this.players]) {
            if (p.id === other.id || other.lives <= 0) continue;

            if (this.checkHitboxCollision(swept, other.get_hitbox())) {
                this.resolveTouch(p, other);
            }

            if (p.lives <= 0) break;
        }

        this.remove_dead_players();
        if (p.lives <= 0) return;

    // Execute the dash.
        if (!p.dash(dx, dy)) return;

    // Swap elements with every box in the chain, in order.
        for (const box of chain.boxes) {
            this.obtain_box_content(p, box);
        }
    }


    push_out_of_box(p: Player, b: Box, dir: Direction){
        const halfW= p.hitbox_width /2;
        const halfH = p.hitbox_height/2;

        switch(dir){
            case '+x':
                p.x = b.x + b.hitbox_width/2 + halfW;
                break;
            case '-x':
                p.x = b.x - b.hitbox_width/2 - halfW;
                break;
            case '+y':
                p.y = b.y + b.hitbox_height/2 + halfH;
                break;
            case '-y':
                p.y = b.y - b. hitbox_height/2 - halfH;
                break;
        }
    }
    //deal with this later
    push_out_of_boxes(p: Player) {
        let iterations = 0;
        const MAX_ITERATIONS = 100;

        while (iterations < MAX_ITERATIONS) {
            let collisionFound = false;

            for (const b of this.boxes) {
                if (!this.checkCollision(p, b)) continue;

                collisionFound = true;

                const overlapX =
                    Math.min(
                        p.x + p.hitbox_width / 2,
                        b.x + b.hitbox_width / 2
                    ) -
                    Math.max(
                        p.x - p.hitbox_width / 2,
                        b.x - b.hitbox_width / 2
                    );

                const overlapY =
                    Math.min(
                        p.y + p.hitbox_height / 2,
                        b.y + b.hitbox_height / 2
                    ) -
                    Math.max(
                        p.y - p.hitbox_height / 2,
                        b.y - b.hitbox_height / 2
                    );

                if (overlapX < overlapY) {
                   if (p.x < b.x) {
                        p.x -= overlapX;
                    } else {
                        p.x += overlapX;
                    }
                } else {
                    if (p.y < b.y) {
                        p.y -= overlapY;
                    } else {
                        p.y += overlapY;
                    }
                }

                p.x = Math.max(
                    p.hitbox_width / 2,
                    Math.min(ARENA_WIDTH - p.hitbox_width / 2, p.x)
                );

                p.y = Math.max(
                    p.hitbox_height / 2,
                    Math.min(ARENA_HEIGHT - p.hitbox_height / 2, p.y)
                );
            }

            if (!collisionFound) return;

            iterations++;
        }

        if (this.boxes.some(b => this.checkCollision(p, b))) {
            throw new Error('Could not push player ${p.id} out of boxes');
        }
    }

    get_crossed_box(
        p: Player,
        startX: number,
        startY: number,
        endX: number,
        endY: number
    ): Box[] {
        const halfW = p.hitbox_width / 2;
        const halfH = p.hitbox_height / 2;

        const dashbox: Hitbox = {
            left: Math.min(startX, endX) - halfW,
            right: Math.max(startX, endX) + halfW,
            top: Math.min(startY, endY) - halfH,
            bottom: Math.max(startY, endY) + halfH
        };

        const crossed = this.boxes.filter(box =>
            this.checkHitboxCollision(dashbox, box.get_hitbox())
        );

        if (startY === endY) {
            crossed.sort((a, b) =>
                (a.x - b.x) * Math.sign(endX - startX)
            );
        } else if (startX === endX) {
            crossed.sort((a, b) =>
                (a.y - b.y) * Math.sign(endY - startY)
            );
        }

        return crossed;
    }

    
    get_dash_box_chain(
        p: Player,
        dir: Direction
    ): { boxes: Box[]; distance: number } {

        const horizontal = dir === '+x' || dir === '-x';
        const sign = (dir === '+x' || dir === '+y') ? 1 : -1;

    // Dimensions along and perpendicular to the dash direction.
        const halfAlong = horizontal
            ? p.hitbox_width / 2
            : p.hitbox_height / 2;

        const halfAcross = horizontal
            ? p.hitbox_height / 2
            : p.hitbox_width / 2;

        const startCenter = horizontal ? p.x : p.y;
        const startLead = startCenter + sign * halfAlong;

        const candidates = this.boxes
            .map(box => {
                const boxAlong = horizontal ? box.x : box.y;
                const boxAcross = horizontal ? box.y : box.x;

                const boxHalfAlong = horizontal
                    ? box.hitbox_width / 2
                    : box.hitbox_height / 2;

                const boxHalfAcross = horizontal
                    ? box.hitbox_height / 2
                    : box.hitbox_width / 2;

            // Distance from the player's leading edge
            // to the near edge of this box.
                const nearDistance =
                    sign * (boxAlong - startLead) - boxHalfAlong;

                const farDistance =
                    nearDistance + boxHalfAlong * 2;

            // Does the box overlap the player's dash lane?
                const overlapsLane =
                    Math.abs(boxAcross - (horizontal ? p.y : p.x))
                    < halfAcross + boxHalfAcross;

                return {
                    box,
                    nearDistance,
                    farDistance,
                    acrossDistance: Math.abs(
                        boxAcross - (horizontal ? p.y : p.x)
                    ),
                    overlapsLane
                };
            })
            .filter(item =>
                item.overlapsLane && item.farDistance > 0
            )
            .sort((a, b) =>
                a.nearDistance - b.nearDistance ||
                a.acrossDistance - b.acrossDistance
            );

    // Find the first box within the normal dash distance.
        const firstBox = candidates.find(
            item => item.nearDistance <= DASH_DIST
        );

    // No box encountered: normal 100-pixel dash.
        if (!firstBox) {
            return {
                boxes: [],
                distance: DASH_DIST
            };
        }

        const crossedBoxes: Box[] = [firstBox.box];

    // The farthest edge reached by the current box chain.
        let chainEnd = firstBox.farDistance;

    // Follow boxes that touch or overlap the current chain.
        for (const candidate of candidates) {
            if (candidate.box === firstBox.box) continue;

            if (candidate.nearDistance > chainEnd) break;

            crossedBoxes.push(candidate.box);

            chainEnd = Math.max(
                chainEnd,
                candidate.farDistance
            );
        }
        return {
            boxes: crossedBoxes,
            distance: chainEnd + 2 * halfAlong
        };
    }


    obtain_box_content(p: Player, box: Box) {
        if (box.content === 'empty') return;

        if (box.content === 'life') {
            if (p.lives < 5) {
                p.add_life();
                box.content = 'empty';
            }
            return;
        }

        const oldElement = p.element;
        p.element = box.content;
        box.content = oldElement;
    }
}
