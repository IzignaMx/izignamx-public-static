function e(e){let t=e.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1,stencil:!1,preserveDrawingBuffer:!0,powerPreference:`low-power`});if(!t)throw Error(`WebGL2 unavailable`);let n=t.createProgram();if(!n)throw Error(`Cannot allocate horizon program`);try{for(let[e,r]of[[t.VERTEX_SHADER,`#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner*2.0 - 1.0, 0.0, 1.0);
}`],[t.FRAGMENT_SHADER,`#version 300 es
precision highp float;
uniform vec2 size;
uniform vec2 tilt;
uniform float journey;
uniform float arrival;
out vec4 pixel;
const vec3 azure = vec3(.12,.49,1.);
const vec3 ice = vec3(.68,.91,1.);
const vec3 blue = vec3(.035,.225,.64);
const vec3 charcoal = vec3(.05882);
float sq(float n) { return n*n; }
float bell(float x) { return 1./(1.+x*x); }
mat2 rotation(float a) {
  float c=cos(a), s=sin(a);
  return mat2(c,s,-s,c);
}
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3 += dot(p3, p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float dust(vec2 p,float scale,float radius) {
  vec2 uv=p*scale, cell=floor(uv);
  vec2 center=vec2(hash(cell+9.),hash(cell-12.))*.8+.1;
  float intensity=hash(cell);
  float d=length(fract(uv)-center);
  return smoothstep(.72,1.,intensity)*(1.-smoothstep(0.,radius*scale,d));
}

// Each moon is lit independently, with a dark limb facing away from the core.
vec3 satellite(vec3 color,vec2 p,vec2 axis,float elevation,float phase,float radius,float aa) {
  vec2 center=axis*vec2(cos(phase),sin(phase)*sin(elevation));
  vec2 q=(p-center)/radius;
  float d=length(q);
  vec3 normal=vec3(q,sqrt(max(0.,1.-d*d)));
  vec3 light=normalize(vec3(-center, .24));
  float lum=max(0.,dot(normal,light));
  float rim=pow(1.-normal.z,3.);
  vec3 pearl=vec3(.048,.115,.21)+azure*.56*rim+mix(azure,ice,lum)*lum
            +vec3(.95)*pow(max(dot(normal,normalize(light+vec3(0,0,1))),0.),18.);
  return mix(color+blue*.14*bell(d-.6),pearl,1.-smoothstep(1.-aa/radius,1.+aa/radius,d));
}

vec3 orbit(vec3 color,vec2 point,float r,float roll,float elevation,float phase,float radius,float aa,bool pair) {
  vec2 q=rotation(-roll)*point;
  float slope=sin(elevation);
  vec2 v=vec2(q.x,q.y/slope);
  float dist=length(v)-r;
  float width=aa*length(vec2(v.x,v.y/slope))/r;
  float light=.38+.62*smoothstep(-r,r,v.x);
  float visibility=smoothstep(.985,1.002,length(point));
  if(v.y<0.) visibility=1.;
  color+=mix(azure,ice,light)*(.30+.42*light)*visibility*bell(dist/max(width*.54,.0001));
  color=satellite(color,q,vec2(r),elevation,phase,radius,aa);
  if(pair)color=satellite(color,q,vec2(r),elevation,phase-3.38,.096,aa);
  return color;
}

// Light scattered by fine bands in the ring plane, with gaps between the bands.
vec3 disk(vec2 q,float r,float angle,float travel,float width) {
  float lanes=r+.008*sin(angle*3.+r*8.-travel)+.003*sin(5.*angle+travel);
  float a=angle-travel*.45+lanes*4.;
  float f=noise(vec2(lanes*73.,cos(a)*3.5));
  float grain=noise(vec2(lanes*244.,sin(a)*9.));
  float comb=.5+.5*cos(lanes*342.+sin(3.*a)*2.);
  float fine=mix(comb,.5,smoothstep(.006,.02,width));
  float flow=.11+.81*f*f+.85*fine*grain;
  float mid=bell((lanes-1.48)*9.)+.4*bell((lanes-1.72)*15.);
  float outer=bell((lanes-2.11)*18.)+.45*bell((lanes-2.38)*32.);
  float inner=bell((lanes-1.28)*26.);
  float power=(1.14*mid+.52*outer+1.35*inner)*flow;
  float gap=1.-.86*bell((lanes-1.383)*79.)-.76*bell((lanes-1.515)*64.)
              -.87*bell((lanes-1.89)*36.)-.91*bell((lanes-2.154)*28.)
              -.75*bell((lanes-2.39)*38.);
  float edge=bell((lanes-1.222)/max(width,.006))
    +.68*bell((lanes-1.815)/max(width,.004))
    +.53*bell((lanes-2.19)/max(width,.003))+.48*bell((lanes-2.59)/max(width,.003));
  float sunlight=.46+.68*sq(cos(angle+.18))+.24*sq(sin(a));
  float stream=power*max(.05,gap)*sunlight+edge*.74;
  float dustLight=pow(hash(floor(q*156.)),12.)*(.17+.7*mid+.47*outer);
  return azure*(stream+dustLight)+ice*(.56*stream*stream+.3*edge)+blue*(outer*.18+mid*.35);
}

void main() {
  float pulse=sin(3.14159265*arrival);
  float zoom=1.+journey*.26+.022*pulse;
  float aa=6.24/(size.x*zoom);
  vec2 p=(gl_FragCoord.xy-.5*size)*aa;
  vec2 lean=vec2(tilt.x,-tilt.y);
  p-=lean*.085;
  float travel=journey*2.65+tilt.x*.34+pulse*.22;
  float roll=radians(20.)+.105*tilt.x-.64*journey-.045*pulse;
  float elevation=radians(16.)+.13*lean.y+.28*journey;
  vec2 q=rotation(-roll)*p;
  vec2 plane=vec2(q.x,q.y/sin(elevation));
  float r=length(plane);
  float angle=atan(plane.y,plane.x);
  float d=length(p);
  float h=sqrt(max(0.,1.-d*d));
  float diskDepth=-plane.y*cos(elevation);
  float width=aa*length(vec2(plane.x,plane.y/sin(elevation)))/max(.01,r);
  vec2 sky=p+lean*.21+vec2(travel*.07,0.);
  float haze=noise(sky*2.)*.6+noise(sky*7.)*.3+noise(sky*19.)*.1;
  float stars=dust(sky,12.,.009)*.82+dust(sky*1.43,24.,.006)*.55;
  float mist=exp(-sq(q.y*1.38)-sq(q.x*.42));
  vec3 color=charcoal+blue*(.35*mist*haze+.23*bell((d-1.)*2.8));
  color+=ice*stars*(.30+mist*.78);
  color+=azure*dust(sky+lean*.09,48.,.005)*(.04+.52*mist*haze);
  vec2 sun=normalize(vec2(-.66+.28*tilt.x,.78+.2*lean.y));
  float light=max(0.,dot(p/max(.0001,d),sun));
  float corona=.21+.87*pow(light,2.)+.24*max(0.,-dot(p/max(.001,d),sun));
  float rim=abs(d-1.);
  color+=azure*corona*(.94*exp(-rim*13.)+.48*exp(-rim*5.));
  color+=ice*corona*bell(rim/.022);
  if(d<1.+aa) {
    vec3 n=vec3(p,h);
    vec2 surface=rotation(-.36)*n.xy+travel*.04;
    float clouds=noise(surface*7.+h*4.)*.6+noise(surface*24.+h*10.)*.27+noise(surface*69.+h*16.)*.13;
    float fresnel=pow(1.-h,2.2);
    float dawn=pow(light,3.)*(.32+.68*fresnel)*exp(-h*2.8);
    vec3 globe=vec3(.012,.022,.052)+blue*(.03+.08*clouds+.44*fresnel)
              +azure*(1.45*dawn+.43*corona*fresnel)*(.38+clouds*1.18);
    globe+=azure*(.085+.24*clouds)*exp(-abs(q.y+.22)*9.);
    vec2 spec=rotation(-.68)*(p-sun*.87);
    globe+=ice*.51*bell(length(spec*vec2(7.,21.)))*smoothstep(.0,.22,h);
    globe+=azure*(.26+.47*corona)*pow(1.-h,1.35);
    globe+=ice*corona*bell(rim/.009);
    color=mix(color,globe,1.-smoothstep(1.-aa,1.+aa,d));
  }
  float visible=max(smoothstep(h-.09,h+.09,diskDepth),smoothstep(1.-aa,1.+aa,d));
  if(visible>0. && r>1.14 && r<2.83) {
    float fade=smoothstep(1.17,1.24,r)*(1.-smoothstep(2.55,2.8,r));
    color+=disk(plane,r,angle,travel,width)*fade*visible;
  }
  float front=bell((r-1.52)*3.)+.25*bell((r-2.2)*6.);
  color+=azure*front*(.15+.26*sq(cos(angle)))*visible;
  vec2 debris=q*vec2(1.,1.5)+vec2(.04*travel,.0);
  color+=ice*dust(debris,23.,.008)*bell((r-2.18)*1.2)*visible;
  vec2 glint=q-vec2(-1.28,-.026);
  color+=ice*(.78*bell(length(glint)*24.)+.38*bell(glint.y*155.)*bell(glint.x*3.5));
  color+=azure*.56*bell(length(glint)*4.8);
  color=orbit(color,p,2.15,radians(-37.)+.16*lean.x+journey*.52,radians(23.)-.15*lean.y,2.62+travel*.38,.076,aa,false);
  color=orbit(color,p,2.8,radians(34.)-.10*lean.x-journey*.32,radians(-14.)-.1*lean.y,3.54-travel*.35,.042,aa,true);
  color+=vec3((hash(gl_FragCoord.xy)-.5)/255.);
  pixel=vec4(color,1.);
}`]]){let i=t.createShader(e);if(!i)throw Error(`Cannot allocate horizon shader`);t.shaderSource(i,r),t.compileShader(i),t.attachShader(n,i),t.deleteShader(i)}if(t.linkProgram(n),!t.getProgramParameter(n,t.LINK_STATUS))throw Error(t.getProgramInfoLog(n)||`Cannot link horizon shaders`)}catch(e){throw t.deleteProgram(n),e}t.useProgram(n);let r=t.getUniformLocation(n,`size`),i=t.getUniformLocation(n,`tilt`),a=t.getUniformLocation(n,`journey`),o=t.getUniformLocation(n,`arrival`);return{draw(n,s,c,l){t.viewport(0,0,e.width,e.height),t.uniform2f(r,e.width,e.height),t.uniform2f(i,n,s),t.uniform1f(a,c),t.uniform1f(o,l),t.drawArrays(t.TRIANGLES,0,3)},dispose(){t.useProgram(null),t.deleteProgram(n),t.getExtension(`WEBGL_lose_context`)?.loseContext()}}}function t(e){return Math.sign(e)*Math.min(1,Math.max(0,Math.abs(e)-1)/17)}function n(e,n){let r=n.angle*Math.PI/180,i=n.gamma-e.gamma,a=(n.beta-e.beta+540)%360-180;return[t(i*Math.cos(r)+a*Math.sin(r)),t(a*Math.cos(r)-i*Math.sin(r))]}function r(e,t,r){let i=e.ownerDocument,a=i.defaultView;if(!a?.isSecureContext||!a.navigator.maxTouchPoints||!a.DeviceOrientationEvent)return{setVisible(){},dispose(){}};let o=a.DeviceOrientationEvent,s=i.createElement(`button`);s.className=`horizon-tilt`,s.type=`button`,s.hidden=!0,s.setAttribute(`aria-pressed`,`false`);let c=i.createElementNS(`http://www.w3.org/2000/svg`,`svg`);c.setAttribute(`viewBox`,`0 0 24 24`),c.setAttribute(`width`,`18`),c.setAttribute(`height`,`18`),c.setAttribute(`aria-hidden`,`true`);let l=i.createElementNS(c.namespaceURI,`path`);l.setAttribute(`d`,`M10 2 21 6 14 22 3 18Z M9 17l2 .7 M3 5v5 M21 14v5`),l.setAttribute(`fill`,`none`),l.setAttribute(`stroke`,`currentColor`),l.setAttribute(`stroke-width`,`1.7`),l.setAttribute(`stroke-linejoin`,`round`),c.append(l);let u=i.createElement(`span`);u.textContent=t===`es`?`Inclinar`:`Tilt`,s.append(c,u);let d=i.createElement(`span`);d.className=`sr-only`,d.setAttribute(`role`,`status`),e.append(s,d);let f=!1,p=!1,m,h,g=0,_=0,v=({beta:e,gamma:t})=>{if(e===null||t===null||!Number.isFinite(e)||!Number.isFinite(t))return;let i=a.screen.orientation?.angle??a.orientation??0,o={beta:e,gamma:t,angle:i};(!m||m.angle!==i)&&(a.clearTimeout(h),m=o);let[s,c]=n(m,o);Math.abs(g-s)<.008&&Math.abs(_-c)<.008&&(g||_)&&(s||c)||(g=s,_=c,r(s,c))},y=()=>{a.removeEventListener(`deviceorientation`,v),a.clearTimeout(h),m=void 0,g=_=0,s.setAttribute(`aria-pressed`,String(f)),f&&!s.hidden&&(a.addEventListener(`deviceorientation`,v),h=a.setTimeout(()=>b(t===`es`?`Sin sensor`:`No sensor`),3e3))},b=e=>{f=!1,y(),u.textContent=e,d.textContent=t===`es`?`Inclinación no disponible. ${e}.`:`Tilt unavailable. ${e}.`,s.setAttribute(`aria-disabled`,`true`)},x=async()=>{if(!(s.disabled||s.hasAttribute(`aria-disabled`)||s.hidden)){if(f){f=!1,y(),r(0,0);return}s.disabled=!0;try{f=!o.requestPermission||await o.requestPermission()===`granted`}catch{f=!1}p||(s.disabled=!1,f?y():b(t===`es`?`Sin permiso`:`No access`))}};return s.addEventListener(`click`,x),{setVisible(e){p||s.hidden===!e||(s.hidden=!e,y(),f&&!e&&r(0,0))},dispose(){p=!0,s.hidden=!0,y(),s.removeEventListener(`click`,x),s.remove(),d.remove()}}}var i=e=>Math.max(-1,Math.min(1,e)),a=(e,t,n)=>{let r=e+(t-e)*n;return Math.abs(r-t)<5e-4?t:r};function o(t,n){let o=t.querySelector(`.scroll-scrub__stage`),s=o.querySelector(`.scroll-scrub__media`),c=document.createElement(`canvas`);c.className=`horizon-canvas`,c.setAttribute(`aria-hidden`,`true`);let l=matchMedia(`(pointer: coarse), (max-width: 700px)`).matches,u=s.querySelector(`.scroll-scrub__poster`),d;try{d=e(c)}catch{if(!l)return()=>{};s.dataset.horizonFallback=``}let f=0,p=0,m=0,h=0,g=0,_=0,v=0,y=0,b=!1,x=!1,S=!0,C=0,w=0,T=!1,E=()=>b&&!document.hidden&&!x;function D(){!f&&E()&&(f=requestAnimationFrame(O))}function O(e){if(f=0,!E()||!d&&!u.complete)return;let n=p?e-p:16;p=e;let r=1-Math.exp(-Math.min(80,n)/100);h=a(h,_,r),g=a(g,v,r);let o=Number(t.style.getPropertyValue(`--ss-progress`))||0,s=Math.min(1,Math.max(0,o*1.45));y=S?s:a(y,s,r),m=Math.min(1,m+Math.min(n,120)/(l?3600:2100));let c=m<1||y!==s||h!==_||g!==v,b=l&&m<1?Math.sin(Math.PI*m)**2*(1-y):0,x=i(h+b*Math.cos(Math.PI*m)*1.4),C=i(g-b*.68),w=y+b*.33;if(d)k(d,x,C,w,c,n);else{let e=w*30-x*6,t=1+w*.21;u.style.transform=`translate(${x*2}%, ${C*2}%) rotate(${e}deg) scale(${t})`}S=!1,c?D():p=0}function k(e,t,n,r,i,a){w=i&&a>34?w+1:0,w>=3&&(T=!0);let o=i&&T?Math.min(C,600):C;(c.width!==o||S)&&(c.width=o,c.height=Math.round(o*.75)),e.draw(t,n,r,m),S&&(s.append(c),I?.setVisible(!0))}function A(){let e=s.getBoundingClientRect(),t=Math.max(1,Math.min(l?840:1440,Math.round(e.width*Math.min(devicePixelRatio,1.6))));C!==t&&(C=t,D())}function j(e,t){_===e&&v===t||(_=e,v=t,D())}function M(e){if(!E()||!e.isPrimary||e.target instanceof Element&&e.target.closest(`button, a`))return;let t=o.getBoundingClientRect();j(i(2*(e.clientX-t.left)/t.width-1),i(2*(e.clientY-t.top)/t.height-1))}function N(){j(0,0)}function P(e){e.pointerType!==`mouse`&&N()}function F(e){if(!l||m<1||!E()||e.target instanceof Element&&e.target.closest(`button, a`))return;let t=s.getBoundingClientRect();e.clientX<t.left||e.clientX>t.right||e.clientY<t.top||e.clientY>t.bottom||(m=p=0,D())}let I=d?r(o,n,j):void 0;function L(){if(!l)return H();I?.dispose(),c.remove(),d?.dispose(),d=void 0,s.dataset.horizonFallback=``,N(),D()}function R(){I?.setVisible(E()&&!S&&!!d),E()?(A(),D()):(cancelAnimationFrame(f),f=p=0,N())}let z=new IntersectionObserver(([e])=>{b=e.isIntersecting,R()}),B=new ResizeObserver(A),V=new MutationObserver(D);z.observe(o),B.observe(s),V.observe(t,{attributes:!0,attributeFilter:[`style`]}),document.addEventListener(`visibilitychange`,R),t.addEventListener(`pointermove`,M,{passive:!0}),t.addEventListener(`pointerleave`,N),t.addEventListener(`pointercancel`,N),t.addEventListener(`pointerup`,P),o.addEventListener(`click`,F),u.addEventListener(`load`,D),c.addEventListener(`webglcontextlost`,L);function H(){x||(x=!0,cancelAnimationFrame(f),z.disconnect(),B.disconnect(),V.disconnect(),document.removeEventListener(`visibilitychange`,R),t.removeEventListener(`pointermove`,M),t.removeEventListener(`pointerleave`,N),t.removeEventListener(`pointercancel`,N),t.removeEventListener(`pointerup`,P),o.removeEventListener(`click`,F),u.removeEventListener(`load`,D),c.removeEventListener(`webglcontextlost`,L),d||(delete s.dataset.horizonFallback,u.style.removeProperty(`transform`)),I?.dispose(),c.remove(),d?.dispose())}return H}export{o as mountHorizon};