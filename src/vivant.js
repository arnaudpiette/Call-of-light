// Les captures du jeu prennent vie : énergie qui coule et déborde, brume, cercle de runes qui tourne au sol.
// Une seule carte graphique pour toutes : elle peint chaque image, recopiée ensuite dans son cadre. En cas de souci, l'image fixe reste dessous.
import { bruit, vie } from './glsl.js';
import { base, calme, tactile } from './etat.js';

// repère du cercle au sol, relevé sur l'illustration (centre, rayons, fuite)
const VUES = {
  combat:    { fond: 'combat-nu', bande: 'cercle', mode: 1, force: 1, brume: .20, ton: [.62, .27, .14] },
  torii:     { fond: 'torii', mode: 0, force: 1.15, brume: .34, ton: [.95, .52, .20] },
  usaretama: { fond: 'usaretama', mode: 2, force: 1.25, brume: .42, ton: [.30, .29, .42] },
};
const FRAG = `#version 300 es
precision highp float;
#define texture2D texture
in vec2 vU;out vec4 sortie;
uniform sampler2D uT,uE,uC;uniform float uTemps,uForce,uBrume,uMode;uniform vec3 uTon;uniform vec4 uCadre;
${bruit}${vie}
const float ASP=1.77778;
vec3 feu(float l){return vec3(1.,.24+.46*l,.03+.24*l*l)*l;}
vec3 cercle(vec3 k,vec2 u,float t){
  const vec2 C=vec2(.49458,.57471),S=vec2(.14986,.16721);const float P=.17052;
  float v=(u.y-C.y)/S.y,d=1.+P*v;if(d<.2)return k;vec2 g=vec2(0.,v/d);g.x=(u.x-C.x)/S.x*(1.-P*g.y);
  float r=length(g);if(r>2.6)return k;float a=atan(g.y,g.x),A=a/6.28318;
  float respire=.8+.2*sin(t*1.3)+.12*sin(t*3.1+a*2.);
  // les tirs passent devant le cercle
  float devant=smoothstep(.02,.35,textureLod(uE,vec2(u.x,1.-u.y),1.5).r);
  // runes et anneau intérieur tournent dans un sens, l'anneau de feu dans l'autre
  float ext=smoothstep(.945,.965,r);vec2 tr=(nappe(vec2(A*3.,r*1.2-t*.10)).rg-.5);
  float rr=r+tr.x*(.012+.075*ext),s1=A-t*.013,s2=A+t*.030+tr.y*.02;
  float l=(rr>.72&&rr<1.10)?mix(textureLod(uC,vec2(s1,1.-(rr-.72)/.38),0.).r,textureLod(uC,vec2(s2,1.-(rr-.72)/.38),0.).r*1.15,ext):0.;
  // une lueur fait le tour et réveille les runes une à une
  float tour=pow(.5+.5*cos(a-t*1.1),6.)+.7*pow(.5+.5*cos(a-t*1.1+3.14159),10.);
  l*=(.78+.22*respire)+tour*.45*(1.-ext)+ext*.25*smoothstep(.4,.8,nappe(vec2(A*2.+t*.05,.3)).g);
  vec3 lum=feu(min(l,1.2));
  // flammes qui montent de l'anneau : le sol est vu de biais, elles s'élèvent vers le haut de l'image
  float fl=0.;for(int i=1;i<=7;i++){float h=float(i)/7.,y=u.y+h*.085*respire;float w=(y-C.y)/S.y,e=1.+P*w;vec2 q=vec2(0.,w/e);q.x=(u.x+(nappe(vec2(u.x*2.4,u.y*2.4+t*.22)).r-.5)*.030*h-C.x)/S.x*(1.-P*q.y);
    float qr=length(q),qa=atan(q.y,q.x)/6.28318;float n=nappe(vec2(qa*4.+.13*h,t*.42-h*.55)).g;fl+=exp(-abs(qr-1.)*34.)*smoothstep(.40+.30*h,.86,n)*(1.-h);}
  lum+=vec3(1.,.44,.09)*fl*.36+vec3(1.,.7,.3)*fl*fl*.05;
  // ondes au sol : elles partent du héros et débordent du cercle
  for(int i=0;i<2;i++){float o=fract(t*.24+float(i)*.5),R=.25+o*1.95;float n=nappe(vec2(A*3.,o*.3)).b;lum+=vec3(1.,.36,.06)*(exp(-abs(r-R)*(60.-34.*o))*.55+exp(-abs(r-R)*9.)*.09)*(1.-o)*smoothstep(0.,.18,o)*(.35+1.1*n);}
  // veines d'énergie qui rampent hors du cercle
  float ph=t*.5,f=fract(ph),id=floor(ph);vec2 z=g*.42+(nappe(g*.3+t*.01).rg-.5)*.4;float ve=exp(-abs(nappe(z-normalize(g+1e-4)*f*.07+id*.37).r-.5)*85.)*(1.-abs(2.*f-1.))+exp(-abs(nappe(z-normalize(g+1e-4)*fract(f+.5)*.07+floor(ph+.5)*.37+.5).g-.5)*85.)*abs(2.*f-1.);
  lum+=vec3(1.,.40,.08)*ve*(exp(-abs(r-1.)*4.2)*.75+exp(-abs(r-.86)*9.)*.2)*respire;
  // la chaleur éclaire la terre
  k*=1.+vec3(.55,.42,.16)*(exp(-abs(r-1.)*3.6)*.5*respire+.2*exp(-r*r*1.4));
  return k+lum*(1.-.8*devant)*(1.-clamp(k,0.,1.)*.6);}
void main(){
  vec2 u=uCadre.xy+vU*uCadre.zw;float t=uTemps;
  if(uMode<.5){vec2 c=u-vec2(.5,.36);u-=c*.010*sin(t*.8)*exp(-dot(c,c)*9.);}         // le portail respire
  vec2 q=u*vec2(ASP,1.),p=u;
  float br=brume(q*1.15,t*1.5),b2=brume(q*1.9+.37,t*2.1);
  if(uMode>1.5){vec2 w=(nappe(q*.7+vec2(t*.018,0.)).rg-.5)*.022;vec2 c=(u-vec2(.47,.45))/vec2(.10,.30);p=u+w*smoothstep(.6,1.6,length(c))*smoothstep(.22,.30,u.x);}
  float lo=niveau(uT,uCadre.w);vec3 k=textureLod(uT,vec2(p.x,1.-p.y),lo).rgb;float lu=dot(textureLod(uT,vec2(u.x,1.-u.y),4.).rgb,vec3(.3,.5,.2));
  if(uMode>.5&&uMode<1.5)k=cercle(k,u,t);
  // la brume prend la lumière du décor
  float zone=uMode<.5?smoothstep(.30,.95,u.y)*.8+.35*exp(-pow((u.x-.5)*4.,2.)):uMode<1.5?.55+.45*smoothstep(.9,.1,u.y):smoothstep(.02,.16,lu);
  k*=1.+(br-.5)*uBrume*.9*zone;k+=uTon*(br*.65+b2*.35)*uBrume*zone*(.18+1.5*lu)*(1.-k);
  k=vif(uT,uE,p,ASP,k,uForce,vec4(uMode>1.5?vec3(.62,.30,1.):vec3(1.,.42,.08),uMode>.5?1.:0.),t,lo);
  if(uMode>1.5){ // les yeux rouges clignent dans la brume
    float m=max(k.r-max(k.g,k.b)*1.25,0.);k+=vec3(1.,.12,.04)*m*(1.4+1.2*sin(t*2.+floor(u.x*24.)*1.7));}
  sortie=vec4(k,1.);}`;

export function creerVivant(images) {
  if (calme) return { animer() {}, montrer() {} };
  let g, prog, U = {}, bruitT = null, perdu = false, essais = 0, file = Promise.resolve(), dernier = 0, lent = 0, qualite = 1;
  const toile = document.createElement('canvas'), jeux = {}, cadres = [];
  const petit = Math.min(innerWidth, innerHeight) < 600 || innerWidth < 800;

  function preparer() {
    if (g) return !perdu; if (essais++) return false;
    g = toile.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g) return false;
    toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdu = true; for (const n in jeux) delete jeux[n]; bruitT = null; cadres.forEach((c) => c.cv.classList.remove('vit')); });
    toile.addEventListener('webglcontextrestored', () => { perdu = false; if (monter()) cadres.forEach((c) => { if (c.pres || c.vis) charger(c.nom); }); });
    return monter();
  }
  function monter() {
    const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s; };
    prog = g.createProgram(); const v = sh(g.VERTEX_SHADER, '#version 300 es\nout vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'), f = sh(g.FRAGMENT_SHADER, FRAG);
    g.attachShader(prog, v); g.attachShader(prog, f); g.linkProgram(prog);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) { console.warn(g.getShaderInfoLog(f)); perdu = true; return false; }
    g.useProgram(prog); U = {}; for (const n of ['uT', 'uE', 'uC', 'uBruit', 'uTemps', 'uForce', 'uBrume', 'uMode', 'uTon', 'uCadre', 'uPx']) U[n] = g.getUniformLocation(prog, n);
    [U.uT, U.uE, U.uC, U.uBruit].forEach((l, i) => g.uniform1i(l, i)); g.bindVertexArray(g.createVertexArray()); bruitT = null;
    texture('bruit', true).then((t) => { bruitT = t; }).catch(() => {}); return true;
  }
  // décodage hors du fil principal, envoi une image à la fois
  async function texture(nom, repete) {
    const url = `${base}img/${nom}.webp`; let s;
    try { s = await createImageBitmap(await (await fetch(url)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { s = new Image(); s.src = url; await s.decode(); }
    let t = null; file = file.then(() => new Promise((ok) => requestAnimationFrame(() => {
      if (!perdu && !g.isContextLost()) {
        t = g.createTexture(); g.activeTexture(g.TEXTURE7); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, s instanceof Image); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
        g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, s); g.generateMipmap(g.TEXTURE_2D);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, repete ? g.REPEAT : g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, repete === true ? g.REPEAT : g.CLAMP_TO_EDGE);
      } s.close?.(); ok();
    }))); await file; if (!t) throw new Error('carte graphique indisponible'); return t;
  }
  function charger(nom) {
    if (jeux[nom] || !preparer()) return; const V = VUES[nom], j = jeux[nom] = {};
    Promise.all([texture(V.fond + (petit ? '-m' : '')), texture(nom + '-e'), V.bande ? texture(V.bande, 'x') : null]).then((t) => { if (jeux[nom] === j) j.t = t; else t.forEach((x) => x && g.deleteTexture(x)); }).catch(() => { if (jeux[nom] === j) delete jeux[nom]; });
  }
  const liberer = (nom) => { const j = jeux[nom]; if (!j) return; j.t?.forEach((x) => x && g.deleteTexture(x)); delete jeux[nom]; };

  function encadrer(img, nom) {
    const cv = document.createElement('canvas'); cv.className = 'vivante'; cv.setAttribute('aria-hidden', 'true'); img.after(cv);
    const c = { cv, c2: cv.getContext('2d', { alpha: false }), nom, vu: false }; cadres.push(c); return c;
  }
  // les cartes arrivent avant l'image, et repartent quand on s'éloigne : la mémoire du téléphone reste libre
  const pres = new IntersectionObserver((l) => l.forEach((e) => { const c = cadres.find((x) => x.cv === e.target); c.pres = e.isIntersecting; if (c.pres) charger(c.nom); else if (!cadres.some((x) => x.nom === c.nom && x.pres)) { liberer(c.nom); cadres.forEach((x) => { if (x.nom === c.nom) x.cv.classList.remove('vit'); }); } }), { rootMargin: '120% 0px' });
  const vue = new IntersectionObserver((l) => l.forEach((e) => { cadres.find((x) => x.cv === e.target).vu = e.isIntersecting; }));
  images.forEach(([img, nom]) => { const c = encadrer(img, nom); pres.observe(c.cv); vue.observe(c.cv); });
  let grand = null; // la visionneuse
  function montrer(img, nom) { if (!grand) { grand = encadrer(img, nom); grand.vis = true; } grand.nom = nom; grand.cv.classList.remove('vit'); if (nom) charger(nom); }

  function peindre(c, t) {
    const w = c.cv.clientWidth, h = c.cv.clientHeight, j = jeux[c.nom]; if (!w || !j?.t || !bruitT) return;
    const D = Math.min(devicePixelRatio || 1, 1.5) * qualite, W = Math.round(w * D), H = Math.round(h * D); if (c.cv.width !== W || c.cv.height !== H) { c.cv.width = W; c.cv.height = H; }
    if (toile.width < W || toile.height < H) { toile.width = Math.max(toile.width, W); toile.height = Math.max(toile.height, H); }
    const V = VUES[c.nom], r = w / h, R = 16 / 9, cw = Math.min(1, r / R), ch = Math.min(1, R / r);
    g.viewport(0, 0, W, H); [...j.t, bruitT].forEach((x, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, x || bruitT); });
    g.uniform1f(U.uTemps, t % 900); g.uniform1f(U.uForce, V.force); g.uniform1f(U.uBrume, V.brume); g.uniform1f(U.uMode, V.mode); g.uniform1f(U.uPx, H); g.uniform3fv(U.uTon, V.ton); g.uniform4f(U.uCadre, (1 - cw) / 2, (1 - ch) / 2, cw, ch);
    g.drawArrays(g.TRIANGLES, 0, 3); c.c2.drawImage(toile, 0, toile.height - H, W, H, 0, 0, W, H); c.cv.classList.add('vit');
  }
  function animer(t, dt) {
    if (!g || perdu) return; const ouvert = grand?.cv.closest('dialog')?.open, L = ouvert ? [grand] : cadres.filter((c) => c.vu && !c.vis); if (!L.length) return;
    if (t - dernier < (tactile ? .030 : .015)) return; dernier = t;
    if (dt > .04) { if (++lent > 40 && qualite > .6) { qualite *= .8; lent = 0; } } else lent = Math.max(0, lent - .5); // machine modeste : on allège l'image plutôt que le mouvement
    L.forEach((c) => peindre(c, t));
  }
  return { animer, montrer };
}
