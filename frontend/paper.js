
export function drawPaper(scene, x, y) {

    const paper = scene.add.graphics();

    
    paper.lineStyle(9, 0xba9e65);
    paper.lineBetween(-35, -5, -55, 15);
    paper.lineBetween(35, -5, 55, 15);

    
    paper.fillStyle(0xbca16c);
    paper.fillRoundedRect(-26, 37, 19, 25, 6);
    paper.fillRoundedRect(7, 37, 19, 25, 6);

    
    paper.fillStyle(0xf5e8c4);
    paper.lineStyle(3, 0xbca16c);

    const body = [
        {x: -36, y: -56},
        {x: 13, y: -56},
        {x: 36, y: -33},
        {x: 36, y: 46},
        {x: -36, y: 46}
    ];

    paper.fillPoints(body, true);
    paper.strokePoints(body, true);

    
    paper.fillStyle(0xd8c28e);
    paper.lineStyle(2, 0xbca16c);

    const fold = [
        {x: 13, y: -56},
        {x: 13, y: -33},
        {x: 36, y: -33}
    ];

    paper.fillPoints(fold, true);
    paper.strokePoints(fold, true);

    
    paper.lineStyle(3, 0xfff7e2);
    paper.lineBetween(-27, -44, -27, 36);
    paper.lineBetween(-27, 36, 27, 36);

    
    paper.fillStyle(0x43392e);
    paper.fillRoundedRect(-23, -14, 11, 17, 3);
    paper.fillRoundedRect(12, -14, 11, 17, 3);

    
    paper.lineStyle(3, 0x796342);
    paper.lineBetween(-24, -23, -10, -26);
    paper.lineBetween(10, -26, 24, -23);

    
    paper.lineStyle(3, 0x43392e);
    paper.beginPath();
    paper.arc(0, 16, 10, 0, Math.PI, false);
    paper.strokePath();

    
    paper.fillStyle(0xe9aa94, 0.7);
    paper.fillCircle(-25, 12, 5);
    paper.fillCircle(25, 12, 5);

    
    paper.setPosition(x, y);

    return paper;
}

