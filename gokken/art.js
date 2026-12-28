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

const skies={
    vegas:['#100f32','#271656','#67348c','#e85da4','#ff9d87'],
    ice:['#0c133a','#103861','#0a7f96','#72ead5','#d6ffff'],
    sakura:['#240d37','#6c2766','#b54272','#ff9986','#ffe8b6'],
    beach:['#062854','#115e96','#33acd5','#ffbd8b','#ffe871'],
    moon:['#080b28','#18183e','#352d80','#7e5dfb','#cc9df9'],
    volcano:['#270e36','#511332','#a61d44','#ed502c','#ffbe3c']
}

export function scenery(canvas,theme='vegas') {
    if(!canvas.clientWidth || !canvas.clientHeight) return
    const scale = Math.max(1,Math.round(canvas.clientHeight/106))
    const w=Math.ceil(canvas.clientWidth/scale), h=Math.ceil(canvas.clientHeight/scale)
    const {box,oval,line,star,ctx} = brush(canvas,w,h)
    let seed=217
    const random = n => (seed=seed*16807%2147483647)%n
    const sky=ctx.createLinearGradient(0,0,0,h)
    skies[theme].forEach((c,i)=>sky.addColorStop(i/4,c))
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
    for(let layer=0;layer<=2 && ['vegas','sakura'].includes(theme);layer++) {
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
    if(theme!=='vegas') {
        landscape(theme,{w,h,box,line,oval,star,random})
        return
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

function landscape(theme,{w,h,box,line,oval,star,random}) {
    const horizon=Math.round(h*.59)
    if(theme==='moon') {
        const px=Math.round(w*.79)
        oval(px,horizon-22,27,24,'#5432c0')
        oval(px-2,horizon-24,24,22,'#ac89ff')
        for(let i=0;i<5;i++) line(px-38,horizon-12+i,px+37,horizon-35+i,1,['#402688','#fdb7dc','#ffe6f4','#ffadd6','#462f95'][i])
        for(let x=0;x<w;x++) {
            const y=horizon+Math.round(9*Math.sin(x/22)+5*Math.sin(x/9)+random(3))
            box(x,y,1,h,'#33205e')
            box(x,y,1,2,'#ac80fa')
        }
        for(let i=0;i<w/5;i++) {
            const x=random(w),y=horizon+random(18)
            oval(x,y,random(5)+2,2,'#8760cc')
            oval(x,y,3,1,'#291957')
        }
        for(const x of [w*.06,w*.84]) {
            box(x,horizon-3,26,19,ink)
            oval(x+13,horizon-4,9,10,'#6044bc')
            oval(x+12,horizon-6,7,8,'#49c9da')
            box(x,horizon-6,26,4,ink)
            box(x+18,horizon-26,1,22,ink)
            star(x+18,horizon-26,2,'#f352a5')
        }
    }
    if(theme==='ice' || theme==='volcano') {
        const ice=theme==='ice'
        if(ice) for(let x=0;x<w;x++) {
            const y=Math.round(h*.28+Math.sin(x/29)*9)
            box(x,y,1,10+random(4),'#68ffbc55')
            box(x,y+6,1,3,'#b4ffdb8c')
        }
        for(let j=0;j<3;j++) {
            const peaks=Array.from({length:Math.ceil(w/40)+1},()=>random(16))
            for(let x=0;x<w;x++) {
                const f=x/40, i=Math.floor(f)
                const y=Math.round(horizon-24+11*j+peaks[i]+Math.abs(f-i-.5)*36)
                box(x,y,1,h,(ice?['#4872a4','#25497f','#142454']:['#a22f52','#5c163f','#310f35'])[j])
                box(x,y,1,random(5)+1,ice?'#c3f6ff':'#ff793b')
            }
        }
        if(!ice) {
            for(const x of [w*.12,w*.86]) {
                for(let i=0;i<47;i++) {
                    box(x-i-5,horizon-29+i,i*2+10,1,'#321338')
                    box(x-4-i*.38,horizon-29+i,5,1,'#ff553b')
                    box(x+i*.58,horizon-29+i,3,1,'#ff9f3c')
                }
                oval(x,horizon-29,9,2,'#fff075')
                for(let i=0;i<18;i++) box(x+random(18)-9,horizon-random(18)-32,2,2,'#ffb047')
            }
        } else {
            for(let i=0;i<w/7;i++) {
                const x=random(w),y=horizon+random(9)
                for(let j=0;j<14;j++) box(x-j*.35,y-13+j,1+Math.floor(j*.7),1,j<4?'#aaf4ff':'#081d46')
            }
        }
    }
    if(theme==='beach') {
        box(0,horizon-11,w,h,'#1881b6')
        for(let i=0;i<w;i++) {
            const x=random(w)
            box(x,horizon-11+random(24),random(12)+2,1,Math.abs(x-.23*w)<22?'#fff5b4':'#64e4ff')
        }
        for(const x of [w*.14,w*.78]) {
            for(let i=0;i<18;i++) box(x-i*.64,horizon-31+i,1+i*.65,1,'#fff4dd')
            for(let i=0;i<13;i++) box(x+2,horizon-26+i,i*.65+1,1,'#ff5b73')
            box(x-13,horizon-12,25,4,ink)
        }
        for(let i=0;i<7;i++) {
            const x=random(w),y=random(16)+horizon-35
            line(x,y,x+3,y+3,1,ink)
            line(x+3,y+3,x+7,y-1,1,ink)
        }
    }
    if(theme==='sakura') {
        for(const [x,sign] of [[0,1],[w,-1]]) {
            line(x,horizon+4,x+sign*7,horizon-34,6,ink)
            line(x,horizon-16,x+sign*27,horizon-22,4,ink)
            for(let i=0;i<14;i++) {
                const px=x+sign*random(38),py=horizon-random(19)-16
                oval(px,py,11,7,'#c73672')
                oval(px,py-4,9,6,'#ff81b4')
                oval(px-1,py-6,6,3,'#ffd3dc')
            }
        }
        for(let i=0;i<w/3;i++) box(random(w),random(horizon),2,1,'#ffbcd7')
    }
}

// Small original pixel portraits for the six opponents in Boss Rush.
export function bossArt(canvas,index) {
    const {box,oval,line,star}=brush(canvas,42,38)
    const [base,dark,hi]=[
        ['#78ec9b','#148278','#d5ff78'],['#65cffa','#3250ba','#dafaff'],
        ['#ffe878','#ed5931','#fffcc9'],['#ff80ad','#ab247f','#ffcfde'],
        ['#ab8aff','#6226a0','#fff2c4'],['#fb553d','#8a1437','#ffc551']
    ][index]
    const mirror=(x,y,w,h,color)=>{box(x,y,w,h,color);box(42-x-w,y,w,h,color)}
    if(index===4) {
        for(const x of [9,32]) {
            oval(x,15,8,11,ink)
            oval(x,15,6,9,hi)
            oval(x,15,4,6,dark)
            oval(x,26,6,7,base)
        }
    }
    if(index===3 || index===0) {
        for(let i=0;i<4;i++) {
            mirror(1+i,30-i,11-i,5,ink)
            mirror(2+i,30-i,9-i,3,dark)
        }
    }
    if(index===0 || index===4) {
        line(12,5,18,16,2,ink)
        line(28,5,22,16,2,ink)
        mirror(10,3,5,5,hi)
    }
    if([1,2,5].includes(index)) {
        const n=index===2?6:3
        for(let i=0;i<n;i++) {
            const x=7+(25/(n-1))*i
            const y=i%2?3:6
            box(x-2,y-2,7,16,ink)
            box(x,y,4,13,hi)
            box(x+2,y,2,13,index===2?'#ff9a19':dark)
        }
    }
    oval(21,22,15,12,ink)
    oval(21,21,13,11,dark)
    oval(21,19,12,9,base)
    if(index===5) {
        mirror(3,5,4,10,hi)
        mirror(5,12,8,5,hi)
        star(20,9,4,hi)
    }
    mirror(9,17,11,7,ink)
    mirror(11,19,6,4,hi)
    mirror(15,19,2,3,dark)
    if(index>1) for(let i=0;i<4;i++) mirror(8+i*3,14+i,4,4,ink)
    box(16,26,10,3,ink)
    mirror(17,26,2,2,'#fff')
    mirror(7,28,5,4,base)
    if(index===1) mirror(10,24,3,5,hi)
    star(6,7,2,hi)
}
