import Phaser from "phaser";

const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 500,
    backgroundColor: "#202b3a",

    scene: {
        create: create
    }
};

function create() {
    this.add.circle(400, 250, 50, 0x999999);
}

const game = new Phaser.Game(config);