// Celestial | 48 x 48, bottom-center pivot. All four travelers share an articulated rig.
const drawTraveler = (() => {
  const ink = '#19142b', leather = '#522637', boot = '#915044', edge = '#d78452',
        metal = '#ae5a33', gold = '#ffb646', glint = '#fff1a0', eye = '#2b1629';
  const cast = [
    ['541534 912142 ca253b f64741 ff8060', '753544 c2632e ffab2c ffe276', '21152c 3b1f34 6f3540 ae5142 f48b54', 'a24b42 df7453 ffae6f ffda99'],
    ['122940 115363 0a827b 24c194 6ff4bb', '75334b b33151 f75165 ffaa74', '152139 25304a 384766 476082 7fa9ac', '7a343c b85a45 e88b55 ffbb79'],
    ['352046 513086 8449c0 ac73f9 f9acff', '1a4669 147d94 32e0d3 a3ffda', '603653 9c5f79 d49c9d ffddbf fff3dc', 'ad535e e67b69 ffb787 ffdfad'],
    ['4a3c62 846f84 bdaba4 f6deab fff7de', '342348 553271 a24895 f7899d', '5b212e 912e34 da4530 ff7638 ffc359', '672c39 924345 c8674b f59558']
  ].map(r=>r.map(s=>s.split(' ').map(c=>'#'+c)));
  function frame(style, wind, breath, blink, step, sway, brace) {
    const [c,s,h,f] = cast[style];
    const a = Array.from({length:48},()=>Array(48));
    const dot=(color,x,y)=>{ if(a[y] && x>=0 && x<48) a[y][x]=color };
    function box(color,x,y,w=1,t=1){
      for(let row=y;row<y+t;row++)for(let i=x;i<x+w;i++)dot(color,i,row);
    }
    function line(color,x,y,...points){
      for(let k=0;k<points.length;k+=2) {
        const dx=points[k]-x,dy=points[k+1]-y,n=Math.max(1,Math.abs(dx),Math.abs(dy));
        for(let j=0;j<=n;j++)dot(color,x+Math.round(j*dx/n),y+Math.round(j*dy/n));
        x+=dx; y+=dy;
      }
    }
    function poly(color,...v){
      const n=v.length;
      for(let y=0;y<48;y++){
        const xs=[];
        for(let j=n-2,i=0;i<n;j=i,i+=2) {
          const ay=v[j+1],by=v[i+1];
          if((ay>y)!=(by>y))xs.push(v[i]+(v[j]-v[i])*(y-by)/(ay-by));
        }
        xs.sort((x,y)=>x-y);
        for(let i=0;i<xs.length;i+=2)for(let x=Math.ceil(xs[i]);x<=xs[i+1];x++)dot(color,x,y);
      }
      line(color,...v,v[0],v[1]);
    }
    function stamp(x,y,pal,rows) {
      rows.forEach((r,j)=>{for(let i=0;i<r.length;i++)if(pal[r[i]])dot(pal[r[i]],x+i,y+j)});
    }
    const b=breath, w=wind, t=step;
    // Windblown cloak, lining and hem.
    poly(ink,20,22+b,29,23+b,34,39,31,42,26,42,23,44,17,43,13,44,5+w,41-t,8+w,36-t,11,32-t,14,26+b);
    poly(c[0],21,24+b,28,24+b,33,39,29,41,23,42,14,43,7+w,40-t,13,32,15,27+b);
    poly(c[1],17,24+b,25,24+b,21,36,14,41-t,7+w,40-t,14,31);
    poly(c[2],16,25+b,21,26+b,18,32,12,38-t,8+w,39-t,13,32-t);
    poly(c[3],16,25+b,18,25+b,14,34-t,10+w,37-t,14,30-t);
    line(c[4],15,27+b,13,32-t,10+w,36-t);
    line(c[0],18,33,15,38-t,12,40-t);
    line(gold,8+w,40-t,12,41-t,14,41-t,16,40-t);
    dot(glint,11,40-t);
    // Boot silhouettes.
    function shoe(x,y) {
      stamp(x,y,{'#':ink,a:leather,b:boot,c:edge,d:gold},[
        '######..','#aaaa#..','#cdbb#..','#babaa#.','#babbc##','#baaaab#','########'
      ]);
    }
    if(brace<0){shoe(17,41);shoe(29,37)}
    else if(brace>0){shoe(13,37);shoe(25,41)}
    else {shoe(17-2*t,41-3*t);shoe(25+2*t,41-t)}
    poly(ink,19,30+b,28,30+b,32,40-t,28,42-t,21,42,16,40-t);
    poly('#39304b',20,32+b,27,32+b,31,39-t,27,41-t,19,40-t);
    poly('#61506a',26,33+b,28,34+b,31,39-t,27,39-t);
    poly(c[1],19,25+b,29,26+b,30,33+b,32,38-t,27,39-t,25,34+b,22,40-t,17,39-t);
    poly(c[3],26,26+b,28,26+b,30,34+b,31,37-t,28,37-t);
    line(gold,26,31+b,28,38-t,31,37-t);
    box(leather,19,32+b,11,3);box(boot,23,32+b,7);box(metal,25,32+b,3,3);box(glint,25,32+b,3);box(gold,25,33+b,2,2);dot(leather,26,33+b);
    // Trailing ribbons. Wave offset travels down each tail.
    poly(ink,19,22+b,17,25+b,12,28,7,29+w,1,27+w,5,26+w,8,26+w,12,24);
    poly(s[1],17,23+b,12,27,7,28+w,4,27+w,9,26+w,12,25);
    line(s[2],14,25,10,27+w,7,27+w);
    poly(ink,19,21+b,15,25+b,10,25+b,5,22-w,1,23-w,3,20-w,7,19-w,13,22,17,20+b);
    poly(s[1],18,22+b,14,24+b,10,24+b,6,21-w,3,21-w,7,20-w,13,23);
    line(s[2],4,21-w,7,20-w,11,23,14,23+b,17,22+b);line(s[3],6,20-w,8,21-w);
    // Traveler's jacket, far arm, hand and lantern held clear of the silhouette.
    stamp(28,26+b,{'#':ink,a:c[0],d:c[2],e:c[3],f:c[4],b:leather,g:gold,i:f[2],j:f[3]},[
      '####......','aed##...##','aeefd##jji','daeeeg#ii#','#addaib##.','.##aab#...','...###....'
    ]);
    const X=37+sway,Y=32+b-t;
    line(ink,36,28+b,X+3,Y-2,X+5,Y,X+5,Y+2);line(gold,37,28+b,X+3,Y-3);
    stamp(X,Y,{'#':ink,a:leather,b:metal,c:gold,d:glint,e:'#fffde1',f:'#ff8224'},[
      '..###..','.##.##.','.cbcc#.','##ddd##','#bcdcb#','#fdeef#','#deeed#','#feeed#','#bcddb#','.##c##.','..#b#..','...#...'
    ]);
    // Front arm, mitt and brooch.
    if(brace){
      // Throw the free arm up when slipping, or reach out to break a fall.
      const x=brace<0?9:27,y=brace<0?19:27;
      line(ink,18,25,x,y-2,x-1,y+3,17,31);
      poly(c[1],18,26,x,y-1,x,y+2,17,30);
      line(c[4],17,26,x,y-1);
      stamp(x-2,y-3,{'#':ink,a:boot,b:edge,c:gold},['.###.','#baa#','#baa#','#aaa#','#ccc#','.###.']);
    }else stamp(16,26+b,{'#':ink,a:c[0],d:c[1],e:c[2],f:c[3],g:c[4],h:gold,i:f[2],j:leather,k:boot},[
      '..#####..','.#fggfe#.','#dfffefd#','#dfefed##','#deeeda#.','#dddee#..','.#adeh#..','.#hahj#..','..#kkji#.','..#kjji#.','...####..'
    ]);
    // Silhouettes for alternate hairstyles.
    if(style===1) {
      poly(ink,18,11+b,12,8+b,9,4+b,10,1+b,15,0+b,19,1+b,22,5+b,21,9+b);
      poly(h[1],17,10+b,12,7+b,10,4+b,12,2+b,16,1+b,19,3+b,20,7+b);
      line(h[3],11,5+b,13,2+b,17,2+b);line(gold,14,8+b,17,6+b,21,6+b);
    }
    if(style===2) {
      poly(ink,21,10+b,17,23+b,12,26+b,9,24+b,11,23+b,7,23+b,11,18+b,11,13+b,16,9+b);
      poly(h[1],18,12+b,16,23+b,12,24+b,11,24+b,15,20+b,10,22+b,12,18+b,13,14+b);
      line(h[3],14,12+b,12,18+b,10,21+b);
    }
    if(style===3) {
      poly(ink,21,13+b,14,21+b,11,18+b,13,17+b,9,16+b,12,13+b,9,10+b,12,8+b,11,6+b,16,4+b,20,8+b);
      poly(h[1],16,19+b,12,18+b,15,15+b,11,16+b,13,13+b,11,10+b,14,8+b,18,6+b);
      line(h[3],11,10+b,15,8+b);line(h[2],14,13+b,12,15+b);
    }
    const p={'#':ink,a:h[0],b:h[1],c:h[2],d:h[3],e:h[4],o:f[0],r:f[1],s:f[2],l:f[3],k:eye,t:'#fff3cd',g:gold};
    // Near three-quarter face, hairline, ear, eyes and reflected light.
    stamp(12,3+b,p,[
      '.........########.......',
      '......###bcccccbd##.....',
      '....##bbcddcccccccd#....',
      '...#bbcccbbccbddcccc#...',
      '..#bcdbbbcbccbcbbcccd#..',
      '.#abbbbcbbbcbbccbbccd#..',
      '.#abbcbbbbaabbcbbbcbbd#.',
      '#abbcbbbabbbbabccbbabd#.',
      '#abbbbbaabbbbaabccbaab#.',
      '#abbbbaaabbbroabacbbab#.',
      '#aabbbbaabrssraorsabob#.',
      '.#abbaaabrssllssllssra#.',
      '.#aabaabrsslllsllllsl#..',
      '.#aarraaosslllslllsll#..',
      '.#aaslrarsstkslllstkl#..',
      '..#arrraosskkssllskks#..',
      '..#aaosrosskkssllskks#..',
      '...#aagarsrrrrslssrrs#..',
      '....##taorssssslssls#...',
      '......##aorrsssssss#....',
      '........##oorrrrs##.....',
      '..........#######.......'
    ]);
    if(blink) {
      box(f[2],23,17+b,2,3);box(f[2],30,17+b,2,3);
      box(eye,22,19+b,3);box(eye,30,19+b,2);
    }
    if(style===0) {
      poly(ink,16,11+b,13,10+b,16,7+b,15,5+b,19,6+b,21,3+b,27,3+b,23,5+b);
      poly(h[2],15,9+b,19,7+b,21,4+b,24,4+b,22,5+b,20,8+b);
      line(h[3],19,7+b,21,4+b,23,4+b);
      line(h[0],28,4+b,29,2+b,33,2+b,34,3+b);line(h[3],29,3+b,31,2+b);
      line(h[4],30,6+b,32,7+b);dot(h[4],34,10+b);
    }
    if(style===1) {
      line(h[3],14,12+b,18,8+b,22,7+b);line(h[2],16,13+b,20,9+b,23,8+b);
      line(gold,15,14+b,18,11+b);dot(glint,18,11+b);
      box(c[3],17,20+b,1,3);
    }
    if(style===2) {
      line(h[4],20,6+b,23,5+b,27,5+b);line(h[3],15,10+b,14,16+b,17,20+b,16,22+b);
      stamp(12,9+b,{'#':ink,b:c[2],a:c[4],g:gold},['..##...','.#aa#..','#abbba#','#abga#.', '.#aba#.', '..###..']);
    }
    if(style===3) {
      line(h[3],18,6+b,17,4+b,20,4+b,23,6+b);
      line(h[4],22,6+b,25,4+b,28,5+b);line(h[3],30,8+b,33,9+b,33,11+b);
      line(gold,14,17+b,17,14+b,19,14+b);box(glint,16,15+b,2);
    }
    // The collar sits in front of the chin.
    stamp(15,21+b,{'#':ink,a:s[0],b:s[1],d:s[2],e:s[3],g:gold,w:glint},[
      '.###..............',
      '#deda###.......##.',
      '#bdedddd#######dd#',
      '#aabbddeeeeeeddeb#',
      '.#abbbbbdddddbba#.',
      '..##aawgdbbbaaa#..',
      '....##gg#######...',
      '......##..........'
    ]);
    const runs=[];
    for(let y=0;y<48;y++)for(let x=0;x<48;) {
      const color=a[y][x];let end=x+1;
      while(end<48&&a[y][end]===color)end++;
      if(color)runs.push([color,x,y,end-x]);
      x=end;
    }
    return runs;
  }
  const cache=new Map();
  return function drawTraveler(ctx,x,y,height,seconds,walk,facing,style,pose=null) {
    style=(style|0)&3;
    const time=seconds*(window.CelestialProfile.data.idle/6)+style*.38, inAir=walk>0 && walk<1;
    const wind=[0,1,1,0,-1,-1][Math.floor(time*6)%6]||0;
    const breath=inAir?0:Math.sin(time*3)<-.28?1:0;
    const blink=!inAir && time%4.7>4.56;
    const step=inAir?Math.round(1.6*Math.sin(walk*Math.PI)):0;
    const brace=pose?.brace>.32?(pose.backward?-1:1):0;
    const sway=brace?2*brace:inAir?-1:Math.round(.72*Math.sin(time*2.7));
    const key=[style,wind,breath,blink,step,sway,brace].join();
    if(!cache.has(key))cache.set(key,frame(style,wind,breath,blink,step,sway,brace));
    const scale=height/48;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(facing===-1?-1:1,1);
    if(pose){
      // Pivot around the planted boot. Compress into the impact before rising.
      const tilt=Math.sin(pose.angle);
      ctx.translate(-height*.24*tilt,-height*.135*Math.abs(tilt));
      ctx.rotate(pose.angle);
      ctx.scale(1,1-(pose.hard?.21:.14)*pose.compression);
    }
    ctx.imageSmoothingEnabled=false;
    for(const [color,i,j,n] of cache.get(key)) {
      const left=Math.round((i-24)*scale),top=Math.round((j-48)*scale);
      ctx.fillStyle=color;
      ctx.fillRect(left,top,Math.round((i+n-24)*scale)-left,Math.round((j-47)*scale)-top);
    }
    ctx.restore();
  };
})();
