// backend/server.ts

import {createServer} from "node:http";
import {Server} from "socket.io";
import {Game,ARENA_WIDTH,ARENA_HEIGHT} from "./game.ts";
import type {Direction} from "./game.ts";
const httpServer=createServer();
const io=new Server(httpServer,{
    cors:{origin:process.env.FRONTEND_ORIGIN||"*"}
});
const SPEED=220;
const TICK=50;
let game=new Game();
const joined=new Set<string>();
const inputs=new Map<string,{dx:number,dy:number,time:number}>();
function isDirection(dir:unknown):dir is Direction{
    return dir==="+x"||dir==="-x"||dir==="+y"||dir==="-y";
}
io.on("connection",socket=>{
    console.log("Player connected:",socket.id);
    socket.on("join",(element:unknown)=>{
        if(element!=="rock"&&element!=="paper"&&element!=="scissors")return;
        if(joined.has(socket.id))return;
        if(joined.size>=2||game.state!=="lobby"){
            socket.emit("joinError","Game is full or already started");
            return;
        }
        const x=joined.size===0?300:700;
        game.addPlayer(socket.id,element,x,1500);
        joined.add(socket.id);
        socket.join("match");
        if(joined.size===2){
            game.addBox(1,"rock",450,1300);
            game.addBox(2,"paper",550,1700);
            game.addBox(3,"life",300,1900);
            game.addBox(4,"scissors",700,1200);
            game.addBox(5,"empty",500,2100);
            game.start_game();
        }
        socket.emit("joined",{width:ARENA_WIDTH,height:ARENA_HEIGHT});
    });
    socket.on("move",(dx:number,dy:number)=>{
        if(!joined.has(socket.id))return;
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
    socket.on("disconnect",()=>{
        console.log("Player disconnected:",socket.id);
        inputs.delete(socket.id);
        if(!joined.delete(socket.id))return;
        game.players=game.players.filter(p=>p.id!==socket.id);
        if(game.state==="on")game.check_game_over();
        if(joined.size===0)game=new Game();
    });
});
setInterval(()=>{
    if(game.state==="on"){
        for(const player of [...game.players]){
            if(game.state!=="on")break;
            const input=inputs.get(player.id);
            if(!input||Date.now()-input.time>250)continue;
            const {dx,dy}=input;
            const length=Math.sqrt(dx*dx+dy*dy);
            if(length===0)continue;
            game.move_player(player,dx/length*SPEED*TICK/1000,dy/length*SPEED*TICK/1000);
            game.remove_dead_players();
        }
    }
    io.to("match").emit("gameState",{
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
    });
},TICK);
const PORT=Number(process.env.PORT)||3000;
httpServer.listen(PORT,"0.0.0.0",()=>{
    console.log(`Server listening on port ${PORT}`);
});