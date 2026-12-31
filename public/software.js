// The same island meshes and camera can be used on devices without WebGL.
// A depth buffer keeps narrow inlays and decorations visible as the view turns.
(() => {
  'use strict';
  const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  const channel = value => Math.min(255, Math.max(0, Math.round(255 * value)));
  const pack = (r,g,b,a) => littleEndian ? r | (g<<8) | (b<<16) | (a<<24)
                                        : a | (b<<8) | (g<<16) | (r<<24);

  window.CelestialSoftware = function(canvas) {
    const ctx = canvas.getContext('2d');
    let image, pixels, depth, width, height;

    // Work in inverse camera depth, which is linear in screen coordinates.
    // Pixel centers use half-open spans so adjacent triangles share an edge.
    function triangle(ax,ay,az,bx,by,bz,cx,cy,cz,color) {
      if (ay > by) {
        let q = ax; ax = bx; bx = q; q = ay; ay = by; by = q; q = az; az = bz; bz = q;
      }
      if (by > cy) {
        let q = bx; bx = cx; cx = q; q = by; by = cy; cy = q; q = bz; bz = cz; cz = q;
      }
      if (ay > by) {
        let q = ax; ax = bx; bx = q; q = ay; ay = by; by = q; q = az; az = bz; bz = q;
      }
      const top = Math.max(0, Math.ceil(ay-.5)), bottom = Math.min(height, Math.ceil(cy-.5));
      if (top >= bottom) return;
      const dx = (cx-ax)/(cy-ay), dz = (cz-az)/(cy-ay);
      const dzdx = (bz-az-dz*(by-ay))/(bx-ax-dx*(by-ay));
      const ab = by > ay ? (bx-ax)/(by-ay) : 0;
      const bc = cy > by ? (cx-bx)/(cy-by) : 0;
      for (let y=top; y<bottom; y++) {
        const row = y*width, t = y+.5;
        const x1 = ax+(t-ay)*dx;
        const x2 = t < by ? ax+(t-ay)*ab : bx+(t-by)*bc;
        const left = Math.max(0, Math.ceil(Math.min(x1,x2)-.5));
        const end = row + Math.min(width, Math.ceil(Math.max(x1,x2)-.5));
        let z = az+(t-ay)*dz+(left+.5-x1)*dzdx;
        for (let i=row+left; i<end; i++, z+=dzdx) {
          if (z > depth[i]) {
            depth[i] = z;
            pixels[i] = color;
          }
        }
      }
    }

    function draw(view,items,backdrop) {
      if (width !== view.width || height !== view.height) {
        width = view.width;
        height = view.height;
        if (!width || !height) return;
        image = ctx.createImageData(width,height);
        pixels = new Uint32Array(image.data.buffer, image.data.byteOffset, width*height);
        depth = new Float32Array(width*height);
      }
      if (!width || !height) return;
      if (backdrop) {
        // Restore the same color and depth behind a moving detail each frame.
        for (let y=0; y<height; y++) {
          const i = (y+backdrop.top)*backdrop.stride+backdrop.left;
          pixels.set(backdrop.pixels.subarray(i,i+width),y*width);
          depth.set(backdrop.depth.subarray(i,i+width),y*width);
        }
      } else {
        pixels.fill(0);
        depth.fill(0);
      }
      const u = Math.cos(view.yaw), v = Math.sin(view.yaw);
      const c = Math.cos(view.pitch), s = Math.sin(view.pitch);
      const {cx,cy,focal,distance} = view;
      const px = new Float64Array(3), py = new Float64Array(3), pz = new Float64Array(3);
      const settings=window.CelestialProfile.data;
      for (const item of items) {
        const {mesh:m, scale=1, alpha=1, heightScale=1} = item;
        // The deck stays at local y=0 while a landmark unfolds vertically.
        const up=scale*heightScale;
        const opacity = channel(alpha);
        if (!opacity || scale <= 0) continue;
        const x = item.x-view.x, y = item.y-view.y, z = item.z-view.z;
        const center = distance+(x*v-z*u)*c-y*s;
        const fog = Math.min(.48,Math.max(0,(center-distance)*.0007*settings.haze));
        // The stone itself changes, including side faces visible at a low angle.
        const amount=Math.abs(item.region||0)*settings.contrast*.01;
        const dawn=item.region>0, exposure=settings.exposure*.01;
        const ink=parseInt((dawn?settings.sun:settings.moon).slice(1),16);
        const gain=(1+amount*(dawn?.10:-.34))*exposure;
        const tint=amount*(dawn?.20:.145)*exposure/255;
        const red=(ink>>16)*tint,green=((ink>>8)&255)*tint,blue=(ink&255)*tint;
        // Only islands opt in. Each island and its Guide shade independently.
        const hue=item.ambient ? parseInt(item.ambient.slice(1),16) : 0;
        const strength=hue ? (settings.ambience??30)*.004/255 : 0;
        const baseR=(hue>>16)*strength,baseG=((hue>>8)&255)*strength,baseB=(hue&255)*strength;
        for (let i=0; i<m.length; i+=30) {
          let nx = m[i+3], ny = m[i+4], nz = m[i+5];
          if(heightScale!==1){
            ny/=heightScale;
            const k=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
            nx*=k;ny*=k;nz*=k;
          }
          // Normals are constant across each triangle. Cull before projection.
          if (nx*(-v*c*distance-x-scale*m[i]) + ny*(s*distance-y-up*m[i+1]) +
              nz*(u*c*distance-z-scale*m[i+2]) <= 0) continue;
          let j = 0;
          for (; j<3; j++) {
            const k = i+10*j;
            const X = x+scale*m[k], Y = y+up*m[k+1], Z = z+scale*m[k+2];
            const away = X*v-Z*u, d = distance+away*c-Y*s;
            if (d <= .5) break;
            pz[j] = 1/d;
            px[j] = cx+(X*u+Z*v)*focal*pz[j];
            py[j] = cy-(Y*c+away*s)*focal*pz[j];
          }
          if (j<3 || Math.max(px[0],px[1],px[2]) < 0 || Math.min(px[0],px[1],px[2]) >= width ||
              Math.max(py[0],py[1],py[2]) < 0 || Math.min(py[0],py[1],py[2]) >= height) continue;
          const key = Math.max(0,-.46*nx+.81*ny+.36*nz);
          const glow = m[i+9], light = (.73+.36*key+.055*ny)*(1-glow)+1.18*glow;
          const edge=.24+.47*key+.29*ny+glow;
          // Local face height keeps the gradient attached as stones rise or scale.
          // Leave the walking surface intact and reach full tint near the tip.
          const below=strength ? -(m[i+1]+m[i+11]+m[i+21])/3 : 0;
          const wash=Math.min(1,Math.max(0,(below-.06)*1.2));
          const r = channel((m[i+6]*light*gain+red*edge+baseR*wash)*(1-fog)+.094*fog);
          const g = channel((m[i+7]*light*gain+green*edge+baseG*wash)*(1-fog)+.149*fog);
          const b = channel((m[i+8]*(light+.07*(1-key))*gain+blue*edge+baseB*wash)*(1-fog)+.29*fog);
          triangle(px[0],py[0],pz[0],px[1],py[1],pz[1],px[2],py[2],pz[2],pack(r,g,b,opacity));
        }
      }
      ctx.putImageData(image,backdrop?.left??0,backdrop?.top??0);
      return image;
    }

    // Repaint a small area without redrawing every island or changing the
    // cached terrain. The inset shares the camera and the original canvas.
    // Each recurring detail has one slot. Keep its pixel and depth buffers
    // when other details of a different size also move in the same frame.
    const insets=new Map();
    draw.detail = (view,item,{left,top,right,bottom},slot) => {
      if (left>=right || top>=bottom || !depth) return;
      let inset=insets.get(slot);
      if(!inset){
        inset=window.CelestialSoftware(canvas);
        insets.set(slot,inset);
      }
      inset({...view,cx:view.cx-left,cy:view.cy-top,width:right-left,height:bottom-top},
        Array.isArray(item)?item:[item],{left,top,pixels,depth,stride:width});
    };

    // CelestialScene.project returns backing pixels and camera depth. Match
    // the buffer's precision so an equal-depth point stays visible.
    draw.occluded = (x,y,d) => {
      if (!depth || !(x >= 0 && x < width && y >= 0 && y < height && d > 0 && Number.isFinite(d))) return false;
      return depth[Math.floor(y)*width+Math.floor(x)] > Math.fround(1/d);
    };
    // Lowest occupied pixel edge in a small projected region. The caller
    // only needs this when the camera or the cached island mesh changes.
    draw.bottomIn = (left,top,right,bottom) => {
      const x0=Math.max(0,Math.floor(left)),x1=Math.min(width,Math.ceil(right));
      const y0=Math.max(0,Math.floor(top)),y1=Math.min(height,Math.ceil(bottom));
      for(let y=y1-1;y>=y0;y--){
        const row=y*width;
        for(let x=x0;x<x1;x++)if(depth[row+x])return y+1;
      }
      return top;
    };
    return draw;
  };
})();
