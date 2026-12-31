// La haie de bambous : l'illustration 4K découpée en troncs. Au repos elle est identique à l'image ;
// chaque tronc est une pièce bombée posée à sa propre profondeur, que la lame fait tomber.
import { Scene, PerspectiveCamera, ShaderMaterial, Mesh, PlaneGeometry, BufferGeometry, BufferAttribute, DoubleSide, Vector2, Vector4 } from 'three';
import TRONCS from './troncs.json';
import { cadre, borne } from './etat.js';

const L = 2000, R = 16 / 9, HI = L / R, PENTE = .1095;     // repère des relevés : 2000 × 1125
const coupeY = (x) => 690 - PENTE * (x - 297);
const D = 5, DEMI = Math.tan(22.5 * Math.PI / 180) * D;     // caméra et demi-hauteur visible
const HAUT = -1300;                                         // les troncs continuent au-dessus de l'image (texture en miroir)
let g = 11; const alea = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };

const bordA = (e, i, y) => {
  let k = 0; while (k < e.length - 2 && y > e[k + 1][0]) k++;
  const a = e[k], b = e[k + 1]; return a[i] + (b[i] - a[i]) * (y - a[0]) / (b[0] - a[0]);
};

// une grille par pièce, fusionnée en un seul maillage par calque
function maillage(pieces, haut, nx, ny) {
  const pos = [], uv = [], piv = [], inf = [], idx = [];
  for (const p of pieces) {
    const base = uv.length / 2, cx = (p.g(coupeY(p.x)) + p.d(coupeY(p.x))) / 2, cy = coupeY(cx), r = (p.d(cy) - p.g(cy)) / 2, b = p.fond ? 0 : r * .225;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const a = i / nx, xc = cx + (a * 2 - 1) * r, arc = coupeY(xc) + (p.fond ? 20 : b * Math.sqrt(Math.max(0, 1 - (a * 2 - 1) ** 2)) + 5);
      const y = haut ? HAUT + (arc - HAUT) * j / ny : coupeY(xc) - (p.fond ? 24 : b + 14) + (HI + 40 - coupeY(xc)) * j / ny, x = p.g(y) + (p.d(y) - p.g(y)) * a;
      uv.push(x, y); piv.push(cx, cy, p.z); inf.push(a, p.s, p.s2, p.fond ? 0 : r); pos.push(0, 0, 0);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = base + j * (nx + 1) + i; idx.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
  }
  const geo = new BufferGeometry(), A = (n, v, t) => geo.setAttribute(n, new BufferAttribute(new Float32Array(v), t));
  A('position', pos, 3); A('aP', uv, 2); A('aC', piv, 3); A('aI', inf, 4); geo.setIndex(idx); return geo;
}

const commun = /* glsl */`
  uniform vec4 uK;uniform vec2 uE;uniform float uPousse,uCoupe,uChute,uT;uniform vec4 uLame;
  float ecranX(float x){return (x/${L.toFixed(1)}-uK.x)/uK.z;}
  float passe(float x){return clamp((uCoupe-clamp(ecranX(x),-.035,1.)*.56-.02)/.42,0.,1.);}
  // image → monde, en compensant la profondeur : au repos rien ne se décale
  vec3 pose(vec2 p,float z){vec2 s=(p/vec2(${L.toFixed(1)},${HI.toFixed(1)})-uK.xy)/uK.zw-.5;return vec3(s.x*2.*uE.x*(1.-z/${D.toFixed(1)}),-s.y*2.*uE.y*(1.-z/${D.toFixed(1)}),z);}
  mat2 tour(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
`;
const sommets = /* glsl */`${commun}
  attribute vec2 aP;attribute vec3 aC;attribute vec4 aI;uniform float uHaut;
  varying vec2 vP;varying vec4 vI;varying float vT,vE,vD;varying vec3 vM;
  void main(){
    float t=passe(aC.x),fondu=step(aI.w,.5),bombe=sqrt(max(0.,1.-pow(aI.x*2.-1.,2.)))*aI.w/${HI.toFixed(1)}*uE.y*1.3/uK.w;
    float z=aC.z*.85;vec3 p=pose(aP,z+bombe),c=pose(aC.xy,z);
    // entrée : l'arrière-plan sort de l'ombre, les troncs se referment comme un rideau
    float s=mix(.34-aC.z*.22+aI.y*.16,0.,fondu),e=clamp((uPousse-s)/(1.-.34-.16),0.,1.);e=1.-pow(1.-e,3.);
    float cote=c.x<0.?-1.:1.;
    if(fondu<.5){p.x+=cote*(1.-e)*(uE.x*(1.1+aC.z*.9)+1.2);p.z+=(1.-e)*(.4+aC.z*1.1);p.xy=mix(p.xy,tour(cote*(1.-e)*.12)*p.xy,1.);}
    else{float q=1.+.3*(1.-e);p.xy*=q;}
    p.x+=sin(uT*.7+aI.y*20.)*.0026*(p.y+uE.y)*(1.-fondu);
    if(uHaut>.5){
      if(t>0.){
        float lourd=aI.w/110.,gl=smoothstep(0.,.3,t),k=max(0.,t-.12)/.88,k2=k*k;
        vec3 q=p-c;q.xy=tour((aI.y-.5)*mix(.5,1.15,1.-lourd)*k2)*q.xy;float b=(.10+aI.z*.42)*k2;q.yz=tour(b)*q.yz;p=q+c;
        // la pièce glisse d'abord le long de la coupe, puis tombe vers nous
        p.xy-=vec2(1.,${PENTE})*(.05+.10*lourd)*gl;p.z+=.05*gl+(.25+.9*aI.z)*k2*(1.-fondu*.7);
        p.y-=(2.6*k2+7.4*pow(k,3.2))*(1.-.12*lourd);p.x+=(aI.z-.5)*.7*k2;
      }
    }else{
      p.x+=sin(t*22.)*.022*(1.-t)*step(.001,t)*(p.y+uE.y)*(1.-fondu*.6);
      float d=clamp(uChute*1.4-mix(.08+aI.y*.32,.2,fondu),0.,1.);p.y-=d*d*(3.-2.*d)*uE.y*2.6;p.z+=d*d*aC.z*.6;
    }
    vP=aP;vI=aI;vT=t;vE=e;vM=p;
    float a=aI.x*2.-1.,arc=aI.w*.225*sqrt(max(0.,1.-a*a));vD=aP.y-(690.-${PENTE}*(aP.x-297.)+arc); // distance à la tranche
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
`;
const pixels = /* glsl */`
  uniform sampler2D uTex;uniform vec4 uLame;uniform float uHaut,uPousse;varying vec2 vP;varying vec4 vI;varying float vT,vE,vD;varying vec3 vM;
  void main(){
    vec4 k=texture2D(uTex,vec2(vP.x/${L.toFixed(1)},1.-vP.y/${HI.toFixed(1)}));float fondu=step(vI.w,.5);
    float lx=vI.x*vI.w*2.,al=mix(smoothstep(.5,4.5,min(lx,vI.w*2.-lx)),1.,fondu)*(uHaut>.5?1.:k.a);
    vec3 c=k.rgb*mix(.25+.75*vE,smoothstep(.42,1.,uPousse),fondu);
    // la lame éclaire le bois mouillé au passage
    vec3 d=uLame.xyz-vM;float r=dot(d,d);c+=(c*2.6+.012)*vec3(1.,.55,.16)*uLame.w/(1.+r*4.2);
    // bord de coupe : blanc, orange, puis braise
    float vif=smoothstep(0.,.015,vT)*(1.-smoothstep(.02,.32,vT)),chaud=smoothstep(0.,.015,vT)*(1.-smoothstep(.12,.85,vT)),e=abs(vD);
    if(uHaut>.5){c+=(vec3(1.,.34,.05)*exp(-e*.05)*.9+vec3(1.,.62,.2)*exp(-e*.22)*1.2)*chaud+vec3(1.,.93,.75)*exp(-e*.5)*vif*1.8;c*=1.-.35*smoothstep(.2,.8,vT)*(1.-exp(-e*.004));}
    else{float clair=smoothstep(.16,.5,k.r),dessus=1.-smoothstep(-2.,8.,vD);c+=vec3(1.,.42,.07)*dessus*(clair*1.1+.22)*chaud+vec3(1.,.9,.7)*dessus*clair*vif;c+=vec3(1.,.36,.05)*exp(-max(vD,0.)*.045)*chaud*.5;}
    if(uHaut<.5&&vT<=0.)al*=step(mix(4.,19.,fondu),vD); // la tranche n'existe pas avant la lame
    al*=mix(1.,step(.42,uPousse),fondu)*smoothstep(-1290.,-760.,vP.y)*(1.-fondu*smoothstep(.62,.86,vT)*uHaut); // le haut des troncs se perd dans l'ombre
    gl_FragColor=vec4(c,al);}
`;

// quatre feuilles prélevées dans l'image : attache, pointe, largeur
const FEUILLES = [[120, 94, 306, 232, 44], [505, 812, 655, 934, 34], [1800, 100, 1668, 262, 40], [1606, 757, 1719, 870, 34]];

export function creerHaie({ temps, tex }) {
  const scene = new Scene(), cam = new PerspectiveCamera(45, 1, .1, 30); cam.position.z = D;
  const u = { uT: temps, uK: { value: new Vector4(0, 0, 1, 1) }, uE: { value: new Vector2(DEMI * R, DEMI) }, uPousse: { value: 0 }, uCoupe: { value: 0 }, uChute: { value: 0 }, uLame: { value: new Vector4(-9, 0, 0, 0) } };

  const troncs = TRONCS.map((t) => ({ g: (y) => bordA(t.e, 1, y), d: (y) => bordA(t.e, 2, y), x: (t.e[2][1] + t.e[2][2]) / 2, z: t.z, s: alea(), s2: alea() })).sort((a, b) => a.z - b.z);
  const N = 17, bord = Array.from({ length: N + 1 }, (_, i) => (i === 0 ? -80 : i === N ? L + 80 : L * i / N + (alea() - .5) * 40));
  const fond = Array.from({ length: N }, (_, i) => ({ g: () => bord[i] - 9, d: () => bord[i + 1] + 9, x: (bord[i] + bord[i + 1]) / 2, z: 0, s: alea(), s2: alea(), fond: true }));

  const T = {}; let pret = false;
  const matiere = (nom, haut) => new ShaderMaterial({ uniforms: { ...u, uTex: { value: null }, uHaut: { value: haut } }, vertexShader: sommets, fragmentShader: pixels, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, name: nom });
  const calques = [['bambous-fond-coupes', fond, 0, 1, 10], ['bambous-fond', fond, 1, 1, 14], ['bambous-coupes', troncs, 0, 14, 14], ['bambous', troncs, 1, 14, 22]].map(([nom, p, haut, nx, ny], i) => {
    const m = new Mesh(maillage(p, haut, nx, ny), matiere(nom, haut)); m.frustumCulled = false; m.renderOrder = i; scene.add(m); return [nom, m];
  });

  // l'image précédente s'éteint sous un seul voile uni ; l'arrière-plan s'allume ensuite dans ce noir, sans raccord visible
  const voile = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: { uPousse: u.uPousse }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float uPousse;void main(){gl_FragColor=vec4(0.,0.,0.,smoothstep(.02,.4,uPousse));}' }));
  voile.frustumCulled = false; voile.renderOrder = -1; scene.add(voile);

  // feuilles arrachées par la lame
  {
    const pos = [], fu = [], fc = [], fi = [], idx = [], n = 64;
    for (let k = 0; k < n; k++) {
      const [x0, y0, x1, y1, l] = FEUILLES[k % 4], x = alea() * L, y = coupeY(x) + (alea() - .62) * 420, b = fu.length / 2, nx = -(y1 - y0) / Math.hypot(x1 - x0, y1 - y0), ny = (x1 - x0) / Math.hypot(x1 - x0, y1 - y0), s1 = alea(), s2 = alea();
      for (let j = 0; j <= 6; j++) for (const c of [-1, 1]) {
        const v = j / 6, w = l * .5 * Math.sin(Math.PI * Math.min(1, v * .9 + .06)) ** .8 * c;
        pos.push(w / 110, (v - .5) * Math.hypot(x1 - x0, y1 - y0) / 110, Math.sin(v * 3) * .18); fu.push(x0 + (x1 - x0) * v + nx * w * .8, y0 + (y1 - y0) * v + ny * w * .8); fc.push(x, y, .5 + s2 * .9); fi.push(s1, s2);
      }
      for (let j = 0; j < 6; j++) { const q = b + j * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
    }
    const geo = new BufferGeometry(), A = (nm, v, t) => geo.setAttribute(nm, new BufferAttribute(new Float32Array(v), t)); A('position', pos, 3); A('aP', fu, 2); A('aC', fc, 3); A('aI', fi, 2); geo.setIndex(idx);
    const m = new Mesh(geo, new ShaderMaterial({
      uniforms: { ...u, uTex: { value: null } }, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide,
      vertexShader: `${commun} attribute vec2 aP;attribute vec3 aC;attribute vec2 aI;varying vec2 vP;varying float vT;varying vec3 vM;
        void main(){float t=clamp(passe(aC.x)*1.05-.02,0.,1.);vP=aP;vT=t;vec3 q=position*smoothstep(0.,.08,t)*(.10+.17*aI.y)*uE.y/uK.w*.55;
          q.xy=tour(aI.x*6.3+t*(aI.y-.5)*9.)*q.xy;q.xz=tour(aI.y*6.3+t*(aI.x-.3)*11.)*q.xz;q.yz=tour(t*(aI.x-.5)*8.)*q.yz;
          vec3 c=pose(aC.xy,aC.z);float k=1.-exp(-t*5.);
          c+=vec3((aI.x-.35)*1.7*k+sin(t*9.+aI.x*20.)*.16*t,(aI.y*1.1-.1)*k-3.7*t*t,(aI.y-.3)*1.2*k);c.y-=uChute*uChute*1.5;
          vM=c+q;gl_Position=projectionMatrix*viewMatrix*vec4(vM,1.);}`,
      fragmentShader: `uniform sampler2D uTex;uniform vec4 uLame;varying vec2 vP;varying float vT;varying vec3 vM;
        void main(){vec3 c=texture2D(uTex,vec2(vP.x/${L.toFixed(1)},1.-vP.y/${HI.toFixed(1)})).rgb*.95;if(vT<=0.||vT>=1.)discard;vec3 d=uLame.xyz-vM;
          c+=(c*2.6+.02)*vec3(1.,.5,.14)*uLame.w/(1.+dot(d,d)*4.);gl_FragColor=vec4(c,1.-smoothstep(.85,1.,vT));}`,
    })); m.frustumCulled = false; m.renderOrder = 9; scene.add(m); calques.push(['bambous', m]);
  }

  function charger() { return Promise.all(['bambous-fond', 'bambous', 'bambous-coupes', 'bambous-fond-coupes'].map((n) => tex(n, true).then((t) => { T[n] = t; }))).then(() => { calques.forEach(([n, m]) => { m.material.uniforms.uTex.value = T[n]; }); pret = true; }); }

  const vider = () => { pret = false; for (const n in T) { T[n].dispose(); delete T[n]; } calques.forEach(([, m]) => { m.material.uniforms.uTex.value = null; }); };

  const lameX = (s) => (s.coupe - .02) / .56;
  let k = { x: 0, y: 0, w: 1, h: 1 }, ratio = R;
  function taille(r) { ratio = r; cam.aspect = r; cam.updateProjectionMatrix(); u.uE.value.set(DEMI * r, DEMI); }
  // hauteur de la lame à l'écran (0–1)
  const lameY = (x) => (coupeY((k.x + x * k.w) * L) / HI - k.y) / k.h;
  function rendre(rendu, s, mx, my) {
    if (!pret) return;
    k = cadre(R, ratio, 1.07 + .07 * borne(s.coupe), .575, .54, 0); u.uK.value.set(k.x, k.y, k.w, k.h);
    u.uPousse.value = s.pousse; voile.visible = s.coupe <= 0; u.uCoupe.value = s.coupe; u.uChute.value = s.chute;
    const x = lameX(s); u.uLame.value.set((x - .5) * 2 * DEMI * ratio, (.5 - lameY(x)) * 2 * DEMI, 1.15, s.coupe > 0 ? 1.7 * borne(s.coupe * 40) * (1 - borne((s.coupe - .56) * 5)) : 0);
    cam.position.x = mx * .05; cam.position.y = -my * .03;
    rendu.render(scene, cam);
  }
  const lame = (s) => { const x = lameX(s); return { x, y: lameY(x), pente: PENTE }; };
  return { rendre, preparer: (rendu) => rendu.compileAsync(scene, cam), charger, vider, taille, lame, pret: () => pret };
}
