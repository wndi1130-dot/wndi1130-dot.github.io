// 히어로의 스피커 다이얼. 거의 평평한 원판이라 앞면만 짧게 레이마칭하고,
// 재질(돌려 깎은 금속, 패브릭, 확산판 조명)은 식으로 계산한다.
// 글자 위로는 그리지 않도록 캔버스를 다이얼 둘레에만 둔다.

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uScale;    // 다이얼 반지름(캔버스 세로 절반 기준)
uniform float uTime;
uniform float uRot;      // 지침 각도
uniform vec2 uMouse;     // 조명 위치
uniform vec2 uTilt;
uniform float uPulse;    // 소리에 떨리는 정도
uniform float uPower;    // 전원 0..1
uniform float uLost;     // 주파수가 안 맞는 정도
uniform float uLevels[32];
uniform vec3 uGlow;      // 조명 색
uniform vec3 uMetal;     // 금속 색
uniform vec3 uCloth;     // 천 색
uniform float uDay;      // 밝은 마감이면 1
out vec4 o;

#define PI 3.14159265
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }

const float R0=1.0;      // 바깥 테두리
const float R1=.865;     // 금속 고리 안쪽
const float R2=.805;     // 조명 홈 안쪽 = 천 바깥

float height(float r){
  float ring=.17-.085*smoothstep(.955,R0,r)-.05*smoothstep(.895,R1,r);
  float slot=.055;
  float dome=.075+.085*(1.-(r*r)/(R2*R2));
  float h=mix(slot,ring,smoothstep(R1-.004,R1+.006,r));
  h=mix(dome,h,smoothstep(R2-.010,R2+.004,r));
  float cap=.012*smoothstep(.108,.098,r);
  return h+cap+uPulse*.010*sin(r*22.-uTime*9.)*smoothstep(R2,.2,r);
}

// 스튜디오 조명 상자 두 개와 옅은 바닥 반사
float env(vec3 d){
  float top=smoothstep(.15,.75,d.y)*smoothstep(.95,.2,abs(d.x+.25));
  float side=smoothstep(.55,.9,d.x)*smoothstep(.7,.0,abs(d.y-.1));
  float floorl=.10*smoothstep(-.2,-.9,d.y);
  return .06+1.25*top+.7*side+floorl;
}

// 켜진 호의 부드러운 범위. 시작점 앞뒤로 끊기지 않게 각도를 옮겨 잰다
float glowArc(float at,float turn,float soft){
  float a2=mod(at+.9,2.*PI)-.9;
  return smoothstep(-soft,soft*.8,a2)*smoothstep(soft,-soft*.8,a2-turn);
}

void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/(.5*uRes.y);
  float unit=1./(uScale*.5*uRes.y);           // 화면 한 점이 덮는 길이
  vec2 q=uv/uScale;

  vec3 ro=vec3(0.,0.,6.), rd=normalize(vec3(q,-6.));
  mat2 rx=rot(uTilt.y), ry=rot(uTilt.x);
  ro.yz=rx*ro.yz; rd.yz=rx*rd.yz; ro.xz=ry*ro.xz; rd.xz=ry*rd.xz;

  // 앞면을 찾는다: z가 높이보다 낮아지는 곳
  float t0=(.30-ro.z)/rd.z, t1=(-.02-ro.z)/rd.z, t=t0, hitR=9.; bool hit=false;
  float dt=(t1-t0)/22.;
  for(int i=0;i<=22;i++){
    vec3 p=ro+rd*t; float r=length(p.xy);
    if(r<R0&&p.z<height(r)){ hit=true; break; }
    t+=dt;
  }
  if(hit){ float a=t-dt,b=t; for(int i=0;i<7;i++){ float m=.5*(a+b); vec3 p=ro+rd*m; float r=length(p.xy); if(r<R0&&p.z<height(r)) b=m; else a=m; } t=b; }

  vec3 L=normalize(vec3(uMouse*1.15,1.35));
  vec3 col=vec3(0.); float alpha=0.;

  // 뒷벽: 고리 조명이 번진 빛과 아주 옅은 음파
  {
    float tw=(-.20-ro.z)/rd.z; vec3 w=ro+rd*tw; float r=length(w.xy), a=atan(w.x,w.y);
    float at=mod(a+PI*.75,2.*PI), turn=uRot+PI*.75;
    float lit=mix(glowArc(at,turn,.75),1.,.22);
    float halo=exp(-max(r-R0,0.)*5.2)*.40+exp(-max(r-R0,0.)*1.9)*.10;
    float wave=.5+.5*sin(r*21.-uTime*1.7); wave=pow(wave,10.);
    float near=exp(-dot(w.xy-uMouse,w.xy-uMouse)*.9);
    float ripple=wave*smoothstep(1.02,1.3,r)*exp(-(r-1.)*1.5)*(.035+.12*near+uPulse*.10);
    float edge=smoothstep(1.,.66,length(uv)*min(1.,uRes.y/uRes.x));
    vec3 g=uGlow*(halo*lit+ripple)*uPower*edge;
    float shadow=exp(-max(length(w.xy-vec2(uMouse.x*-.05,-.07))-R0,0.)*5.5)*mix(.55,.34,uDay)*edge;
    g*=mix(1.,.55,uDay);
    col=g; alpha=max(shadow,uDay*dot(g,vec3(.33))*.5);
  }

  float rSil=length((ro+rd*((.08-ro.z)/rd.z)).xy);
  if(hit){
    vec3 p=ro+rd*t; float r=length(p.xy), a=atan(p.x,p.y);
    float e=max(.0015,unit); vec2 dir=p.xy/max(r,1e-4);
    float s=(height(r+e)-height(r-e))/(2.*e);
    vec3 n=normalize(vec3(-dir*s,1.));
    vec3 v=-rd, H=normalize(L+v), T=vec3(-dir.y,dir.x,0.);
    float dif=max(dot(n,L),0.);
    float at=mod(a+PI*.75,2.*PI), turn=uRot+PI*.75, arc=PI*1.5;
    float litA=smoothstep(.02,-.02,at-turn)*step(at,arc+.02);
    float litS=glowArc(at,turn,.22);
    vec3 c;
    if(r>R1){
      // 돌려 깎은 금속: 접선 방향 결이 만드는 부채꼴 광택
      float th=dot(T,H); float fan=pow(sqrt(max(1.-th*th,0.)),160.);
      vec3 H2=normalize(normalize(vec3(-.75,-.5,.9))+v); float t2=dot(T,H2); float fan2=pow(sqrt(max(1.-t2*t2,0.)),90.);
      float hair=.94+.06*sin(r*900.)+.05*(hash(vec2(floor(r*420.),3.))-.5);
      vec3 rf=reflect(-v,n);
      float base=.045+.12*dif+.42*env(rf)+uDay*.34;
      c=uMetal*(base+(1.65*fan+.42*fan2)*smoothstep(.35,.95,n.z))*hair;
      float bevel=smoothstep(.94,.985,r); c+=uMetal*bevel*pow(max(dot(n,normalize(vec3(-.35,.85,.5))),0.),7.)*1.1;
      c+=uGlow*litS*exp(-(r-R1)*30.)*.55*uPower;
      // 지침
      float d=abs(atan(sin(a-uRot),cos(a-uRot)))*r;
      float nd=smoothstep(.0105+unit,.0105-unit,d)*smoothstep(.882,.888,r)*smoothstep(.962,.956,r);
      c=mix(c,mix(vec3(.9),uGlow*1.5,.5*uPower),nd);
    } else if(r>R2){
      // 확산판 조명
      float x=(r-R2)/(R1-R2); float prof=sin(clamp(x,0.,1.)*PI);
      vec3 off=uCloth*.35+.02;
      vec3 onc=mix(uGlow,vec3(1.,.95,.86),.55*prof*prof)*(.65+.75*prof);
      float flick=1.-uLost*.35*step(.5,hash(vec2(floor(uTime*18.),2.)));
      c=mix(off,onc,litA*uPower*flick);
      float tip=exp(-pow((at-turn)*r*16.,2.)); c+=uGlow*tip*.8*prof*uPower;
    } else {
      // 천: 엇갈려 짠 결과 가장자리 솜털빛
      vec2 g=p.xy*78.; float k=smoothstep(1.4,.5,78.*unit);
      float weave=mix(.5,.5+.5*sin(g.x+sin(g.y)*.6)*sin(g.y+sin(g.x)*.6),k);
      float nv=max(dot(n,v),0.);
      c=uCloth*(.32+1.05*pow(dif,1.3))*(.72+.56*weave);
      c+=uCloth*pow(1.-nv,2.)*1.2;
      c*=mix(1.,.55,smoothstep(.70,R2,r));
      c+=uGlow*litS*exp(-(R2-r)*13.)*.34*uPower*(.7+.6*weave);
      // 천 뒤에서 비치는 점등: 32주 활동량
      float seg=(a+PI)/(2.*PI)*32.; int id=int(floor(seg))&31; float fx=fract(seg)-.5;
      float row=(r-.30)/.050; float fr=fract(row)-.5; float ri=floor(row);
      if(row>0.&&row<8.){
        float dd=length(vec2(fx*2.*PI/32.*r,fr*.050));
        float lv=uLevels[id]*8.*(1.-uLost*.75)+uPulse*1.3*sin(uTime*11.+float(id)*1.9);
        float on=smoothstep(-.2,.6,lv-ri);
        float dot_=smoothstep(.0135,.0065,dd), soft=exp(-dd*dd*2600.);
        c+=uGlow*(dot_*1.0+soft*.22)*on*uPower*(.8+.4*weave)*mix(.62,1.,ri/8.);
        c+=uCloth*dot_*(1.-on)*.35;
      }
      // 가운데 금속 배지
      if(r<.104){
        float th=dot(T,H); float fan=pow(sqrt(max(1.-th*th,0.)),70.);
        vec3 m=uMetal*(.22+.3*dif+.95*fan);
        c=mix(c,m,smoothstep(.104,.104-2.*unit,r));
      }
    }
    c*=mix(.35,1.,uPower);
    float cov=smoothstep(R0+unit,R0-unit*1.5,max(rSil,r-.0));
    cov=max(cov,step(r,R0-.03));
    col=mix(col,c,cov); alpha=mix(alpha,1.,cov);
  }

  col=1.-exp(-col*1.28);                       // 밝은 곳을 눌러 준다
  col=pow(col,vec3(.86));
  col+=(hash(gl_FragCoord.xy+fract(uTime))-.5)/210.*step(.004,max(alpha,max(col.r,col.g)));
  o=vec4(max(col,0.),clamp(max(alpha,0.),0.,1.));
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

export function toRgb(v) {
  const m = v.trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return [1, 1, 1];
  const n = parseInt(m[1], 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((c) => c ** 2.0);
}

const NAMES = ['uRes', 'uScale', 'uTime', 'uRot', 'uMouse', 'uTilt', 'uPulse', 'uPower', 'uLost', 'uLevels', 'uGlow', 'uMetal', 'uCloth', 'uDay'];

export class Dial {
  constructor(canvas) {
    this.canvas = canvas;
    this.state = {
      rot: -Math.PI * 0.75, mouse: [-0.4, 0.7], tilt: [0, 0], pulse: 0, power: 0, lost: 0, scale: 0.7,
      levels: new Float32Array(32), glow: [1, 0.45, 0.12], metal: [0.5, 0.5, 0.52], cloth: [0.05, 0.05, 0.055], day: 0,
    };
    this.ratio = Math.min(devicePixelRatio || 1, 2) * (devicePixelRatio >= 1.5 ? 0.85 : 1.35);
    this.cost = 0;
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    this.ok = !!gl;
    if (!gl) return;
    this.gl = gl;
    this.build();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; });
    canvas.addEventListener('webglcontextrestored', () => { this.build(); this.ok = true; });
  }
  build() {
    const gl = this.gl, prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = Object.fromEntries(NAMES.map((n) => [n, gl.getUniformLocation(prog, n)]));
  }
  resize() {
    const w = Math.max(2, Math.round(this.canvas.clientWidth * this.ratio)), h = Math.max(2, Math.round(this.canvas.clientHeight * this.ratio));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }
  // 느린 그래픽 장치에서는 해상도를 단계로 낮춘다
  pace(dt) {
    this.cost += (dt - this.cost) * 0.05;
    if (this.cost > 0.026 && this.ratio > 0.7) { this.ratio *= 0.8; this.cost = 0.016; this.resize(); }
  }
  draw(time) {
    if (!this.ok) return;
    const { gl, u, state: s } = this;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    for (const [n, v] of [['uScale', s.scale], ['uTime', time], ['uRot', s.rot], ['uPulse', s.pulse], ['uPower', s.power], ['uLost', s.lost], ['uDay', s.day]]) gl.uniform1f(u[n], v);
    gl.uniform2fv(u.uMouse, s.mouse);
    gl.uniform2fv(u.uTilt, s.tilt);
    gl.uniform1fv(u.uLevels, s.levels);
    gl.uniform3fv(u.uGlow, s.glow);
    gl.uniform3fv(u.uMetal, s.metal);
    gl.uniform3fv(u.uCloth, s.cloth);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
