// Alles op een klein raster tekenen, de browser vergroot met hele pixels.
const ink = '#160e30'
function brush(canvas, width, height) {
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    const box = (x,y,w,h,c) => {
        ctx.fillStyle = c
        ctx.fillRect(Math.round(x),Math.round(y),w,h)
    }
    function oval(x,y,w,h,c) {
        for (let i=-h; i<=h; i++) {
            const r = Math.round(w*Math.sqrt(1-i*i/(h+.35)**2))
            box(x-r,y+i,2*r+1,1,c)
        }
    }
    function line(x,y,X,Y,size,c) {
        const steps = Math.max(Math.abs(X-x),Math.abs(Y-y),1)
        for(let i=0;i<=steps;i++) box(x+(X-x)*i/steps,y+(Y-y)*i/steps,size,size,c)
    }
    function star(x,y,r,color) {
        box(x-r,y,2*r+1,1,color)
        box(x,y-r,1,2*r+1,color)
        if(r>=3) box(x-1,y-1,3,3,color)
        box(x,y,1,1,'#fffada')
    }
    return {box,oval,line,star,ctx}
}

export function brain(canvas,shocked=false) {
    const {box,oval,line,star} = brush(canvas,78,56)
    // Tuxedo, shirt and bow tie
    oval(38,53,24,16,ink)
    oval(38,55,22,16,'#42346d')
    for(let i=0;i<11;i++) {
        box(21+i,45+i,36-2*i,1,'#271d46')
        box(29+i,45+i,20-2*i,1,'#fff2dc')
    }
    const lobes = [[18,24,9,10],[24,15,10,9],[33,11,8,8],[44,11,8,9],[54,15,9,9],[60,24,9,10],[56,33,8,8],[46,38,9,7],[32,38,10,7],[22,33,9,8],[39,27,19,16]]
    for (const [expand,color] of [[2,ink],[0,'#ba346e'],[-2,'#ff6795']]) {
        for (const [x,y,w,h] of lobes) oval(x,y+expand,w+expand,h+expand,color)
    }
    for (const [x,y] of lobes.slice(0,5)) {
        oval(x-1,y-2,6,5,'#ff99b2')
        box(x-3,y-6,5,2,'#ffd3ce')
        box(x-5,y-4,2,2,'#ffd3ce')
    }
    const grooves = [
        [[39,3],[37,7],[37,11],[40,14],[40,17]],
        [[25,8],[28,10],[28,14],[25,16],[22,16],[20,19]],
        [[28,12],[32,12]], [[49,6],[51,10],[48,13],[45,13]],
        [[51,10],[55,10]], [[54,15],[54,18],[58,20]],
        [[15,14],[18,16],[18,18]], [[18,32],[22,32],[24,35]],
        [[30,36],[28,38],[28,42]], [[56,36],[52,36],[50,39]],
        [[39,42],[39,46]], [[59,31],[63,31],[65,28]]
    ]
    for(const points of grooves) for(let j=1;j<points.length;j++) line(...points[j-1],...points[j],2,'#cb3a71')
    if(shocked) {
        for(const x of [27,51]) {
            oval(x,25,10,9,ink)
            oval(x,25,8,7,'#fff8e6')
            oval(x,26,3,4,ink)
            box(x,23,2,2,'#fff')
            box(x-6,32,4,8,'#55d8ff')
            box(x-6,33,1,6,'#a8feff')
        }
        oval(39,38,5,4,ink)
        box(37,39,5,2,'#ff5773')
    } else {
        // Deal-with-it shades
        box(12,21,54,4,ink)
        for (const x of [16,41]) {
            box(x,22,21,6,ink)
            box(x+2,28,17,3,ink)
            box(x+5,31,11,2,ink)
            box(x+2,23,17,4,'#352655')
            line(x+6,23,x+3,26,2,'#fffced')
            line(x+11,23,x+6,28,2,'#b1e6ff')
        }
        star(59,22,4,'#fffced')
        for (let i=0;i<6;i++) box(33+i,35+i,14-i*2,1,ink)
        box(35,36,9,1,'#fff')
        box(38,38,4,2,'#f15675')
    }
    for(const x of [30,41]) {
        box(x,46,8,8,ink)
        box(x+1,47,6,5,'#ec2456')
        box(x+2,47,4,2,'#ff8667')
    }
    box(36,47,7,6,ink)
    box(37,48,5,3,'#ff4e57')
    for(const x of [11,66]) {
        oval(x,52,10,6,ink)
        for(let i=-1;i<=1;i++) {
            oval(x+i*5,51+Math.abs(i),3,4,'#beb6e8')
            oval(x+i*5,50+Math.abs(i),2,3,'#fff8e6')
        }
    }
}

export function scenery(canvas) {
    const scale = Math.max(2,Math.round(canvas.clientHeight/106))
    const w=Math.ceil(canvas.clientWidth/scale), h=Math.ceil(canvas.clientHeight/scale)
    const {box,oval,line,star,ctx} = brush(canvas,w,h)
    let seed=217
    const random = n => (seed=seed*16807%2147483647)%n
    const sky=ctx.createLinearGradient(0,0,0,h)
    ;['#100f32','#271656','#67348c','#e85da4','#ff9d87'].forEach((c,i)=>sky.addColorStop(i/4,c))
    box(0,0,w,h,sky)
    for (let i=0;i<w*.46;i++) {
        const x=random(w),y=random(h*.63|0)
        if(i%11===1) star(x,y,random(2)+1,'#ffc6ef')
        else box(x,y,1,1,['#ae83de','#ffeecc','#9550a4'][i%3])
    }
    const moon = Math.round(.23*w)
    const yMoon = Math.round(.51*h)
    oval(moon,yMoon,21,21,'#fd7a9633')
    oval(moon,yMoon,18,18,'#ff849744')
    oval(moon,yMoon,15,15,'#ffad68')
    for(let i=-14;i<=12;i++) {
        const r=Math.round(Math.sqrt(225-i*i))
        box(moon-r,yMoon+i,r*2+1,1,i<0?'#ffe38b':i%4===0?'#db5995':'#ff9675')
    }
    for(let i=0;i<w/12;i++) {
        const x=random(w), y=h*.43+random(29)
        for(let j=0;j<5;j++) box(x+random(25),y+random(5),6+random(22),1+random(3),'#ea74aa55')
    }
    for(let layer=0;layer<=2;layer++) {
        for (let x=-2;x<w;) {
            const bw=7+random(12)
            const y=Math.round(h*(.51+layer*.09)+random(29)-Math.abs(x/w-.5)*16)
            const col=['#7b3885','#442162','#221643'][layer]
            box(x,y,bw,h,col)
            if(random(3)) {
                box(x+2,y-3,bw-5,4,col)
                box(x+3,y-9,1,9,col)
                box(x+3,y-9,1,1,'#ff6e9d')
            }
            box(x,y,1,60,layer===2?'#49236c':'#a54699')
            for(let a=2;a<bw-1;a+=3) for(let b=y+2;b<h;b+=4) if(!random(3))
                box(x+a,b,1+random(2),2,['#ff71bc','#ffb77c','#9052cb','#49c9da'][random(4)])
            x+=bw+random(3)
        }
    }
    // Neonhotel
    const tx=Math.floor(w*.81), ty=Math.floor(h*.52)
    box(tx,ty,24,h,'#20133d')
    box(tx+4,ty-3,16,3,'#231643')
    box(tx+11,ty-13,1,12,ink)
    star(tx+11,ty-13,1,'#ff769e')
    for(let i=0;i<9;i++) box(tx+2,ty+3+i*4,20,1,'#7244b2')
    box(tx-2,ty+1,28,13,'#fe4c9d')
    box(tx-1,ty+2,26,11,'#4e174c')
    for(let i=0;i<3;i++) {
        box(tx+2+i*7,ty+4,6,2,'#ffab98')
        line(tx+6+i*7,ty+6,tx+3+i*7,ty+9,2,'#ff76aa')
    }
    function palm(x,y,dir) {
        for (let i=0;i<=h-y;i++) box(x-dir*i*i/185,y+i,3+Math.floor(i/17),2,ink)
        for(const [dx,dy] of [[-30,4],[-22,16],[-6,21],[14,18],[33,8],[23,-7],[-19,-10],[3,-13]]) {
            for(let i=0;i<=24;i++) {
                const f=i/24
                const px=x+dir*dx*f, py=y+dy*f-34*f*(1-f)
                box(px,py,2,2,ink)
                if(i%3!==0) line(px,py,px+dir*Math.sign(dx)*3,py+Math.round(8*(1-f)),2,ink)
            }
        }
    }
    palm(w*.075,h*.42,1)
    palm(w*.938,h*.37,-1)
    if(w>360) {palm(w*.136,h*.65,1);palm(w*.88,h*.62,-1)}
}

const letters = {
    B:'111110/110011/110011/111110/110011/110011/111110',
    R:'111110/110011/110011/111110/111100/110110/110011',
    A:'011110/110011/110011/111111/110011/110011/110011',
    I:'1111/0110/0110/0110/0110/0110/1111',
    N:'110011/111011/111011/111111/110111/110111/110011',
    O:'011110/110011/110011/110011/110011/110011/011110',
    T:'111111/111111/001100/001100/001100/001100/001100',
    L:'11000/11000/11000/11000/11000/11000/11111',
    C:'011110/110011/110000/110000/110000/110011/011110',
    K:'110011/110011/110110/111100/110110/110011/110011',
    J:'011111/000011/000011/000011/110011/110011/011110'
}
export function logo(canvas) {
    const {box,star} = brush(canvas,222,70)
    function word(text,y,size,colors) {
        const rows=Array.from(text,c=>letters[c].split('/'))
        const width=rows.reduce((n,r)=>n+r[0].length*size+4,-4)
        for(const [pad,depth,color] of [[3,5,ink],[3,0,ink],[0,4,colors[0]],[0,2,colors[1]],[0,0,null]]) {
            let x=(222-width)/2
            for(const glyph of rows) {
                glyph.forEach((row,i)=>Array.from(row,(pixel,j)=>{
                    if(pixel==='1') box(x+j*size-pad,y+i*4-pad+depth,size+pad*2,4+pad*2,color||colors[i<1?2:i<5?3:4])
                }))
                x+=glyph[0].length*size+4
            }
        }
    }
    box(25,4,172,33,ink)
    box(16,35,191,32,ink)
    word('BRAINROT',3,3,['#622877','#bd57ae','#fffcf9','#fff1e0','#ffd3e4'])
    word('BLACKJACK',34,3,['#9b3346','#f16431','#fff6ae','#ffdf40','#ffaf23'])
    for(const x of [21,201]) {
        star(x,16,5,'#ffdb41')
        star(x===21?11:211,25,2,'#fffde6')
    }
}

export function chip(canvas,index) {
    const {box,oval}=brush(canvas,37,39)
    const [main,light,dark,shadow]=[
        ['#268fee','#66ecff','#1157b7','#132f76'],
        ['#8b4ceb','#dd9fff','#5e2ac6','#391b87'],
        ['#ee375c','#ff8d97','#ae1646','#701532'],
        ['#129e7b','#4effb4','#007768','#094148'],
        ['#f68a1f','#ffe966','#cf511a','#762913']
    ][index]
    oval(18,21,18,17,ink)
    oval(18,21,16,16,shadow)
    oval(18,17,18,17,ink)
    oval(18,17,16,16,main)
    for(let i=0;i<8;i++) {
        const angle=i*Math.PI/4
        box(16+Math.sin(angle)*13,15+Math.cos(angle)*13,5,5,'#fff3df')
    }
    oval(18,17,12,12,dark)
    oval(18,17,11,11,light)
    oval(18,18,10,10,main)
    box(15,1,7,1,light)
}

export function piles(canvas) {
    const {box,oval,star}=brush(canvas,105,66)
    function pile(x,y,n,base,dark,edge,light,coin=false) {
        const width=coin?11:16
        oval(x,y+3,width+4,6,'#04262e66')
        for(let i=0;i<n;i++) {
            const top=y-i*(coin?4:6)
            oval(x,top,width+1,8,ink)
            oval(x,top,width,7,dark)
            for(let a=-1;a<=1;a++) box(x-2+a*(width-5),top,coin?2:4,a?6:7,edge)
            oval(x,top-4,width+1,6,ink)
            oval(x,top-4,width,5,base)
            if(!coin) {
                for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++)
                    box(x-2+a*(b?10:14),top-5+b*4,4,2,light)
            }
            oval(x,top-4,width-4,3,dark)
            oval(x,top-4,width-5,2,base)
        }
    }
    const red=['#ff4774','#9d1c55','#ffa0ae','#fff3dc']
    const blue=['#53ccff','#2e449a','#94afea','#fff3dc']
    const gold=['#ffe661','#bc5926','#ffb22e','#fffac8',true]
    pile(23,42,6,...blue)
    pile(54,44,5,...red)
    pile(32,54,3,...red)
    pile(73,54,2,...gold)
    pile(89,43,1,...gold)
    star(13,3,3,'#fff6b0')
    star(81,48,3,'#fffed4')
}
