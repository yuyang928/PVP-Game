

function drawCurvedShape(graphics, start, curves) {
    const points = [{ x: start[0], y: start[1] }];

    let x0 = start[0];
    let y0 = start[1];

    for (const curve of curves) {
        const [x1, y1, x2, y2, x3, y3] = curve;

        for (let i = 1; i <= 20; i++) {
            const t = i / 20;
            const u = 1 - t;

            points.push({
                x: u ** 3 * x0
                    + 3 * u ** 2 * t * x1
                    + 3 * u * t ** 2 * x2
                    + t ** 3 * x3,

                y: u ** 3 * y0
                    + 3 * u ** 2 * t * y1
                    + 3 * u * t ** 2 * y2
                    + t ** 3 * y3
            });
        }

        x0 = x3;
        y0 = y3;
    }

    graphics.fillPoints(points, true);

    return points;
}


export function drawScissors(scene, x, y) {

    const scissors = scene.add.graphics();

    // left blade
    scissors.fillStyle(0xb4becd);
    scissors.lineStyle(2.5, 0x657389);

    const leftBlade = [
        { x: 5, y: -7 },
        { x: 16, y: 5 },
        { x: -39, y: 62 },
        { x: -34, y: 39 },
        { x: -6, y: -4 }
    ];

    scissors.fillPoints(leftBlade, true);
    scissors.strokePoints(leftBlade, true);

    // right blade
    scissors.fillStyle(0xe0e7ef);

    const rightBlade = [
        { x: -5, y: -7 },
        { x: -16, y: 5 },
        { x: 39, y: 62 },
        { x: 34, y: 39 },
        { x: 6, y: -4 }
    ];

    scissors.fillPoints(rightBlade, true);
    scissors.strokePoints(rightBlade, true);

    
    scissors.lineStyle(2, 0xf4f7fb);
    scissors.lineBetween(5, 8, -34, 53);
    scissors.lineBetween(-5, 8, 34, 53);

    
    scissors.fillStyle(0xdd666b);
    scissors.lineStyle(3, 0xa73a44);

    const rightHandle = drawCurvedShape(
        scissors,
        [12, -38],
        [
            [14, -54, 35, -59, 44, -46],
            [55, -33, 48, -17, 34, -13],
            [23, -10, 15, 1, 7, 10],
            [0, 15, -10, 8, -6, 1],
            [3, -10, 9, -22, 12, -38]
        ]
    );

    scissors.strokePoints(rightHandle, true);

    // larger left handle
    scissors.fillStyle(0xdd666b);

    const leftHandle = drawCurvedShape(
        scissors,
        [-8, -41],
        [
            [-16, -60, -44, -65, -54, -48],
            [-65, -28, -52, -8, -32, -8],
            [-18, -8, -12, 0, -5, 9],
            [0, 14, 9, 10, 10, 4],
            [10, -1, 0, -9, -4, -23],
            [-6, -30, -5, -35, -8, -41]
        ]
    );

    scissors.strokePoints(leftHandle, true);

    
    scissors.fillStyle(0xfff7f7);

    drawCurvedShape(
        scissors,
        [-16, -39],
        [
            [-22, -52, -42, -53, -47, -39],
            [-53, -25, -42, -17, -31, -18],
            [-17, -19, -11, -29, -16, -39]
        ]
    );

    
    drawCurvedShape(
        scissors,
        [21, -38],
        [
            [23, -48, 35, -49, 39, -40],
            [44, -30, 35, -21, 28, -23],
            [20, -24, 18, -31, 21, -38]
        ]
    );

    
    scissors.fillStyle(0x252b36);

    
    scissors.fillRoundedRect(-37, -43, 13, 20, 3);

    
    scissors.fillRoundedRect(26, -42, 9, 15, 3);

    
    scissors.fillStyle(0x657389);
    scissors.fillCircle(0, 5, 12);

    
    scissors.fillStyle(0xdce3ec);
    scissors.fillCircle(0, 5, 9);

    
    scissors.lineStyle(3, 0x657389);
    scissors.lineBetween(-5, 5, 5, 5);

    
    scissors.setPosition(x, y);

    return scissors;
}
