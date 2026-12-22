type Elem = 'rock'|'paper'|'scissors';

class Player{
    id: number;
    x: number;
    y: number;
    lives: number;
    immune: boolean;
    immune_timer: number=0;
    element: Elem;
    box: number;
    key: boolean;

    constructor(ele: Elem, id: number, x: number, y: number){
        this.id= id;
        this.x= x;
        this.y= y;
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
    attack(){

    }
}

type obj= 'empty'|'rock'|'paper'|'scissors'|'life';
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
        
    }

}

type GameState= 'on'|'over'|'paused'|'lobby';
class Game{
    state: GameState;
    players: Player[];
    boxes: Box[];
    constructor(){
        this.state= 'lobby';
        this.players= [];
        this.boxes= [];
    }
    addBox(id: number, content: obj, x: number, y: number) {
        let box = new Box(x, y, id, content);
        this.boxes.push(box);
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
    check_game_over() {
        for (const player of this.players) {
            if (player.lives <= 0) {
                this.game_ends();
            }
        }
    }
}