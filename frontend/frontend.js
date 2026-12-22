import Phaser from "phaser";
import { drawRock, drawRockFrame } from "./rock.js";
import { drawPaper } from "./paper.js";
import { drawScissors } from "./scissor.js";

const config = {
    type: Phaser.AUTO,
    width: 2000,
    height: 3000,
    backgroundColor: "#202b3a",

    scene: {
        create: create,
        update: update
    }
};

function create() {

    
    this.rock = drawRock(this, 500, 1500);

    
    this.wKey = this.input.keyboard.addKey('W');
    this.aKey = this.input.keyboard.addKey('A');
    this.sKey = this.input.keyboard.addKey('S');
    this.dKey = this.input.keyboard.addKey('D');

    this.runTime = 0;
}

function update(time, delta) {

    const speed = 220;

    let dx = 0;
    let dy = 0;

    
    if (this.dKey.isDown) {
        dx += 1;
    }

    
    if (this.aKey.isDown) {
        dx -= 1;
    }

    
    if (this.wKey.isDown) {
        dy -= 1;
    }

   
    if (this.sKey.isDown) {
        dy += 1;
    }

    
    if (dx !== 0 || dy !== 0) {

        const length = Math.sqrt(dx * dx + dy * dy);

        this.rock.x += (dx / length) * speed * delta / 1000;
        this.rock.y += (dy / length) * speed * delta / 1000;

        this.runTime += delta;

        const stride = Math.sin(this.runTime * 0.015) * 15;

        drawRockFrame(this.rock, stride);

    } else {

        this.runTime = 0;
        drawRockFrame(this.rock, 0);
    }

    
    this.rock.x = Phaser.Math.Clamp(
        this.rock.x, 70, config.width - 70
    );

   
    this.rock.y = Phaser.Math.Clamp(
        this.rock.y, 58, config.height - 62
    );
}

new Phaser.Game(config);