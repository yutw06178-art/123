// Transparent water over the landing page. Pointer events pass through to links.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const surface = document.createElement('div');
  surface.setAttribute('aria-hidden', 'true');
  surface.style.cssText = 'position:fixed;inset:0;z-index:100;pointer-events:none;overflow:hidden;background:linear-gradient(140deg,#d4ffff0c,#528edb08)';
  surface.innerHTML = `<svg width="0" height="0" style="position:absolute">
    <filter id="water-bend" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feImage preserveAspectRatio="none" result="slope"/>
      <feDisplacementMap in="SourceGraphic" in2="slope" scale="19" xChannelSelector="R" yChannelSelector="G"/>
    </filter></svg><canvas style="display:block;width:100%;height:100%"></canvas>`;
  document.body.append(surface);
  const canvas = surface.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const map = document.createElement('canvas');
  const normals = map.getContext('2d');
  const image = surface.querySelector('feImage');
  const bend = CSS.supports('backdrop-filter', 'url(#water-bend)');
  let w, h, height, previous, light, slope, point, end, last, frame;

  function resize() {
    const cell = Math.max(3, Math.sqrt(innerWidth * innerHeight / 120000));
    w = canvas.width = map.width = Math.ceil(innerWidth / cell);
    h = canvas.height = map.height = Math.ceil(innerHeight / cell);
    height = new Float32Array(w*h);
    previous = height.slice();
    light = ctx.createImageData(w,h);
    slope = normals.createImageData(w,h);
    surface.style.backdropFilter = 'none';
    point = null;
  }
  resize();
  addEventListener('resize', resize);

  function drop(x,y,power) {
    for (let j=Math.max(1,Math.floor(y-5)); j<Math.min(h-1,y+5); j++) {
      for (let i=Math.max(1,Math.floor(x-5)); i<Math.min(w-1,x+5); i++) {
        const falloff = Math.max(0,1-((i-x)**2+(j-y)**2)/25);
        height[j*w+i] += power*falloff*falloff;
      }
    }
  }

  function disturb(e) {
    if (reduced.matches || !e.isPrimary) return;
    const t=performance.now(), x=e.clientX*w/innerWidth, y=e.clientY*h/innerHeight;
    const tap=e.type==='pointerdown';
    if (tap || !point || t-point.t>100) point={x,y};
    const dx=x-point.x, dy=y-point.y;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/3));
    for (let k=1;k<=steps;k++) {
      drop(point.x+dx*k/steps,point.y+dy*k/steps,tap?3.2:e.buttons?1.25:0.65);
    }
    point={x,y,t};
    end=t+2900;
    if (!frame) {
      last=t-17;
      frame=requestAnimationFrame(draw);
    }
  }
  for (const event of ['pointermove','pointerdown']) {
    addEventListener(event,disturb,{passive:true,capture:true});
  }

  function draw(t) {
    if (t>=end || reduced.matches) {
      frame=0;
      height.fill(0);
      previous.fill(0);
      ctx.clearRect(0,0,w,h);
      surface.style.backdropFilter='none';
      return;
    }
    frame=requestAnimationFrame(draw);
    const steps=Math.min(4,Math.floor((t-last)/16));
    if (steps<1) return;
    last=Math.max(last+16*steps,t-16);

    // Fixed time steps keep propagation speed independent of display refresh rate.
    for (let step=0;step<steps;step++) {
      for (let y=1;y<h-1;y++) {
        for (let i=y*w+1;i<(y+1)*w-1;i++) {
          const lap=height[i-1]+height[i+1]+height[i-w]+height[i+w]-4*height[i];
          previous[i]=height[i]+0.957*(height[i]-previous[i])+0.43*lap;
        }
      }
      [height,previous]=[previous,height];
    }

    // The same slopes drive refraction and directional glints on the pale background.
    const L=light.data, N=slope.data, fade=Math.min(1,(end-t)/550);
    for (let i=0;i<w*h;i++) {
      const x=(height[i+1]-height[i-1]||0)*fade;
      const y=(height[i+w]-height[i-w]||0)*fade;
      const shine=Math.tanh(2.5*(0.7*x+y)), k=i*4;
      L[k]=shine>0?248:28;
      L[k+1]=shine>0?254:95;
      L[k+2]=shine>0?255:164;
      L[k+3]=Math.abs(shine)*(shine>0?185:100);
      N[k]=128+124*Math.tanh(2*x);
      N[k+1]=128+124*Math.tanh(2*y);
      N[k+3]=255;
    }
    ctx.putImageData(light,0,0);
    if (bend) {
      normals.putImageData(slope,0,0);
      image.setAttribute('href',map.toDataURL());
      surface.style.backdropFilter='url(#water-bend)';
    }
  }
})();
