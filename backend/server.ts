import {createServer} from "node:http";
import {Server} from "socket.io";
import {Game,ARENA_WIDTH,ARENA_HEIGHT} from "./game";
import type {Elem,Direction} from "./game";
import { Bot } from "./botato";
const httpServer=createServer();
const io=new Server(httpServer,{
    cors:{origin:process.env.FRONTEND_ORIGIN||"*"}
});
const SPEED=220;
const TICK=50;
const characters:Elem[]=["rock","paper","scissors"];
type LobbyPlayer={
    id:string;
    element:Elem;
    controls:"wasd"|"arrows";
    ready:boolean;
};
let game=new Game();
let bot: Bot | null = null;

let botDecision = {
    dx: 0,
    dy: 0,
    attack: null as Direction | null
};

let lastBotThink = 0;
const slots:[LobbyPlayer|null,LobbyPlayer|null]=[null,null];
const inputs=new Map<string,{dx:number,dy:number,time:number}>();
function isDirection(dir:unknown):dir is Direction{
    return dir==="+x"||dir==="-x"||dir==="+y"||dir==="-y";
}
function broadcastLobby(){
    io.to("match").emit("lobbyState",{
        slots,
        state:game.state
    });
}

function spawnRandomBoxes(n:number) {
    const CELL_SIZE = 60;

    const rows = Math.floor(ARENA_HEIGHT / CELL_SIZE);
    const cols = Math.floor(ARENA_WIDTH / CELL_SIZE);

    const contents = ["rock", "paper", "scissors", "life"] as const;

    const availableCells: { row: number; col: number }[] = [];

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            availableCells.push({ row, col });
        }
    }

    for (let i = availableCells.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [availableCells[i], availableCells[j]] =
            [availableCells[j], availableCells[i]];
    }
    for (let k = 0; k <n; k++) {
        const cell = availableCells[k];

        const x = cell.col * CELL_SIZE + CELL_SIZE / 2;
        const y = cell.row * CELL_SIZE + CELL_SIZE / 2;

        const content = contents[
            Math.floor(Math.random() * contents.length)
        ];

        game.addBox(k + 1, content, x, y);
    }
}
function getGameState(){
    return{
        state:game.state,
        players:game.players.map(p=>({
            id:p.id,
            x:p.x,
            y:p.y,
            element:p.element,
            lives:p.lives,
            immune:p.immune
        })),
        boxes:game.boxes.map(b=>({
            id:b.id,
            x:b.x,
            y:b.y
        })),
        winner:game.winner?{id:game.winner.id}:null
    };
}
function startMatch(){
    if(game.state!=="lobby")return;
    if(!slots[0]||!slots[1])return;
    if(!slots[0].ready||!slots[1].ready)return;
    game.addPlayer(slots[0].id,slots[0].element,300,1500);
    game.addPlayer(slots[1].id,slots[1].element,700,1500);
    spawnRandomBoxes(25);
    bot = new Bot("bot-1", 500, 1200, "scissors");
    game.players.push(bot);
    game.start_game();
    broadcastLobby();
    io.to("match").emit("matchStart",{
        width:ARENA_WIDTH,
        height:ARENA_HEIGHT,
        slots,
        gameState:getGameState()
    });
}
io.on("connection",socket=>{
    console.log("Player connected:",socket.id);
    const index=slots.findIndex(p=>p===null);
    if(index===-1||game.state!=="lobby"){
        socket.emit("lobbyError","Game is full or already started");
        return;
    }
    slots[index]={
        id:socket.id,
        element:index===0?"rock":"paper",
        controls:"wasd",
        ready:false
    };
    socket.join("match");
    const getSlot=()=>slots.find(p=>p?.id===socket.id);
    broadcastLobby();
    socket.on("cycleCharacter",(step:unknown)=>{
        const player=getSlot();
        if(!player||player.ready||game.state!=="lobby")return;
        if(step!==1&&step!==-1)return;
        const current=characters.indexOf(player.element);
        player.element=characters[(current+step+characters.length)%characters.length];
        broadcastLobby();
    });
    socket.on("setControls",(controls:unknown)=>{
        const player=getSlot();
        if(!player||player.ready||game.state!=="lobby")return;
        if(controls!=="wasd"&&controls!=="arrows")return;
        player.controls=controls;
        broadcastLobby();
    });
    socket.on("ready",(ready:unknown)=>{
        const player=getSlot();
        if(!player||game.state!=="lobby")return;
        if(typeof ready!=="boolean")return;
        player.ready=ready;
        broadcastLobby();
        startMatch();
    });
    socket.on("move",(dx:number,dy:number)=>{
        if(!getSlot()||game.state!=="on")return;
        if(![-1,0,1].includes(dx)||![-1,0,1].includes(dy))return;
        inputs.set(socket.id,{dx,dy,time:Date.now()});
    });
    socket.on("attack",(dir:unknown)=>{
        const player=game.players.find(p=>p.id===socket.id);
        if(!player||player.lives<=0||!isDirection(dir)||game.state!=="on")return;
        const previousTimer=player.attack_timer;
        const previousLives=new Map(game.players.map(p=>[p.id,p.lives]));
        const previousBoxes=game.boxes.length;
        game.check_attack(player,dir);
        if(player.attack_timer===previousTimer)return;
        const hit=game.boxes.length<previousBoxes||[...previousLives].some(([id,lives])=>{
            const target=game.players.find(p=>p.id===id);
            return id!==player.id&&(!target||target.lives<lives);
        });
        io.to("match").emit("attackAnimation",{
            id:player.id,
            element:player.element,
            x:player.x,
            y:player.y,
            dir,
            hit
        });
    });
    socket.on("dash",(dir:unknown)=>{
        const player=game.players.find(p=>p.id===socket.id);
        if(player&&isDirection(dir)){
            game.dash_player(player,dir);
        }
    });
        socket.on("restartGame",()=>{
        if(!getSlot()||game.state!=="over")return;
        game=new Game();
        slots[0]=null;
        slots[1]=null;
        inputs.clear();
        io.to("match").emit("restartLobby");
        io.in("match").socketsLeave("match");
    });    
    socket.on("disconnect",()=>{
        console.log("Player disconnected:",socket.id);
        inputs.delete(socket.id);
        const position=slots.findIndex(p=>p?.id===socket.id);
        if(position===-1)return;
        slots[position]=null;
        game.players=game.players.filter(p=>p.id!==socket.id);
        if(game.state==="on"){
            game.check_game_over();
        }
        if(game.state==="lobby"){
            if(!slots[0]&&slots[1]){
                slots[0]=slots[1];
                slots[1]=null;
            }
            for(const player of slots){
                if(player)player.ready=false;
            }
        }
        if(!slots[0]&&!slots[1]){
            game=new Game();
            inputs.clear();
        }
        broadcastLobby();
    });
});
setInterval(() => {
    if (game.state === "on") {

        // 1. Process human players.
        for (const player of [...game.players]) {
            if (game.state !== "on") break;

            // Skip the bot.
            if (player.id === bot?.id) continue;

            const input = inputs.get(player.id);
            if (!input || Date.now() - input.time > 250) continue;

            const { dx, dy } = input;
            const length = Math.sqrt(dx * dx + dy * dy);

            if (length === 0) continue;

            game.move_player(
                player,
                dx / length * SPEED * TICK / 1000,
                dy / length * SPEED * TICK / 1000
            );
        }

        // 2. Process the bot once per tick.
        if (game.state === "on" && bot && bot.lives > 0) {

            // Make a new decision every 250ms.
            if (Date.now() - lastBotThink >= 250) {
                botDecision = bot.decide(game);
                lastBotThink = Date.now();
            }

            // Move every server tick using the latest decision.
            if (botDecision.dx !== 0 || botDecision.dy !== 0) {
                game.move_player(
                    bot,
                    botDecision.dx * SPEED * TICK / 1000,
                    botDecision.dy * SPEED * TICK / 1000
                );
            }

            // Attack when the bot has a valid target.
            if (botDecision.attack) {
                game.check_attack(bot, botDecision.attack);
            }
        }

        // 3. Remove dead players once after processing everyone.
        game.remove_dead_players();

        io.to("match").emit("gameState", getGameState());
    }
}, TICK);
const PORT=Number(process.env.PORT)||3000;
httpServer.listen(PORT,"0.0.0.0",()=>{
    console.log(`Server listening on port ${PORT}`);
});