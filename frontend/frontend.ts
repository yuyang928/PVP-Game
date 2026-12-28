
import Phaser from "phaser";
import {io} from "socket.io-client";
import {drawRock,drawRockFrame} from "./rock.js";
import {drawPaper} from "./paper.js";
import {drawScissors} from "./scissor.js";
import type {Player,Box,Elem,Direction,GameState} from "../backend/game.ts";
const SERVER_URL=(import.meta as ImportMeta&{env:{VITE_SERVER_URL?:string}}).env.VITE_SERVER_URL||`${window.location.protocol}//${window.location.hostname}:3000`;
export const lobbySocket=io(SERVER_URL,{autoConnect:false,reconnection:false});
const ATTACK_DURATION={rock:400,paper:320,scissors:240};
type Selection={
    element:Elem;
    controls:"wasd"|"arrows";
};
type NetPlayer=Pick<Player,"id"|"x"|"y"|"element"|"lives"|"immune">;
type NetBox=Pick<Box,"id"|"x"|"y">;
type NetState={
    state:GameState;
    players:NetPlayer[];
    boxes:NetBox[];
    winner:{id:string}|null;
};
type MatchStart={
    width:number;
    height:number;
    gameState:NetState;
};
type AttackEvent={
    id:string;
    element:Elem;
    x:number;
    y:number;
    dir:Direction;
    hit:boolean;
};
type AttackEffect=AttackEvent&{
    graphics:Phaser.GameObjects.Graphics;
    elapsed:number;
    duration:number;
    impactPlayed:boolean;
};
type Keys={
    up:Phaser.Input.Keyboard.Key;
    down:Phaser.Input.Keyboard.Key;
    left:Phaser.Input.Keyboard.Key;
    right:Phaser.Input.Keyboard.Key;
};
type VisualPlayer={
    id:string;
    element:Elem;
    graphics:any;
    label:Phaser.GameObjects.Text;
    keys:Keys|null;
    attackKey:Phaser.Input.Keyboard.Key|null;
    dashKey:Phaser.Input.Keyboard.Key|null;
    attackHint:Phaser.GameObjects.Text|null;
    dashHint:Phaser.GameObjects.Text|null;
    facing:Direction;
    runTime:number;
    scaleX:number;
    scaleY:number;
    angle:number;
};
class ArenaScene extends Phaser.Scene{
    socket=lobbySocket;
    logic:NetState={
        state:"lobby",
        players:[],
        boxes:[],
        winner:null
    };
    selection:Selection;
    match:MatchStart;
    onGameReady?:()=>void;
    onGameError?:(error:unknown)=>void;
    visualPlayers:VisualPlayer[]=[];
    attackEffects:AttackEffect[]=[];
    boxVisuals=new Map<number,Phaser.GameObjects.Container>();
    statusText!:Phaser.GameObjects.Text;
    hasJoined=false;
    connectionLost=false;
    lastMoveTime=-Infinity;
    lastDx=0;
    lastDy=0;
    constructor(selection:Selection,match:MatchStart){
        super("Arena");
        this.selection=selection;
        this.match=match;
        this.logic=match.gameState;
    }
    create(){
        try{
            this.createGame();
        }catch(error){
            this.onGameError?.(error);
        }
    }
    createGame(){
        if(!this.socket.connected){
            throw new Error("Disconnected from server");
        }
        this.createArena(this.match.width,this.match.height);
        this.cameras.main.setBounds(0,0,this.match.width,this.match.height);
        this.cameras.main.centerOn(this.match.width/2,this.match.height/2);
        this.statusText=this.add.text(0,0,"Starting game...",{
            fontSize:"32px",
            color:"#ffffff",
            backgroundColor:"#202b3a",
            padding:{x:20,y:15}
        });
        this.statusText.setOrigin(0.5);
        this.statusText.setScrollFactor(0);
        this.statusText.setDepth(100);
        const receiveState=(state:NetState)=>{
            this.logic=state;
        };
        const receiveAttack=(data:AttackEvent)=>{
            this.startAttack(data);
        };
        const disconnected=()=>{
            this.connectionLost=true;
        };
        this.socket.on("gameState",receiveState);
        this.socket.on("attackAnimation",receiveAttack);
        this.socket.on("disconnect",disconnected);
        const cleanup=()=>{
            this.socket.off("gameState",receiveState);
            this.socket.off("attackAnimation",receiveAttack);
            this.socket.off("disconnect",disconnected);
            this.socket.disconnect();
        };
        this.events.once("shutdown",cleanup);
        this.events.once("destroy",cleanup);
        this.hasJoined=true;
        this.syncPlayers(0);
        this.syncBoxes();
        this.updateCamera();
        this.updateStatus();
        this.onGameReady?.();
    }
    createArena(width:number,height:number){
        const grid=this.add.graphics();
        grid.fillStyle(0x202b3a);
        grid.fillRect(0,0,width,height);
        grid.lineStyle(1,0x354659,0.6);
        for(let x=0;x<=width;x+=100){
            grid.lineBetween(x,0,x,height);
        }
        for(let y=0;y<=height;y+=100){
            grid.lineBetween(0,y,width,y);
        }
        grid.lineStyle(5,0x8992a0);
        grid.strokeRect(0,0,width,height);
    }
    createCharacter(element:Elem,x:number,y:number):any{
        if(element==="rock")return drawRock(this,x,y);
        if(element==="paper")return drawPaper(this,x,y);
        return drawScissors(this,x,y);
    }
    createPlayer(player:NetPlayer):VisualPlayer{
        const character=this.createCharacter(player.element,player.x,player.y);
        if(!character){
            throw new Error(player.element+" drawing function did not return a character");
        }
        character.setPosition(player.x,player.y);
        character.setDepth(3);
        const local=player.id===this.socket.id;
        let keys:Keys|null=null;
        let attackKey:Phaser.Input.Keyboard.Key|null=null;
        let dashKey:Phaser.Input.Keyboard.Key|null=null;
        if(local){
            const keyboard=this.input.keyboard!;
            if(this.selection.controls==="wasd"){
                keys={
                    up:keyboard.addKey("W"),
                    down:keyboard.addKey("S"),
                    left:keyboard.addKey("A"),
                    right:keyboard.addKey("D")
                };
                attackKey=keyboard.addKey("F");
                dashKey=keyboard.addKey("SPACE");
            }else{
                keys={
                    up:keyboard.addKey("UP"),
                    down:keyboard.addKey("DOWN"),
                    left:keyboard.addKey("LEFT"),
                    right:keyboard.addKey("RIGHT")
                };
                attackKey=keyboard.addKey("FORWARD_SLASH");
                dashKey=keyboard.addKey("ENTER");
            }
        }
        const label=this.add.text(player.x,player.y-85,(local?"You":"Opponent")+" | Lives: "+player.lives,{
            fontSize:"20px",
            color:local?"#94c4ff":"#f1a1a1"
        });
        label.setOrigin(0.5);
        label.setDepth(10);
        let attackHint:Phaser.GameObjects.Text|null=null;
        let dashHint:Phaser.GameObjects.Text|null=null;
        if(local){
            const wasd=this.selection.controls==="wasd";
            attackHint=this.add.text(player.x-65,player.y-115,wasd?"[F] Attack":"[/] Attack",{
                fontSize:"15px",
                color:"#ffffff"
            });
            dashHint=this.add.text(player.x+65,player.y-115,wasd?"[SPACE] Dash":"[ENTER] Dash",{
                fontSize:"15px",
                color:"#ffffff"
            });
            attackHint.setOrigin(0.5);
            dashHint.setOrigin(0.5);
            attackHint.setAlpha(0.3);
            dashHint.setAlpha(0.3);
            attackHint.setDepth(11);
            dashHint.setDepth(11);
        }
        return{
            id:player.id,
            element:player.element,
            graphics:character,
            label,
            keys,
            attackKey,
            dashKey,
            attackHint,
            dashHint,
            facing:"-y",
            runTime:0,
            scaleX:character.scaleX,
            scaleY:character.scaleY,
            angle:character.angle
        };
    }
    getLogicPlayer(id:string):NetPlayer|undefined{
        return this.logic.players.find(p=>p.id===id);
    }
    getDirection(dx:number,dy:number):Direction|null{
        if(dx>0)return "+x";
        if(dx<0)return "-x";
        if(dy>0)return "+y";
        if(dy<0)return "-y";
        return null;
    }
    handleInput(visual:VisualPlayer,time:number){
        if(visual.id!==this.socket.id)return;
        if(this.logic.state!=="on"||!this.socket.connected)return;
        if(!visual.keys||!visual.attackKey||!visual.dashKey)return;
        let dx=0;
        let dy=0;
        if(visual.keys.right.isDown)dx++;
        if(visual.keys.left.isDown)dx--;
        if(visual.keys.up.isDown)dy--;
        if(visual.keys.down.isDown)dy++;
        const direction=this.getDirection(dx,dy);
        if(direction)visual.facing=direction;
        if(time-this.lastMoveTime>=50||dx!==this.lastDx||dy!==this.lastDy){
            this.socket.volatile.emit("move",dx,dy);
            this.lastMoveTime=time;
            this.lastDx=dx;
            this.lastDy=dy;
        }
        if(Phaser.Input.Keyboard.JustDown(visual.attackKey)){
            this.socket.emit("attack",visual.facing);
            if(visual.attackHint){
                visual.attackHint.destroy();
                visual.attackHint=null;
            }
        }
    if(Phaser.Input.Keyboard.JustDown(visual.dashKey)){
        this.socket.emit("dash",visual.facing);
        if(visual.dashHint){
            visual.dashHint.destroy();
            visual.dashHint=null;
        }
    }
}
    startAttack(data:AttackEvent){
        const graphics=this.add.graphics();
        graphics.setPosition(data.x,data.y);
        graphics.setDepth(8);
        const angles={
            "+x":0,
            "+y":Math.PI/2,
            "-x":Math.PI,
            "-y":-Math.PI/2
        };
        graphics.setRotation(angles[data.dir]);
        this.attackEffects.push({
            ...data,
            graphics,
            elapsed:0,
            duration:ATTACK_DURATION[data.element],
            impactPlayed:false
        });
    }
    drawRockAttack(attack:AttackEffect,t:number){
        const g=attack.graphics;
        const offset=attack.dir==="+x"||attack.dir==="-x"?35:25;
        let extension=0;
        if(t<0.15){
            extension=-12*(t/0.15);
        }else if(t<0.35){
            extension=-12+82*Phaser.Math.Easing.Cubic.Out((t-0.15)/0.2);
        }else if(t<0.5){
            extension=70;
        }else{
            extension=70*(1-Phaser.Math.Easing.Quadratic.In((t-0.5)/0.5));
        }
        const reach=offset+extension;
        const fist=[
            {x:reach-17,y:-15},
            {x:reach-8,y:-23},
            {x:reach+11,y:-24},
            {x:reach+23,y:-13},
            {x:reach+25,y:9},
            {x:reach+13,y:23},
            {x:reach-9,y:21},
            {x:reach-20,y:8}
        ];
        g.lineStyle(27,0x353c46);
        g.lineBetween(offset-15,0,reach-9,0);
        g.lineStyle(19,0x747e8c);
        g.lineBetween(offset-15,0,reach-9,0);
        g.lineStyle(5,0x9da7b4);
        g.lineBetween(offset-12,-6,reach-9,-6);
        g.fillStyle(0x8b95a3);
        g.fillPoints(fist,true);
        g.lineStyle(4,0x353c46);
        g.strokePoints(fist,true);
        g.fillStyle(0xc3cbd4);
        g.fillPoints([
            {x:reach-17,y:-15},
            {x:reach-8,y:-23},
            {x:reach+11,y:-24},
            {x:reach+23,y:-13},
            {x:reach+2,y:-10}
        ],true);
        g.fillStyle(0x59636f);
        g.fillPoints([
            {x:reach+2,y:-10},
            {x:reach+23,y:-13},
            {x:reach+25,y:9},
            {x:reach+13,y:23},
            {x:reach+5,y:9}
        ],true);
        g.lineStyle(3,0x4d5662);
        g.lineBetween(reach-7,-17,reach-3,-5);
        g.lineBetween(reach+5,-18,reach+9,-7);
        g.lineBetween(reach+14,-12,reach+17,1);
        if(t>0.15&&t<0.5){
            const speedAlpha=1-Math.abs(t-0.33)*3;
            g.lineStyle(4,0xdce3eb,speedAlpha);
            g.lineBetween(offset-30,-20,reach-25,-20);
            g.lineBetween(offset-40,0,reach-30,0);
            g.lineBetween(offset-25,20,reach-25,20);
        }
        if(t>=0.35){
            const impact=(t-0.35)/0.65;
            const fade=1-impact;
            const power=attack.hit?1:0.65;
            const cx=offset+94;
            const radius=10+impact*65*power;
            g.lineStyle(5*fade+1,0xffcf70,fade*power);
            g.strokeCircle(cx,0,radius);
            g.lineStyle(2,0xfff1cc,fade*power);
            g.strokeCircle(cx,0,radius+10);
            for(let i=0;i<10;i++){
                const angle=i*Math.PI/5;
                const inner=12+impact*35;
                const outer=inner+(12+impact*15)*power;
                g.lineStyle(3,0xffc45b,fade*power);
                g.lineBetween(cx+Math.cos(angle)*inner,Math.sin(angle)*inner,cx+Math.cos(angle)*outer,Math.sin(angle)*outer);
                const px=cx+Math.cos(angle)*(18+impact*60);
                const py=Math.sin(angle)*(18+impact*60);
                const size=4*fade+1;
                g.fillStyle(i%2===0?0xb6a38a:0xffdb91,fade*power);
                g.fillTriangle(px,py-size,px-size,py+size,px+size,py+size);
            }
            if(impact<0.22){
                g.fillStyle(0xffe9bd,(1-impact/0.22)*power);
                g.fillCircle(cx,0,18*(1-impact/0.22));
            }
            if(!attack.impactPlayed){
                attack.impactPlayed=true;
                if(attack.hit){
                    this.cameras.main.shake(120,0.005);
                }
            }
        }
    }
    drawPaperAttack(attack:AttackEffect,t:number){
        const g=attack.graphics;
        const offset=attack.dir==="+x"||attack.dir==="-x"?35:25;
        const radius=offset+60;
        const angle=-1.1+t*2.2;
        const alpha=Math.sin(Math.PI*t);
        g.lineStyle(23,0x75bddf,alpha*0.35);
        g.beginPath();
        g.arc(0,0,radius,angle-0.8,angle+0.8);
        g.strokePath();
        g.lineStyle(12,0xbceaff,alpha*0.75);
        g.beginPath();
        g.arc(0,0,radius,angle-0.7,angle+0.7);
        g.strokePath();
        g.lineStyle(4,0xffffff,alpha);
        g.beginPath();
        g.arc(0,0,radius+4,angle-0.65,angle+0.65);
        g.strokePath();
        g.lineStyle(2,0xa6d9f0,alpha*0.7);
        g.beginPath();
        g.arc(0,0,radius+19,angle-0.45,angle+0.45);
        g.strokePath();
        for(let i=0;i<5;i++){
            const a=angle-0.6+i*0.3;
            const r=radius+12+t*14;
            g.fillStyle(0xe7f7ff,alpha*0.75);
            g.fillCircle(Math.cos(a)*r,Math.sin(a)*r,2.5);
        }
    }
    drawRazorSlash(g:Phaser.GameObjects.Graphics,x:number,y:number,angle:number,length:number,width:number,alpha:number){
        const c=Math.cos(angle);
        const s=Math.sin(angle);
        const point=(px:number,py:number)=>({
            x:x+px*c-py*s,
            y:y+px*s+py*c
        });
        g.fillStyle(0x69cfee,alpha*0.25);
        g.fillPoints([
            point(-length*0.2,0),
            point(length*0.25,-width*1.5),
            point(length,0),
            point(length*0.25,width*1.5)
        ],true);
        g.fillStyle(0x9ee7ff,alpha*0.85);
        g.fillPoints([
            point(0,0),
            point(length*0.24,-width*0.65),
            point(length,0),
            point(length*0.24,width*0.65)
        ],true);
        g.fillStyle(0xf6fdff,alpha);
        g.fillPoints([
            point(length*0.08,0),
            point(length*0.27,-width*0.18),
            point(length,0),
            point(length*0.45,width*0.14)
        ],true);
        g.lineStyle(1,0xffffff,alpha*0.85);
        const a=point(length*0.15,0);
        const b=point(length,0);
        g.lineBetween(a.x,a.y,b.x,b.y);
    }
    drawScissorsAttack(attack:AttackEffect,t:number){
        const g=attack.graphics;
        const offset=attack.dir==="+x"||attack.dir==="-x"?35:25;
        const first=Math.min(1,Math.max(0,t/0.42));
        const second=Math.min(1,Math.max(0,(t-0.12)/0.42));
        const alpha=1-t;
        const travel1=Phaser.Math.Easing.Cubic.Out(first);
        const travel2=Phaser.Math.Easing.Cubic.Out(second);
        this.drawRazorSlash(g,offset-12+travel1*20,-42+travel1*12,0.67,75+travel1*35,10,alpha);
        if(t>=0.12){
            this.drawRazorSlash(g,offset-12+travel2*20,42-travel2*12,-0.67,75+travel2*35,10,alpha);
        }
        if(t>0.2){
            const flash=Math.max(0,1-(t-0.2)/0.3);
            const cx=offset+67;
            g.fillStyle(0xffffff,flash);
            g.fillPoints([
                {x:cx-24,y:0},
                {x:cx-5,y:-4},
                {x:cx,y:-24},
                {x:cx+5,y:-4},
                {x:cx+24,y:0},
                {x:cx+5,y:4},
                {x:cx,y:24},
                {x:cx-5,y:4}
            ],true);
            for(let i=0;i<8;i++){
                const a=i*Math.PI/4+0.2;
                const distance=12+t*45;
                const px=cx+Math.cos(a)*distance;
                const py=Math.sin(a)*distance;
                g.lineStyle(2,0xe1faff,alpha);
                g.lineBetween(px,py,px+Math.cos(a)*12,py+Math.sin(a)*12);
            }
        }
        if(t>0.35&&attack.hit){
            const fade=1-(t-0.35)/0.65;
            g.lineStyle(3,0xffffff,fade);
            g.lineBetween(offset+20,-35,offset+94,35);
            g.lineBetween(offset+20,35,offset+94,-35);
            g.lineStyle(1,0x77dfff,fade);
            g.lineBetween(offset+22,-40,offset+100,35);
            g.lineBetween(offset+22,40,offset+100,-35);
        }
    }
    updateAttacks(delta:number){
        for(const attack of this.attackEffects){
            attack.elapsed+=delta;
            const t=Math.min(attack.elapsed/attack.duration,1);
            const g=attack.graphics;
            g.clear();
            if(t>=1){
                g.destroy();
                continue;
            }
            if(attack.element==="rock"){
                g.setAlpha(t>0.8?(1-t)/0.2:1);
                this.drawRockAttack(attack,t);
            }else if(attack.element==="paper"){
                this.drawPaperAttack(attack,t);
            }else{
                this.drawScissorsAttack(attack,t);
            }
        }
        this.attackEffects=this.attackEffects.filter(a=>a.elapsed<a.duration);
    }
    animatePlayer(visual:VisualPlayer,moving:boolean,delta:number){
        const character=visual.graphics;
        character.setScale(visual.scaleX,visual.scaleY);
        character.setAngle(visual.angle);
        if(moving){
            visual.runTime+=delta;
        }else{
            visual.runTime=0;
        }
        const wave=Math.sin(visual.runTime*0.015);
        if(visual.element==="rock"){
            drawRockFrame(character,wave*15);
        }else if(visual.element==="paper"){
            character.setScale(visual.scaleX*(1+wave*0.06),visual.scaleY*(1-wave*0.06));
            character.setAngle(visual.angle+wave*5);
        }else{
            character.setScale(visual.scaleX,visual.scaleY*(1+wave*0.04));
            character.setAngle(visual.angle+wave*10);
        }
        const attack=this.attackEffects.find(a=>a.id===visual.id&&a.element===visual.element);
        if(!attack)return;
        const t=Math.min(attack.elapsed/attack.duration,1);
        const force=Math.sin(t*Math.PI);
        const horizontal=attack.dir==="+x"||attack.dir==="-x";
        const side=attack.dir==="-x"||attack.dir==="-y"?-1:1;
        if(attack.element==="rock"){
            const thrust=Math.exp(-Math.pow((t-0.35)*6,2));
            const recoil=Math.exp(-Math.pow((t-0.62)*9,2));
            const stretch=1+thrust*0.24-recoil*0.08;
            const squash=1-thrust*0.17+recoil*0.08;
            character.setScale(visual.scaleX*(horizontal?stretch:squash),visual.scaleY*(horizontal?squash:stretch));
            character.setAngle(visual.angle+side*thrust*8);
        }else if(attack.element==="paper"){
            character.setAngle(visual.angle+force*30*side);
            character.setScale(visual.scaleX*(1+force*0.15),visual.scaleY*(1-force*0.08));
        }else{
            const snap=Math.sin(Math.PI*Math.min(t/0.65,1));
            character.setAngle(visual.angle+side*snap*18);
            character.setScale(visual.scaleX*(1+snap*0.14),visual.scaleY*(1-snap*0.12));
        }
    }
    syncPlayers(delta:number){
        for(const player of this.logic.players){
            if(!this.visualPlayers.some(v=>v.id===player.id)){
                this.visualPlayers.push(this.createPlayer(player));
            }
        }
        for(const visual of this.visualPlayers){
            const player=this.getLogicPlayer(visual.id);
            if(!player){
                visual.graphics.destroy();
                visual.label.destroy();
                visual.attackHint?.destroy();
                visual.dashHint?.destroy();
                continue;
            }
            if(visual.element!==player.element){
                visual.graphics.destroy();
                visual.element=player.element;
                visual.graphics=this.createCharacter(player.element,player.x,player.y);
                visual.graphics.setDepth(3);
                visual.scaleX=visual.graphics.scaleX;
                visual.scaleY=visual.graphics.scaleY;
                visual.angle=visual.graphics.angle;
            }
            const dx=player.x-visual.graphics.x;
            const dy=player.y-visual.graphics.y;
            const distance=Math.sqrt(dx*dx+dy*dy);
            const moving=distance>0.5;
            if(distance>70||distance<0.5){
                visual.graphics.setPosition(player.x,player.y);
            }else{
                const smooth=1-Math.exp(-delta/40);
                visual.graphics.setPosition(visual.graphics.x+dx*smooth,visual.graphics.y+dy*smooth);
            }
            this.animatePlayer(visual,moving,delta);
            visual.label.setPosition(visual.graphics.x,visual.graphics.y-85);
            visual.label.setText((player.id===this.socket.id?"You":"Opponent")+" | Lives: "+player.lives);
            visual.graphics.setAlpha(player.immune?0.5:1);
            visual.attackHint?.setPosition(visual.graphics.x-65,visual.graphics.y-115);
            visual.dashHint?.setPosition(visual.graphics.x+65,visual.graphics.y-115);
        }
        this.visualPlayers=this.visualPlayers.filter(v=>this.getLogicPlayer(v.id)!==undefined);
    }
    syncBoxes(){
        const existingIds=new Set(this.logic.boxes.map(box=>box.id));
        for(const [id,container] of this.boxVisuals){
            if(!existingIds.has(id)){
                container.destroy(true);
                this.boxVisuals.delete(id);
            }
        }
        for(const box of this.logic.boxes){
            if(!this.boxVisuals.has(box.id)){
                this.boxVisuals.set(box.id,this.createBox(box));
            }
        }
    }
    createBox(box:NetBox):Phaser.GameObjects.Container{
        const container=this.add.container(box.x,box.y);
        const shape=this.add.graphics();
        shape.fillStyle(0x8b5a2b);
        shape.fillRoundedRect(-30,-30,60,60,6);
        shape.lineStyle(4,0x4a2c16);
        shape.strokeRoundedRect(-30,-30,60,60,6);
        shape.lineStyle(2,0xc28b52);
        shape.strokeRoundedRect(-24,-24,48,48,4);
        shape.lineStyle(3,0x4a2c16);
        shape.lineBetween(-30,0,30,0);
        shape.lineBetween(0,-30,0,30);
        shape.lineStyle(2,0xc28b52);
        shape.lineBetween(-24,0,24,0);
        shape.lineBetween(0,-24,0,24);
        container.add(shape);
        container.setDepth(2);
        return container;
    }
    updateCamera(){
        if(this.visualPlayers.length===0)return;
        const active=this.visualPlayers;
        const centerX=active.reduce((sum,p)=>sum+p.graphics.x,0)/active.length;
        const centerY=active.reduce((sum,p)=>sum+p.graphics.y,0)/active.length;
        const minX=Math.min(...active.map(p=>p.graphics.x));
        const maxX=Math.max(...active.map(p=>p.graphics.x));
        const minY=Math.min(...active.map(p=>p.graphics.y));
        const maxY=Math.max(...active.map(p=>p.graphics.y));
        const distanceX=maxX-minX;
        const distanceY=maxY-minY;
        const camera=this.cameras.main;
        const zoomX=camera.width/(distanceX+500);
        const zoomY=camera.height/(distanceY+400);
        camera.setZoom(Math.min(1,zoomX,zoomY));
        camera.centerOn(centerX,centerY);
    }
    showGameOver(){
        const winner=this.logic.winner;
        const message=winner?(winner.id===this.socket.id?"You win!":"You lose!"):"Draw!";
        this.statusText.setText(message);
        this.statusText.setVisible(true);
    }
    updateStatus(){
        if(!this.statusText)return;
        const camera=this.cameras.main;
        this.statusText.setPosition(camera.centerX,camera.centerY);
        this.statusText.setScale(1/camera.zoom);
        if(this.connectionLost){
            this.statusText.setText("Disconnected from server");
            this.statusText.setVisible(true);
        }else if(!this.hasJoined){
            this.statusText.setText("Connecting...");
            this.statusText.setVisible(true);
        }else if(this.logic.state==="lobby"){
            this.statusText.setText("Waiting for opponent...");
            this.statusText.setVisible(true);
        }else if(this.logic.state==="over"){
            this.showGameOver();
        }else if(this.logic.state==="paused"){
            this.statusText.setText("Game paused");
            this.statusText.setVisible(true);
        }else{
            this.statusText.setVisible(false);
        }
    }
    update(time:number,delta:number){
        const safeDelta=Math.min(delta,50);
        this.updateAttacks(safeDelta);
        if(this.hasJoined){
            this.syncPlayers(safeDelta);
            this.syncBoxes();
            if(this.logic.state==="on"){
                for(const visual of this.visualPlayers){
                    this.handleInput(visual,time);
                }
            }
            this.updateCamera();
        }
        this.updateStatus();
    }
}
export function startGame(selection:Selection,match:MatchStart):Promise<Phaser.Game>{
    const scene=new ArenaScene(selection,match);
    let game:Phaser.Game|undefined;
    return new Promise<Phaser.Game>((resolve,reject)=>{
        scene.onGameReady=()=>resolve(scene.game);
        scene.onGameError=error=>reject(error);
        const config:Phaser.Types.Core.GameConfig={
            type:Phaser.AUTO,
            width:window.innerWidth,
            height:window.innerHeight,
            backgroundColor:"#121923",
            parent:"game-container",
            scale:{mode:Phaser.Scale.RESIZE},
            scene:[scene]
        };
        game=new Phaser.Game(config);
    }).catch(error=>{
        scene.socket.disconnect();
        if(game)game.destroy(true);
        throw error;
    });
}
