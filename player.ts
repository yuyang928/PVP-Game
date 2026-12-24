type Elem = 'rock'|'paper'|'scissors';
type direction= '-y'|'+y'|'-x'|'+x';
type Hitbox = {
    left: number;
    right: number;
    top: number;
    bottom: number;
};

const dash_dist= 100;
const attack_range = 35;
const attack_cool= 2000;
const dash_cool= 1500;
const immune_dur= 1000;

const SCREEN_WIDTH=800;

class Player{
    id: number;
    x: number;
    y: number;
    hitbox_width: number;
    hitbox_height: number;
    lives: number;
    immune_timer: number=0;
    element: Elem;
    box: number;
//    key: boolean;
    attack_timer: number=0;
    dash_timer: number=0;


    constructor(ele: Elem, id: number, x: number, y: number){
        this.id= id;
        this.x= x;
        this.y= y;
        this.hitbox_height= 50;
        this.hitbox_width= 70;
        this.element= ele;
        this.lives=3;
        this.immune_timer= Date.now()+1000;
        this.box= -1;
 //       this.key= true;
    }
    add_life(){
        if (this.lives<5){
            this.lives+=1;
        }
    }
    attack(dir: direction) {
        if (Date.now() < this.attack_timer) {
            return null;
        }

        this.attack_timer = Date.now() + 2000; //hardcoded

        const range = 35;

        switch (dir) {
            case '+x':
                return [this.x, this.x + range, this.y-10, this.y+10];

            case '-x':
                return [this.x - range, this.x, this.y-10, this.y + 10];

            case '+y':
                return [this.x-10, this.x+10, this.y, this.y + range];

            case '-y':
                return [this.x-10, this.x+10, this.y - range, this.y];
        }
    }
    dash(dir: direction, delta_x: number=0, delta_y:number=0): boolean {
        if (Date.now() < this.dash_timer) {
            return false;
        }

        this.dash_timer = Date.now() + 1500; //hardcoded


        switch (dir) {
            case '+x':
                if (delta_x !=0){
                    this.x+= delta_x;
                }
                else{this.x += dash_dist;}
                break;

            case '-x':
                if (delta_x !=0){
                    this.x -= delta_x;
                }
                else{this.x -= dash_dist;}
                break;

            case '+y':
                if (delta_y!=0){
                    this.y += delta_y;
                }
                else{this.y += dash_dist;}
                break;

            case '-y':
                if (delta_y !=0){
                    this.y -= delta_y;
                }
                else{this.y -= dash_dist;}
                break;
        }

        // Keep player inside screen boundaries
        this.x = Math.max(35, Math.min(765, this.x)); //hardcoded
        this.y = Math.max(25, Math.min(475, this.y));
        return true;
    }
    get_hitbox(): Hitbox {
        return {
            left: this.x - this.hitbox_width/2,
            right: this.x + this.hitbox_width/2,
            top: this.y - this.hitbox_height/2,
            bottom: this.y + this.hitbox_height/2
        };
    }
    get immune(): boolean{
        return Date.now()<this.immune_timer;
    }
    take_damage(): boolean {
        if (this.immune) return false;
        this.lives --;
        this.immune_timer= Date.now() + 1000;
        return true;
    }
    get_hitbox_after(delta_x:number, delta_y:number): Hitbox{
        const nextX= this.x + delta_x;
        const nextY= this.y + delta_y;
        return {
            left: nextX- this.hitbox_width/2,
            right: nextX + this.hitbox_width/2,
            top: nextY - this.hitbox_height/2,
            bottom: nextY + this.hitbox_height/2
        }
    }
    get_swept_hitbox(delta_x: number, delta_y: number): Hitbox {
        const halfW = this.hitbox_width / 2;
        const halfH = this.hitbox_height / 2;

        return {
            left: Math.min(this.x, this.x + delta_x) - halfW,
            right: Math.max(this.x, this.x + delta_x) + halfW,
            top: Math.min(this.y, this.y + delta_y) - halfH,
            bottom: Math.max(this.y, this.y + delta_y) + halfH
        };
    }
}

type obj= 'empty'|'life'| Elem;
class Box{
    id: number;
    destroyed: boolean;
    x: number;
    y: number;
    hitbox_width: number;
    hitbox_height: number;
    content: obj;

    constructor(x: number, y: number, id: number, content: obj){
        this.id= id;
        this.x= x;
        this.y= y;
        this.hitbox_height= 60;
        this.hitbox_width=60;
        this.content= content;
        this.destroyed= false;
    }
    destroy(){
        this.destroyed=true;
    }
    open(){
        return this.content;
    }
    get_hitbox(): Hitbox{
        return {
            left: this.x - this.hitbox_width/2,
            right: this.x + this.hitbox_width/2,
            top: this.y - this.hitbox_height/2,
            bottom: this.y + this.hitbox_height/2
        };
    }

}

type GameState= 'on'|'over'|'paused'|'lobby';
export class Game{
    state: GameState;
    players: Player[];
    boxes: Box[];
    winner: Player | null;
    constructor(){
        this.state= 'lobby';
        this.players= [];
        this.boxes= [];
        this.winner=null;
    }
    addBox(id: number, content: obj, x: number, y: number) {
        let box = new Box(x, y, id, content);
        this.boxes.push(box);
    }
    removeDestroyedBoxes() {
        this.boxes = this.boxes.filter(box => !box.destroyed);
    }
    addPlayer(id: number, ele: Elem, x: number, y: number) {
        let player = new Player(ele, id, x, y);
        this.players.push(player);
    }
    remove_dead_players(){
        this.players = this.players.filter(player => player.lives>0);
        this.check_game_over();
    }
    start_game(){
        this.state= 'on';
    }
    game_ends(){
        this.state= 'over'
    }
    pause_game(){
        this.state= 'paused'
    }
    check_game_over(){
        if (this.players.length ==1){
            this.winner= this.players[0];
            this.state= 'over';
        }
        else if (this.players.length ==0){
            this.winner= null;
            this.state= 'over';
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

                if (this.checkCollision(p1, p2)) {
                    this.resolveTouch(p1, p2);
                }
            }
        }

        this.remove_dead_players();
    }

    resolveTouch(p1: Player, p2: Player){ 
        if (p1.element===p2.element){
            return;
        }

        if ( (p1.element=== 'paper' && p2.element=== 'rock')
            || (p1.element=== 'rock' && p2.element === 'scissors')
        || (p1.element=== 'scissors' && p2.element=== 'paper') ){
            if (p2.take_damage()){
                this.remove_dead_players();
            }
        }
        else{
            if (p1.take_damage()) {
                this.remove_dead_players();
            }
        }
    }
    check_attack(p: Player, d: direction) {
        const range = p.attack(d);

        if (range === null) return;
        const attackbox: Hitbox = {
            left: range[0],
            right: range[1],
            top: range[2],
            bottom: range[3]
        };

        for (const other of [...this.players]) {
            if (p.id === other.id) continue;
            if (this.checkHitboxCollision(attackbox, other.get_hitbox())){
                this.resolveAttack(p, other);
            }
        }
        for (const box of this.boxes) {
            if (this.checkHitboxCollision(attackbox, box.get_hitbox())){
                box.destroy();
            }
        }
        this.removeDestroyedBoxes();
    }
    resolveAttack(p1: Player, p2: Player){
        if ( (p2.element=== 'paper' && p1.element=== 'rock')
            || (p2.element=== 'rock' && p1.element === 'scissors')
        || (p2.element=== 'scissors' && p1.element=== 'paper') ){
            return;
        }
        else if(p2.take_damage()){
            this.remove_dead_players();
        }
    }
    dash_player(p: Player, d:direction){
        const startX= p.x;
        const startY= p.y;
        let delta_x=0;
        let delta_y=0; 
        if (d === '+x'){
            delta_x= dash_dist;
            delta_y= 0;
        }
        else if (d === '-x'){
            delta_x= -1* dash_dist;
            delta_y= 0;
        }
        else if ( d=== '+y'){
            delta_x= 0;
            delta_y= dash_dist;
        }
        else{
            delta_x= 0;
            delta_y= -1* dash_dist;
        }
        for (const q of this.players){
            if (this.checkHitboxCollision(p.get_swept_hitbox(delta_x, delta_y), q.get_hitbox())){
                if (q.id === p.id){
                    continue;
                }
                this.resolveTouch(p,q);
                delta_x= q.x - 2* q.hitbox_width;
                delta_y= q.y - 2* q.hitbox_height;
            }
        }
        if (!p.dash(d, delta_x, delta_y)) return;
        for (let b of this.get_crossed_box(p,startX, startY, p.x, p.y)){
            if (this.checkHitboxCollision(p.get_swept_hitbox(delta_x, delta_y), b.get_hitbox())){
                this.obtain_box_content(p, b);
            }
        }

    }
    get_crossed_box(p: Player, startX: number, startY: number, endX:number, endY:number): Box[]{
        const halfW= p.hitbox_width/2;
        const halfH= p.hitbox_height/2;
        let dashbox: Hitbox= {
            left: Math.min(startX, endX)- halfW,
            right: Math.max(startX, endX) + halfW,
            top: Math.min(startY, endY) - halfH,
            bottom: Math.max(endY, startY)+halfH
        };
        let crossed_box: Box[] = [];
        for (const b of this.boxes){
            if (this.checkHitboxCollision(dashbox, b.get_hitbox())){
                crossed_box.push(b);
            }
        }
        if (startY === endY){
            crossed_box.sort((a,b)=> {
                return (a.x - b.x)*Math.sign(endX - startX);});
        }
        else if(startX === endX){
            crossed_box.sort((a,b)=> {
                return (a.y - b.y)*Math.sign(endY - startY);});            
        }
        return crossed_box;
    }

    obtain_box_content(p: Player, b:Box){
        if (b.content === 'empty'){
            return;
        }
        if (b.content === 'life'){
            if (p.lives<5){
                p.lives+=1;
                b.content='empty';
                return;
            }
            else{
                return;
            }
        }
        const temp= p.element;
        p.element= b.content;
        b.content= temp;
    }
}