type Elem = 'rock'|'paper'|'scissors';
type direction= '-y'|'+y'|'-x'|'+x';

class Player{
    id: number;
    x: number;
    y: number;
    hitbox_width: number;
    hitbox_height: number;
    lives: number;
    immune: boolean;
    immune_timer: number=0;
    element: Elem;
    box: number;
    key: boolean;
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
        this.immune= true;
        this.immune_timer= Date.now()+1000;
        this.box= -1;
        this.key= true;
    }
    add_life(){
        if (this.lives<5){
            this.lives+=1;
        }
    }
    lose_life(){
        this.lives-=1;
    }
    attack(dir: direction) {
        if (Date.now() < this.attack_timer) {
            return null;
        }

        this.attack_timer = Date.now() + 1000;

        const range = 35;

        switch (dir) {
            case '+x':
                return [this.x, this.x + range, this.y];

            case '-x':
                return [this.x - range, this.x, this.y];

            case '+y':
                return [this.x, this.x, this.y, this.y + range];

            case '-y':
                return [this.x, this.x, this.y - range, this.y];
        }
    }
    dash(dir: direction) {
        if (Date.now() < this.dash_timer) {
            return;
        }

        this.dash_timer = Date.now() + 1000;

        const distance = 100;

        switch (dir) {
            case '+x':
                this.x += distance;
                break;

            case '-x':
                this.x -= distance;
                break;

            case '+y':
                this.y += distance;
                break;

            case '-y':
                this.y -= distance;
                break;
        }

        // Keep player inside screen boundaries
        this.x = Math.max(0, Math.min(800, this.x));
        this.y = Math.max(0, Math.min(500, this.y));
    }
    get_hitbox() {
        return {
            left: this.x - this.hitbox_width/2,
            right: this.x + this.hitbox_width/2,
            top: this.y - this.hitbox_height/2,
            down: this.y + this.hitbox_height/2
        };
    }
}

type obj= 'empty'|'life'| Elem;
class Box{
    id: number;
    destroyed: boolean;
    x: number;
    y: number;
    content: obj;

    constructor(x: number, y: number, id: number, content: obj){
        this.id= id;
        this.x= x;
        this.y= y;
        this.content= content;
        this.destroyed= false;
    }
    destroy(){
        this.destroyed=true;
    }
    open(){
        return this.content;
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
    start_game(){
        this.state= 'on';
    }
    game_ends(){
        this.state= 'over'
    }
    pause_game(){
        this.state= 'paused'
    }
    delete_players() {
        for (const player of this.players) {
            if (player.lives <= 0) {
                this.players= this.players.filter(player => (player.lives>0));
                
            }
        }
    }
    check_game_over(){
        if (this.players.length ==1){
            this.winner= this.players[0];
            this.state= 'over';
        }

    }
    resolveTouch(p1: Player, p2: Player){ 
        if (p1.element===p2.element){
            return;
        }
        else if ( (p1.element=== 'paper' && p2.element=== 'rock')
            || (p1.element=== 'rock' && p2.element === 'scissors')
        || (p1.element=== 'scissors' && p2.element=== 'paper') ){
            p2.lose_life();
        }
        else{
            p1.lose_life();
        }
    }
    Check_attack(p: Player, d: direction){
        const range= p.attack(d);
        switch (d){
            case '+x':
                for (const other of this.players){
                    if (p.id === other.id)continue;
                    else if (other.y != p.y || range===null){
                        continue;
                    }
                    else if ( range[0] <= other.x && range[1]>=other.x){
                        this.resolveAttack(p, other);
                    }
                }
            case '-x':
                for (const other of this.players){
                    if (p.id === other.id)continue;
                    else if (other.y != p.y || range===null){
                        continue;
                    }
                    else if ( range[0] <= other.x && range[1]>=other.x){
                        this.resolveAttack(p, other);
                    }
                } 
            case '+y':
                for (const other of this.players){
                    if (p.id === other.id)continue;
                    else if (other.x != p.x || range===null){
                        continue;
                    }
                    else if ( range[0] <= other.x && range[1]>=other.x){
                        this.resolveAttack(p, other);
                    }
                }
        }
    }
    resolveAttack(p1: Player, p2: Player){
        if ( (p2.element=== 'paper' && p1.element=== 'rock')
            || (p2.element=== 'rock' && p1.element === 'scissors')
        || (p2.element=== 'scissors' && p1.element=== 'paper') ){
            return;
        }
        else{
            p2.lose_life();
        }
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