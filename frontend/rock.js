export function drawRock(scene, x, y) {

    const rock = scene.add.graphics();

    drawRockFrame(rock);

    rock.setPosition(x, y);

    return rock;
}


export function drawRockFrame(rock, stride = 0) {

    rock.clear();

    // feet
    rock.fillStyle(0x505967);

    rock.fillRoundedRect(
        -36 + stride,
        35 - Math.max(0, stride),
        24, 27, 8
    );

    rock.fillRoundedRect(
        12 - stride,
        35 - Math.max(0, -stride),
        24, 27, 8
    );

    
    rock.fillStyle(0x697381);
    rock.fillCircle(-55, 10, 15);
    rock.fillCircle(55, 10, 15);

    
    rock.fillStyle(0x8992a0);
    rock.lineStyle(4, 0x424b59);

    const body = [
        {x: -50, y: 20},
        {x: -56, y: -20},
        {x: -30, y: -50},
        {x: 15, y: -56},
        {x: 47, y: -30},
        {x: 56, y: 19},
        {x: 30, y: 45},
        {x: -30, y: 45}
    ];

    rock.fillPoints(body, true);
    rock.strokePoints(body, true);

   
    rock.fillStyle(0xb6bfca);
    rock.fillPoints([
        {x: -56, y: -20},
        {x: -13, y: -24},
        {x: 15, y: -56},
        {x: -30, y: -50}
    ], true);

    
    rock.lineStyle(3, 0x697381);
    rock.lineBetween(-13, -24, 2, 16);
    rock.lineBetween(2, 16, -30, 45);
    rock.lineBetween(2, 16, 56, 19);

    
    rock.fillStyle(0x222831);
    rock.fillRoundedRect(-26, -13, 13, 19, 3);
    rock.fillRoundedRect(13, -13, 13, 19, 3);

    
    rock.lineStyle(5, 0x424b59);
    rock.lineBetween(-30, -23, -9, -17);
    rock.lineBetween(9, -17, 30, -23);

    
    rock.lineStyle(4, 0x222831);
    rock.lineBetween(-12, 25, 12, 25);
}
