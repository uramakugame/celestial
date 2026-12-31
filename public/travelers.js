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
  // Rotate the shoulder and forearm in the sprite plane. The short segments
  // match the resting jacket. Snap to pixels only after solving both joints.
  function arm(x,y,upper,lower) {
    const rad=Math.PI/180;
    const ex=x+3.6*Math.cos(upper*rad),ey=y+3.6*Math.sin(upper*rad);
    const hx=ex+4.3*Math.cos(lower*rad),hy=ey+4.3*Math.sin(lower*rad);
    return [ex,ey,hx,hy,x,y].map(Math.round);
  }
  function gesture(kind,u) {
    const smooth=(lo,hi)=>{
      const t=Math.min(1,Math.max(0,(u-lo)/(hi-lo)));
      return t*t*(3-2*t);
    };
    const arc=(start,end)=>u<=start||u>=end?0:4*(u-start)*(end-u)/(end-start)**2;
    const k=smooth(0,kind==='ohno'?.1:.23)*(1-smooth(.70,.96));
    if(!k)return null;
    const g={kind,k,lean:0,nod:0,jump:0,breath:0};
    const turn=(start,end)=>start+(end-start)*k;
    const near=(upper,lower,lift=0)=>arm(19,29+g.breath-lift*k,turn(103,upper),turn(45,lower));
    const far=(upper,lower,lift=0)=>arm(29+k,28+g.breath-lift*k,turn(31,upper),turn(-26,lower));
    switch(kind) {
      case 'steady':
      case 'rise': {
        // The free palm meets the other traveler's hand. The helper braces
        // low, then both straighten and draw their elbows back in.
        const helper=kind==='steady';
        const bend=smooth(.15,.36)*(1-smooth(.40,.72));
        g.rescue=true;
        g.breath=Math.round((helper?2:3)*bend);
        g.lean=(helper?4:2)*k+2*bend;
        g.nod=(helper?1.8:-1)*bend+1.4*arc(.65,.89);
        g.near=near(115,32,2);
        g.far=far(helper?12+22*bend:10-18*bend,helper?-26+29*bend:-22-24*bend);
        break;
      }
      case 'thanks': {
        const bow=smooth(.09,.32)*(1-smooth(.51,.82));
        g.lean=4*bow;
        g.nod=2*bow;
        g.breath=Math.round(2*bow);
        g.near=near(49,-66);
        break;
      }
      case 'cheer':
        g.jump=Math.round(7*arc(.08,.32)+6*arc(.37,.62));
        g.breath=Math.round(2*(arc(0,.09)+arc(.31,.38)+arc(.61,.70)));
        g.near=near(181+g.jump*3,256,1);
        g.far=far(-4-2*g.jump,-66,1);
        break;
      case 'ohno': {
        const recoil=arc(0,.24);
        g.lean=-k*(2+2*recoil);
        g.nod=-k;
        g.near=near(1,-74,1);
        g.far=far(22-16*recoil,-40);
        break;
      }
      case 'phew': {
        const wipe=smooth(.27,.62);
        g.breath=Math.round(2*k*wipe);
        // Brush the temple, then let the shoulders drop on the exhale.
        g.near=near(-29-28*wipe,-80-45*wipe,2);
        g.nod=2*k;
        break;
      }
      case 'help':
        g.nod=-k;
        g.lean=k;
        g.near=near(33,-24-17*arc(.34,.71));
        break;
      case 'withyou':
        g.near=near(44,-60);
        g.far=far(6,-65,1);
        break;
      default:return null;
    }
    return g;
  }
  function frame(style, wind, breath, blink, step, sway, brace, g, design) {
    const [c,s,h,f] = design ? [design.cloak,design.scarf,design.hair,design.skin] : cast[style];
    const a = Array.from({length:48},()=>Array(48));
    let head=false;
    const dot=(color,x,y)=>{
      if(head)y+=Math.round(g.nod*(x-17)/17);
      if(a[y] && x>=0 && x<48) a[y][x]=color;
    };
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
    // The full shoulder tapers to a folded sleeve and a gold cuff.
    function sleeve([ex,ey,hx,hy,x,y],open=false) {
      const pal={'#':ink,a:c[0],b:c[1],c:c[2],d:c[3],e:c[4],g:gold,l:leather,r:boot,i:f[2],j:f[3]};
      stamp(x-3,y-3,pal,['..###..','.#ded#.','#cdddc#','#bcccb#','#bbbaa#','.#aaa#.','..###..']);
      stamp(ex-2,ey-2,pal,['.###.','#cdc#','#bcb#','#aba#','.###.']);
      line(c[2],x,y,ex,ey);
      line(c[1],x,y+1,ex,ey+1);
      const cx=Math.round((ex+hx)/2),cy=Math.round((ey+hy)/2);
      stamp(cx-2,cy-2,pal,['.###.','#ggg#','#bab#','#aba#','.###.']);
      if(open)stamp(hx-2,hy-2,pal,['.#..##','#i##ji','#riii#','#llr#.','.###..']);
      else stamp(hx-2,hy-2,pal,['.###.','#jii#','#irr#','#lll#','.###.']);
    }
    // Traveler's jacket, far arm, hand and lantern held clear of the silhouette.
    if(g?.far)sleeve(g.far,g.rescue);
    else stamp(28,26+b,{'#':ink,a:c[0],d:c[2],e:c[3],f:c[4],b:leather,g:gold,i:f[2],j:f[3]},[
      '####......','aed##...##','aeefd##jji','daeeeg#ii#','#addaib##.','.##aab#...','...###....'
    ]);
    // Tuck the lantern against the cloak to free the outstretched hand.
    const lamp=g?.rescue?g.near:g?.far;
    const palmX=lamp?.[2]??36,palmY=lamp?.[3]??28+b;
    const X=palmX+1+sway,Y=palmY+4-t;
    line(ink,palmX,palmY,X+3,Y-2,X+5,Y,X+5,Y+2);line(gold,palmX+1,palmY,X+3,Y-3);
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
    }else if(!g)stamp(16,26+b,{'#':ink,a:c[0],d:c[1],e:c[2],f:c[3],g:c[4],h:gold,i:f[2],j:leather,k:boot},[
      '..#####..','.#fggfe#.','#dfffefd#','#dfefed##','#deeeda#.','#dddee#..','.#adeh#..','.#hahj#..','..#kkji#.','..#kjji#.','...####..'
    ]);
    // Silhouettes for alternate hairstyles.
    head=!!g;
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
    // Curls, a tied ponytail, a blunt bob and braids share the face and rig
    // below. Paint the volume behind the head before adding the hairline.
    if(style===4) {
      const curl={'#':ink,a:h[0],b:h[1],c:h[2],d:h[3],e:h[4]};
      const coil=['..####..','.#ddcc#.','#deccbb#','#ccbbcb#','#cbacba#','#bbbcba#','.#abba#.','..####..'];
      poly(h[0],10,8+b,18,3+b,30,4+b,35,8+b,35,15+b,31,18+b,12,19+b);
      for(const [x,y] of [[9,13],[7,9],[9,5],[12,2],[17,1],[22,0],[27,2],[30,5],[31,10],[13,8],[18,4],[24,4]]){
        stamp(x,y+b,curl,coil);
      }
    }
    if(style===5) {
      // Keep the knot fixed while the tip trails behind the moving head.
      poly(ink,18,8+b,13,10+b,12,15+b,9,19+b,4+w,20+b,1+w,18+b,5+w,17+b,4+w,14+b,4+w,8+b,7,4+b,11,2+b,15,3+b,18,5+b);
      poly(h[0],16,7+b,12,10+b,10,16+b,6+w,19+b,4+w,19+b,6+w,17+b,5+w,9+b,8,5+b,12,3+b);
      poly(h[2],14,5+b,10,8+b,8+w,14+b,5+w,17+b,6+w,10+b,8,5+b,11,3+b);
      line(h[3],6+w,11+b,8,6+b,11,4+b,14,4+b);
      line(h[1],13,6+b,10,9+b,9+w,14+b,7+w,16+b);
      line(h[4],7,7+b,9,5+b);
      stamp(13,3+b,{'#':ink,a:s[0],c:s[2],d:s[3],g:gold},['..###.','.#gdg#','.#cda#','#cda#.','#ca#..','.##...']);
    }
    if(style===6) {
      // Square jaw-length cut, turning inward just above the scarf.
      poly(ink,11,21+b,10,12+b,12,7+b,17,4+b,25,3+b,31,5+b,35,9+b,36,19+b,34,21+b,29,21+b,29,14+b,18,16+b,19,22+b);
      poly(h[0],12,20+b,11,12+b,14,7+b,20,4+b,31,6+b,34,10+b,35,19+b,33,20+b,30,20+b,18,15+b,17,21+b);
      box(h[1],34,12+b,1,7);
      line(h[3],34,10+b,34,14+b);
    }
    if(style===7) {
      const strand={'#':ink,a:h[0],b:h[1],c:h[2],d:h[3],e:h[4],s:s[2],g:gold};
      function braid(x,y,side){
        for(let j=0;j<4;j++){
          const ox=x+(j===0?-side:0)+(j>1?w:0);
          stamp(ox,y+j*3+b,strand,j%2?
            ['.###..','#dcba#','#bbcd#','.abb#.','..##..']:
            ['..###.','#bcdd#','#ccba#','.#ba#.','..##..']);
        }
        stamp(x+w,12+y+b,strand,['.####.','.#sg#.','..##..','.#dc#.','.#ba#.','.##...']);
      }
      braid(9,14,-1);
      braid(32,13,1);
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
    if(g && !g.rescue && g.k>.45 && g.kind!=='help') {
      const joy=g.kind==='cheer';
      if(g.kind==='ohno') {
        for(const x of [23,30]){
          box(eye,x-1,16+b,3,4);
          box('#fffbe1',x-1,16+b,2,1);
          dot(glint,x+1,19+b);
          line(eye,x-1,15+b,x+1,14+b);
        }
        box(eye,26,21+b,3,2);
      }else if(g.kind==='withyou'){
        line(eye,26,20+b,27,21+b,28,21+b,29,20+b);
      }else{
        for(const x of [23,30]){
          box(f[2],x,17+b,2,3);
          line(eye,x-1,18+b,x,joy?17+b:19+b,x+1,joy?17+b:19+b,x+2,18+b);
        }
        if(joy){box(eye,26,20+b,3,3);box('#ff8771',26,22+b,3)}
        else line(eye,26,20+b,27,21+b,28,21+b,29,20+b);
      }
    }else if(blink) {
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
    if(style===4) {
      // Little overlapping coils soften the fringe without covering the eyes.
      const ring={'#':h[0],a:h[1],b:h[2],c:h[3],d:h[4]};
      for(const [x,y] of [[12,7],[15,4],[19,3],[24,4],[28,5],[31,8],[26,7],[21,6],[16,8],[12,11]]){
        stamp(x,y+b,ring,['.####.','#ccba#','cdbab#','baaba#','#abb#.','.###..']);
      }
    }
    if(style===5) {
      poly(h[1],14,11+b,17,7+b,22,5+b,29,5+b,25,8+b,22,11+b,18,14+b,16,15+b);
      line(h[3],14,10+b,18,7+b,23,5+b,27,5+b);
      line(h[2],14,12+b,20,9+b,25,6+b);
      line(h[0],16,14+b,21,11+b,27,6+b);
      line(h[3],28,6+b,32,9+b,33,14+b,32,16+b);
      line(h[4],19,7+b,21,6+b);
      line(gold,14,9+b,16,6+b);
    }
    if(style===6) {
      stamp(11,6+b,p,[
        '......bbbcccccbccbbb...',
        '....bbccccccccccccbcb..',
        '..bbcccccccccccccbbbbc.',
        '.bbccbbbbbbbbbbbbbbbbbc',
        '.bccbbbbbbbbabbbbbabbbc',
        'abbbbbabbabbabbabbabbba',
        'abbbcbaababbabbabbaabaa',
        'abbcbbaaaaaaaaaaaaaaaa.',
        'abbcbba...rsrsssrsss...',
        'abbbbaaa...............',
        'abbbbaaa...............',
        'abbbbaaa...............',
        'aabbbbaa...............',
        'aabbbbaa...............',
        'aabbbbaa...............',
        '.aaaaaaa...............'
      ]);
      line(h[3],12,12+b,13,10+b,16,9+b,20,9+b);
      line(h[3],22,9+b,25,9+b);line(h[3],28,9+b,31,10+b);
      line(h[4],14,10+b,16,9+b);
      line(h[2],13,15+b,14,19+b);
      line(ink,18,14+b,19,20+b);
    }
    if(style===7) {
      // Center part and plaited bands leading into the two tails.
      poly(h[1],14,10+b,19,6+b,24,4+b,26,5+b,24,10+b,20,13+b,15,15+b);
      line(h[0],25,4+b,26,7+b,25,10+b,23,12+b);
      for(let j=0;j<5;j++){
        const x=13+j*2,y=12+b-j;
        line(h[0],x,y+1,x+3,y-2);
        line(h[3],x,y,x+2,y-2);
        dot(h[4],x+1,y-1);
      }
      line(h[3],27,5+b,29,8+b,33,10+b);
      line(h[2],27,8+b,31,11+b);
      line(h[4],30,7+b,32,8+b);
      box(gold,13,15+b,3,1);dot(glint,14,15+b);
    }
    if(design?.accessory){
      const {anchor,colors,rows}=design.accessory;
      const [ox,oy]=window.CelestialDesign.anchors[anchor];
      stamp(ox,oy+b,{1:colors[0],2:colors[1],3:colors[2],4:colors[3]},rows);
    }
    head=false;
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
    if(g)sleeve(g.near,g.kind==='help');
    const runs=[];
    for(let y=0;y<48;y++)for(let x=0;x<48;) {
      const color=a[y][x];let end=x+1;
      while(end<48&&a[y][end]===color)end++;
      if(color){
        const offset=g?Math.round(g.lean*Math.max(0,(41-y)/35)):0;
        runs.push([color,x+offset,y,end-x]);
      }
      x=end;
    }
    return runs;
  }
  // Discard a custom traveler's cached poses along with the design. Two
  // travelers with the same hairstyle can have entirely different colors.
  const builtIn={cache:new Map(),gestures:new Map()}, custom=new WeakMap();
  function reactionFrame(style,{kind,u},design,gestures) {
    if(!(u>0 && u<1))return null;
    const tick=Math.round(u*40);
    const key=style+':'+kind+':'+tick;
    if(gestures.has(key))return gestures.get(key);
    const g=gesture(kind,tick/40);
    if(!g)return null;
    const wind=Math.round(Math.sin(tick*.67));
    const runs=frame(style,wind,g.breath,false,g.jump>3?1:0,0,0,g,design);
    const result={runs,jump:g.jump,light:kind==='withyou'?g.far:null,strength:g.k};
    if(gestures.size>=80)gestures.delete(gestures.keys().next().value);
    gestures.set(key,result);
    return result;
  }
  function drawTraveler(ctx,x,y,height,seconds,walk,facing,style,pose=null,enlightened=false,reaction=null) {
    const design=style && typeof style==='object'?style:null;
    if(design && !custom.has(design))custom.set(design,{cache:new Map(),gestures:new Map()});
    const {cache,gestures}=design?custom.get(design):builtIn;
    style=design?window.CelestialDesign.hairstyles.indexOf(design.hairStyle):(style|0)&3;
    const time=seconds*(window.CelestialProfile.data.idle/6)+style*.38, inAir=walk>0 && walk<1;
    const wind=[0,1,1,0,-1,-1][Math.floor(time*6)%6]||0;
    const breath=inAir?0:Math.sin(time*3)<-.28?1:0;
    const blink=!inAir && time%4.7>4.56;
    const step=inAir?Math.round(1.6*Math.sin(walk*Math.PI)):0;
    const brace=pose?.brace>.32?(pose.backward?-1:1):0;
    const sway=brace?2*brace:inAir?-1:Math.round(.72*Math.sin(time*2.7));
    const gesture=pose?.assistance || (!inAir && !pose && reaction);
    const action=gesture && reactionFrame(style,gesture,design,gestures);
    let runs=action?.runs;
    if(!runs){
      const key=[style,wind,breath,blink,step,sway,brace].join();
      if(!cache.has(key))cache.set(key,frame(style,wind,breath,blink,step,sway,brace,null,design));
      runs=cache.get(key);
    }
    const scale=height/48;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(facing===-1?-1:1,1);
    if(action?.jump)ctx.translate(0,-Math.round(action.jump*scale));
    if(action?.light) {
      const lx=(action.light[2]+4-24)*scale,ly=(action.light[3]+10-48)*scale,r=height*.34;
      const glow=ctx.createRadialGradient(lx,ly,0,lx,ly,r);
      glow.addColorStop(0,'#fff5bc');glow.addColorStop(.4,'#ffd0559e');glow.addColorStop(1,'#ffa32200');
      ctx.save();
      ctx.globalAlpha*=action.strength;
      ctx.fillStyle=glow;
      ctx.fillRect(lx-r,ly-r,r*2,r*2);
      ctx.restore();
    }
    if(pose){
      // Pivot around the planted boot. Compress into the impact before rising.
      const tilt=Math.sin(pose.angle);
      ctx.translate(-height*.24*tilt,-height*.135*Math.abs(tilt));
      ctx.rotate(pose.angle);
      ctx.scale(1,1-(pose.hard?.21:.14)*pose.compression);
    }
    ctx.imageSmoothingEnabled=false;
    if(enlightened){
      // Cast one golden rim from this exact pose, including the scarf and
      // lantern. Drawing the usual colors over it leaves the face untouched.
      const rim=Math.max(1,scale*.56);
      ctx.save();
      ctx.beginPath();
      for(const [,i,j,n] of runs){
        ctx.rect((i-24)*scale-rim,(j-48)*scale-rim,n*scale+2*rim,scale+2*rim);
      }
      ctx.fillStyle='#fff4ae';
      ctx.shadowColor='#ffaa28';
      ctx.shadowBlur=height*.108;
      ctx.fill();
      ctx.shadowColor='#ffe071';
      ctx.shadowBlur=height*.038;
      ctx.fill();
      ctx.restore();
    }
    for(const [color,i,j,n] of runs) {
      const left=Math.round((i-24)*scale),top=Math.round((j-48)*scale);
      ctx.fillStyle=color;
      ctx.fillRect(left,top,Math.round((i+n-24)*scale)-left,Math.round((j-47)*scale)-top);
    }
    ctx.restore();
  }
  // A starter look can be customized without mutating the original palette.
  drawTraveler.asDesign=(i,name)=>{
    const [cloak,scarf,hair,skin]=cast[i].map(group=>group.map(color=>color.toUpperCase()));
    return {version:1,name,hairStyle:window.CelestialDesign.hairstyles[i],cloak,scarf,hair,skin,accessory:null};
  };
  return drawTraveler;
})();
