import Phaser from "phaser";
import {io} from "socket.io-client";
import {drawRock,drawRockFrame} from "./rock.js";
import {drawPaper} from "./paper.js";
import {drawScissors} from "./scissor.js";
import type {Player,Box,Elem,Direction,GameState} from "../backend/game.ts";
const SERVER_URL=(import.meta as ImportMeta&{env:{VITE_SERVER_URL?:string}}).env.VITE_SERVER_URL||`${window.location.protocol}//${window.location.hostname}:3000`;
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
    facing:Direction;
    runTime:number;
    scaleX:number;
    scaleY:number;
    angle:number;
};
class ArenaScene extends Phaser.Scene{
    socket=io(SERVER_URL,{autoConnect:false,reconnection:false});
    logic:NetState={
        state:"lobby",
        players:[],
        boxes:[],
        winner:null
    };
    selection:Selection;
    onGameReady?:()=>void;
    onGameError?:(error:unknown)=>void;
    visualPlayers:VisualPlayer[]=[];
    boxVisuals=new Map<number,Phaser.GameObjects.Container>();
    statusText!:Phaser.GameObjects.Text;
    hasJoined=false;
    connectionLost=false;
    lastMoveTime=-Infinity;
    lastDx=0;
    lastDy=0;
    constructor(selection:Selection){
        super("Arena");
        this.selection=selection;
    }
    create(){
        try{
            this.createGame();
        }catch(error){
            this.onGameError?.(error);
        }
    }
    createGame(){
        this.statusText=this.add.text(0,0,"Connecting...",{
            fontSize:"32px",
            color:"#ffffff",
            backgroundColor:"#202b3a",
            padding:{x:20,y:15}
        });
        this.statusText.setOrigin(0.5);
        this.statusText.setScrollFactor(0);
        this.statusText.setDepth(100);
        this.socket.on("connect",()=>{
            this.socket.emit("join",this.selection.element);
        });
        this.socket.on("joined",({width,height}:{width:number,height:number})=>{
            try{
                this.createArena(width,height);
                this.cameras.main.setBounds(0,0,width,height);
                this.cameras.main.centerOn(width/2,height/2);
                this.hasJoined=true;
                this.onGameReady?.();
            }catch(error){
                this.onGameError?.(error);
            }
        });
        this.socket.on("gameState",(state:NetState)=>{
            this.logic=state;
        });
        this.socket.on("joinError",message=>{
            this.onGameError?.(new Error(message));
        });
        this.socket.on("connect_error",error=>{
            this.onGameError?.(error);
        });
        this.socket.on("disconnect",()=>{
            this.connectionLost=true;
            if(!this.hasJoined){
                this.onGameError?.(new Error("Disconnected from server"));
            }
        });
        this.events.once("shutdown",()=>this.socket.disconnect());
        this.events.once("destroy",()=>this.socket.disconnect());
        this.socket.connect();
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
        return{
            id:player.id,
            element:player.element,
            graphics:character,
            label,
            keys,
            attackKey,
            dashKey,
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
        }
        if(Phaser.Input.Keyboard.JustDown(visual.dashKey)){
            this.socket.emit("dash",visual.facing);
        }
    }
    animatePlayer(visual:VisualPlayer,moving:boolean,delta:number){
        const character=visual.graphics;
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
export function startGame(chosenPlayers:Selection[]):Promise<Phaser.Game>{
    if(chosenPlayers.length===0||chosenPlayers.length>2){
        return Promise.reject(new Error("Select a character"));
    }
    const scene=new ArenaScene(chosenPlayers[0]);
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
            scale:{
                mode:Phaser.Scale.RESIZE
            },
            scene:[scene]
        };
        game=new Phaser.Game(config);
    }).catch(error=>{
        scene.socket.disconnect();
        if(game)game.destroy(true);
        throw error;
    });
}