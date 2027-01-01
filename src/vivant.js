// Les quatre armes et l'image finale prennent vie : énergie qui coule et déborde, brume, lumière.
// Une seule carte graphique pour toutes : elle peint chaque image, recopiée ensuite dans son cadre. En cas de souci, l'image fixe reste dessous.
import { bruit, vie } from './glsl.js';
import { calme, tactile } from './etat.js';
import { textures } from './textures.js';
import { allure } from './allure.js';

const VUES = {
  // armes : foyer = d'où part l'énergie, heros = ovale (centre, rayons) qui reste net pendant que le décor bouge
  'arme-1': { mode: 3, force: 1.15, brume: .50, ton: [.36, .40, .36], teinte: [1, .44, .08, 1], foyer: [.455, .63], heros: [.36, .53, .13, .30] },
  'arme-2': { mode: 4, force: 1.25, brume: .55, ton: [.22, .34, .62], teinte: [.24, .56, 1, 2], foyer: [.58, .66], heros: [.395, .50, .10, .20] },
  'arme-3': { mode: 5, force: 1.25, brume: .60, ton: [.24, .50, .42], teinte: [.42, 1, .28, 2], foyer: [.567, .53], heros: [.215, .60, .11, .23] },
  'arme-4': { mode: 6, force: 1.35, brume: .55, ton: [.36, .32, .42], teinte: [1, .13, .11, 2], foyer: [.50, .437], heros: [.29, .60, .17, .33] },
  // image finale : le bouton « Être averti de la sortie » attise le feu quand on l'approche
  final: { mode: 7, force: 1.1, brume: .40, ton: [.66, .40, .20], teinte: [1, .46, .08, 1] },
};
const FRAG = `#version 300 es
//LEGER
precision highp float;
#define texture2D texture
in vec2 vU;out vec4 sortie;
#ifdef LEGER
#define BRAISES 1
#else
#define BRAISES 3
#endif
uniform sampler2D uT,uE;uniform float uTemps,uForce,uBrume,uMode;uniform vec3 uTon;uniform vec4 uCadre,uTeinte,uHeros;uniform vec2 uFoyer;uniform float uAsp,uEclat,uEveil;
${bruit}${vie}
// ── armes ──
float lueur(vec2 d,float k){return exp(-dot(d,d)*k);}
// La chaîne tournoie au-dessus de l'eau : tracé relevé sur l'image, de la main (s = 0) à la pointe (s = 1). d = distance à la chaîne.
const vec2 CH[11]=vec2[11](vec2(.356,.497),vec2(.392,.535),vec2(.439,.552),vec2(.489,.554),vec2(.544,.538),vec2(.633,.479),vec2(.669,.463),vec2(.701,.475),vec2(.716,.513),vec2(.689,.580),vec2(.567,.693));
vec2 chaine(vec2 v,vec2 B,float t,out float s,out float d){
  float L=0.;s=0.;d=9.;vec2 x=v*B;
  for(int i=0;i<10;i++){vec2 a=CH[i]*B,b=CH[i+1]*B-a;float l=length(b),h=clamp(dot(x-a,b)/(l*l),0.,1.),e=length(x-a-b*h);if(e<d){d=e;s=L+h*l;}L+=l;}
  s/=L;
  // elle se balance, puis un frisson rapide la parcourt par rafales ; les boucles de gauche frémissent à peine
  float rafale=.45+.55*smoothstep(.42,.62,nappe(vec2(t*.19,.83)).r),large=.030+.028*s,m=smoothstep(.02,.20,s)*(1.-smoothstep(large,large+.045,d));
  vec2 g=(v-vec2(.220,.525))/vec2(.150,.130);float mg=(1.-smoothstep(.75,1.2,length(g)))*smoothstep(.335,.27,v.x)*.6,z=mix(s,v.x*2.,step(.001,mg));
  vec2 vib=vec2(.5*sin(z*24.-t*29.),sin(z*30.-t*25.)+.45*sin(z*52.+t*37.))*.0030*rafale,bal=vec2(.7*sin(t*1.3+z*2.5),sin(t*1.7+z*3.5))*.0045*s;
  return ((vib+bal)*m+vib*mg)/B;}
// lumière : un halo qui respire et des décharges qui filent de la main à la pointe
vec3 foudre(float s,float d,float t,inout vec3 k,vec3 c){
  float pouls=0.;for(int i=0;i<2;i++){float g=fract(t*.42+float(i)*.5)*1.5-.1,e=s-g;pouls+=exp(-abs(e)*(e>0.?34.:8.))*smoothstep(1.4,1.05,g);}
  k*=1.+c*exp(-d*30.)*(.25+.15*sin(t*2.3)+1.1*pouls);
  return c*(exp(-d*20.)*(.10+.05*sin(t*2.3)+.34*pouls)+exp(-d*d*2600.)*pouls*.55)+vec3(.75,.88,1.)*exp(-d*d*9000.)*pouls*.5;}
void arme(){
  vec2 u=uCadre.xy+vU*uCadre.zw,A=vec2(uAsp,1.),q=u*A,p=u,f=(u-uFoyer)*A;float t=uTemps,r=length(f);
  float ener=textureLod(uE,vec2(u.x,1.-u.y),4.).r,decor=smoothstep(.75,1.5,length((u-uHeros.xy)/uHeros.zw))*(1.-smoothstep(.02,.16,ener));
  vec2 w=nappe(q*.7+vec2(t*.018,0.)).rg-.5;p+=w*.014*decor;float cs=0.,cd=9.;
  if(uMode>3.5&&uMode<4.5){ // la chaîne vibre ; plus bas, loin d'elle, l'eau frissonne et les herbes se couchent
    p-=chaine(u,A,t,cs,cd);float bas=smoothstep(.62,.84,u.y)*decor*smoothstep(.05,.14,cd),herbe=smoothstep(.62,.72,u.x)+smoothstep(.26,.16,u.x);
    p.x+=bas*(sin(u.y*95.-t*2.6+w.x*14.)*.0026*(1.-min(herbe,1.))+sin(t*1.15+u.x*7.+w.y*9.)*.010*(1.-u.y)*herbe);}
  if(uMode>4.5&&uMode<5.5){ // l'étoile vibre sur son axe, comme retenue par la chaîne
    float an=(sin(t*1.7)*.055+sin(t*4.3)*.018)*(1.+uEveil*3.)*smoothstep(.30,.10,r),c=cos(an),s=sin(an);p+=(vec2(f.x*c-f.y*s,f.x*s+f.y*c)-f)/A;}
  if(uMode>5.5)p.x+=sin(t*.16)*.016*smoothstep(.36,.16,u.y)*(1.-lueur((u-vec2(.30,.20))*A,90.)); // les nuages dérivent autour de l'éclipse
  float lo=niveau(uT,uCadre.w);vec3 k=textureLod(uT,vec2(p.x,1.-p.y),lo).rgb;float lu=dot(textureLod(uT,vec2(u.x,1.-u.y),4.).rgb,vec3(.3,.5,.2));
  // brume
  float br=brume(q*1.15,t*1.5),b2=brume(q*1.9+.37,t*2.1),zone=(.30+.70*smoothstep(.02,.16,lu))*(.35+.65*decor);
  k*=1.+(br-.5)*uBrume*.8*zone;k+=uTon*(br*.65+b2*.35)*uBrume*zone*(.12+1.5*lu)*(1.-k);
  // la lumière de l'arme danse sur le décor
  float va=.62+.38*nappe(vec2(t*.21,.37)).r*2.-.38,force=uForce*(.55+.45*uEclat)*(1.+uEveil*.9);
  k*=1.+uTeinte.rgb*(lueur(f,7.)*.75+lueur(f,1.8)*.28)*(va-.35+uEveil*1.2)*uEclat;
  vec3 net=k;k=vif(uT,uE,p,uAsp,k,force,uTeinte,t,lo);vec3 aj=vec3(0.);
  if(uMode>4.5&&uMode<5.5)k=mix(k,net,lueur(f,420.)); // le cœur de l'étoile reste bien rond
  if(uMode<3.5){ // braises soulevées par la course
    for(int i=0;i<2;i++){float g=float(i),n=11.+7.*g;vec2 z=q*n+vec2(-t*(.5+.3*g)+sin(t*.8+q.y*6.)*.4,t*(1.1+.5*g)),id=floor(z);float al=h2(id+g*31.);z=fract(z)-.5-(vec2(fract(al*17.3),fract(al*41.7))-.5)*.7;
      aj+=vec3(1.,.42,.08)*smoothstep(.085,.0,length(z))*step(.80,al)*(.45+.55*sin(t*(3.+al*6.)+al*40.))*(lueur(f*vec2(.75,1.),5.)*1.1);}
  }else if(uMode<4.5){ // la foudre court dans les maillons, ses éclats éclairent le marais
    aj+=foudre(cs,cd,t,k,uTeinte.rgb);
    float ec=smoothstep(.70,.80,nappe(vec2(t*.55,.11)).g);k*=1.+uTeinte.rgb*ec*.7*uEclat*lueur(f*.8,1.6);
  }else if(uMode<5.5){ // le cœur bat et pousse des anneaux de lumière
    float bat=pow(.5+.5*sin(t*2.4),3.);aj+=uTeinte.rgb*lueur(f,90.)*(.25+.55*bat)+vec3(.9,1.,.8)*lueur(f,900.)*bat*.5;
    for(int i=0;i<2;i++){float g=fract(t*.382+float(i)*.5),n=nappe(vec2(atan(f.y,f.x)/6.28318*3.,g*.4)).b;aj+=uTeinte.rgb*(exp(-abs(r-.05-g*.42)*(80.-40.*g))*.42+exp(-abs(r-.05-g*.42)*14.)*.07)*(1.-g)*smoothstep(0.,.15,g)*(.2+1.3*n);}
  }else{ // les deux flèches se chargent, l'éclipse respire
    for(int i=0;i<2;i++){float y=i==0?.424:.4535,g=fract(t*.62+float(i)*.43),x=mix(.33,.655,g*g*(3.-2.*g));vec2 d=(u-vec2(x,y))*A;
      aj+=(uTeinte.rgb*exp(-abs(d.y)*120.)*exp(-abs(d.x)*(d.x>0.?46.:13.))*.95+vec3(1.,.8,.75)*exp(-abs(d.y)*300.-abs(d.x)*70.)*.8)*sin(g*3.1416);
      vec2 e=(u-vec2(.628,y))*A;aj+=uTeinte.rgb*(exp(-abs(e.x)*90.-abs(e.y)*14.)+exp(-abs(e.y)*160.-abs(e.x)*9.))*pow(smoothstep(.62,.95,g),2.)*.55;}
    vec2 o=(u-vec2(.303,.2037))*A;aj+=vec3(.95,.55,.20)*lueur(o,55.)*smoothstep(.043,.052,length(o))*(.13+.09*sin(t*.7))*(.6+.8*br);
  }
  // les monstres guettent : leurs yeux s'allument et s'éteignent
  float y=max(k.r-max(k.g,k.b)*1.35,0.)*decor*smoothstep(.75,.6,u.y),n=nappe(u*1.4+.2).g*30.;
  k*=1.-.75*smoothstep(.10,.30,y)*smoothstep(.93,.99,sin(t*.55+n*1.7));k+=vec3(1.,.10,.04)*y*(1.3+1.5*sin(t*1.5+n));
  // au moment du choix, l'arme se réveille : une onde de sa couleur balaie l'image
  float on=(1.-uEveil)*1.7;aj+=uTeinte.rgb*(exp(-abs(r-on)*16.)*.55+exp(-abs(r-on)*60.)*.5)*uEveil*uEveil;
  k+=aj*(1.-clamp(k,0.,1.)*.8)*(.45+.55*uEclat);
  // arme au repos : assourdie, mais jamais éteinte
  float g=dot(k,vec3(.3,.55,.15));sortie=vec4(mix(mix(vec3(g),k,.55)*.62,k,uEclat),1.);}
// ── image finale ──
// regards des monstres : œil gauche et œil droit, relevés sur l'illustration
const vec4 YEUX[11]=vec4[11](vec4(.6680,.2065,.6857,.1968),vec4(.7339,.3093,.7513,.3030),vec4(.2552,.4185,.2682,.4148),vec4(.3182,.4574,.3315,.4583),vec4(.3555,.3032,.3638,.3023),vec4(.3589,.3778,.3659,.3778),vec4(.6276,.2852,.6328,.2847),vec4(.6617,.3296,.6688,.3290),vec4(.6917,.3481,.7005,.3454),vec4(.2831,.4930,.2911,.4917),vec4(.3719,.4514,.3807,.4514));
void finale(){
  vec2 u=uCadre.xy+vU*uCadre.zw,A=vec2(uAsp,1.),q=u*A,p=u;float t=uTemps;
  float ener=textureLod(uE,vec2(u.x,1.-u.y),3.5).r,logo=smoothstep(.335,.365,u.x)*smoothstep(.665,.635,u.x)*smoothstep(.555,.585,u.y)*smoothstep(.815,.785,u.y);
  float decor=max(smoothstep(.15,.23,abs(u.x-.5)),smoothstep(.16,.10,u.y))*(1.-smoothstep(.02,.16,ener))*(1.-logo);
  vec2 w=nappe(q*.7+vec2(t*.018,0.)).rg-.5;p+=w*.013*decor;
  float lo=niveau(uT,uCadre.w);vec3 k=textureLod(uT,vec2(p.x,1.-p.y),lo).rgb;float lu=dot(textureLod(uT,vec2(u.x,1.-u.y),4.).rgb,vec3(.3,.5,.2));
  // la fumée passe derrière le torii et prend sa lumière
  float br=brume(q*1.15,t*1.7),b2=brume(q*1.9+.37,t*2.4),zone=(.15+.85*decor)*(1.-logo);
  k*=1.+(br-.5)*uBrume*.9*zone;k+=uTon*(br*.65+b2*.35)*uBrume*zone*(.06+1.5*lu)*(1.-k);
  // le portail vacille comme un feu et éclaire toute la scène
  float va=nappe(vec2(t*.23,.37)).r;k*=1.+vec3(.62,.36,.12)*lueur((u-vec2(.5,.38))*A,4.5)*((va-.45)*1.5+uEveil*.55)*(1.-logo);
  vec3 net=k;k=vif(uT,uE,p,uAsp,k,uForce*(1.+uEveil*.55),uTeinte,t,lo);k=mix(k,net,logo*.9);vec3 aj=vec3(0.);
  // une décharge part de la garde et file jusqu'à la pointe du sabre
  {float s=(u.x-.495)/.208,y=.4421+.165*s-.12*s*s,d=abs(u.y-y),g=fract(t*.30)*1.7-.2,e=s-g,c=exp(-abs(e)*(e>0.?26.:6.))*smoothstep(-.02,.04,s)*smoothstep(1.03,.97,s);
    aj+=vec3(1.,.62,.20)*exp(-d*34.)*c*.7+vec3(1.,.93,.75)*exp(-d*d*9000.)*c*.8;}
  // logo : l'étoile bat, les lettres brûlent, un reflet les balaie, puis la coupe se rallume
  {vec2 f=(u-vec2(.5,.565))*A;float bat=pow(.5+.5*sin(t*2.1),3.),r=length(f);
    aj+=vec3(1.,.70,.26)*(lueur(f,420.)*(.18+.55*bat)+(exp(-abs(f.y)*170.-abs(f.x)*11.)+exp(-abs(f.x)*170.-abs(f.y)*11.))*(.10+.45*bat+.4*uEveil));
    float g=fract(t*.334);aj+=vec3(1.,.56,.14)*exp(-abs(r-g*.55)*(46.-26.*g))*(1.-g)*(1.-g)*smoothstep(0.,.1,g)*.34*(1.-logo*.7);
    float m=smoothstep(.42,.72,dot(k,vec3(.35,.5,.15)))*logo,tour=fract(t*.17),x=u.x-(u.y-.68)*-.55,b=(x-(.28+tour*.95))*24.;
    k*=1.+m*(nappe(q*1.2+vec2(0.,t*.07)).g-.45)*.75;aj+=vec3(1.,.90,.62)*m*exp(-b*b)*.95;
    vec2 a=vec2(.3385,.7361)*A,z=vec2(.6615,.6366)*A-a;float l=length(z),h=dot(q-a,z)/(l*l),d=abs(dot(q-a,vec2(-z.y,z.x)))/l,c=fract(t*.17+.42)*2.2-.2,e=h-c;
    aj+=(vec3(1.,.90,.66)*exp(-d*d*90000.)+vec3(1.,.48,.10)*exp(-d*90.)*.5)*exp(-abs(e)*(e>0.?40.:5.))*smoothstep(-.03,.03,h)*smoothstep(1.03,.97,h)*1.1;}
  // braises qui montent du sol, plus nombreuses quand on attise le feu
  for(int i=0;i<BRAISES;i++){float g=float(i),n=8.+6.*g;vec2 z=q*n+vec2(sin(t*.6+q.y*5.+g)*.5-t*.12,t*(1.0+.45*g)),id=floor(z);float al=h2(id+g*31.);z=fract(z)-.5-(vec2(fract(al*17.3),fract(al*41.7))-.5)*.7;
    aj+=vec3(1.,.46,.10)*(smoothstep(.07,.0,length(z))+.25*smoothstep(.22,.0,length(z)))*step(.86-.10*uEveil,al)*(.5+.5*sin(t*(2.+al*5.)+al*40.))*smoothstep(.02,.45,u.y)*(1.-.75*logo);}
  // les monstres guettent : chaque regard cligne à son rythme
  if(u.y<.60)for(int i=0;i<11;i++){vec4 o=YEUX[i];vec2 a=(u-o.xy)*A,b=(u-o.zw)*A;float l=min(length(a),length(b));if(l>.09)continue;
    float g=float(i),R=.0030+.17*length((o.zw-o.xy)*A),ferme=smoothstep(.93,.975,sin(t*(.55+.25*fract(g*.37))+g*2.4)),feu=.55+.45*sin(t*1.5+g*1.9);
    k=mix(k,min(k,textureLod(uT,vec2(u.x,1.-u.y+.03),lo+2.5).rgb*.8),ferme*(1.-smoothstep(R*1.3,R*3.,l)));aj+=vec3(1.,.34,.05)*(exp(-l/R*1.2)*.75+exp(-l/R*.36)*.20)*(1.-ferme)*feu*(1.+uEveil*.8);}
  sortie=vec4(k+aj*(1.-clamp(k,0.,1.)*.8),1.);}
void main(){
  if(uMode>6.5)finale();else arme();
}`;

export function creerVivant(images) {
  if (calme) return { animer() {} };
  let g, prog, U = {}, texture, bruitT = null, perdu = false, essais = 0, dernier = 0, tour = 0, lent = 0, qualite = 1;
  const toile = document.createElement('canvas'), jeux = {}, cadres = [];
  const petit = Math.min(innerWidth, innerHeight) < 600 || innerWidth < 800;

  function preparer() {
    if (g) return !perdu; if (essais++) return false;
    g = toile.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g) return false; texture = textures(g);
    toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdu = true; for (const n in jeux) delete jeux[n]; bruitT = null; cadres.forEach((c) => c.cv.classList.remove('vit')); });
    toile.addEventListener('webglcontextrestored', () => { perdu = false; if (monter()) cadres.forEach((c) => { if (c.pres) charger(c.nom); }); });
    return monter();
  }
  allure.suivre((a) => { if (a.fixe) { perdu = true; cadres.forEach((c) => c.cv.classList.remove('vit')); Object.keys(jeux).forEach(liberer); } else if (g && !perdu) monter(); });
  function monter() {
    const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s; };
    prog = g.createProgram(); const v = sh(g.VERTEX_SHADER, '#version 300 es\nout vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'), f = sh(g.FRAGMENT_SHADER, allure.legere ? FRAG.replace('//LEGER', '#define LEGER') : FRAG);
    g.attachShader(prog, v); g.attachShader(prog, f); g.linkProgram(prog);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) { console.warn(g.getShaderInfoLog(f)); perdu = true; return false; }
    g.useProgram(prog); U = {}; for (const n of ['uT', 'uE', 'uBruit', 'uTemps', 'uForce', 'uBrume', 'uMode', 'uTon', 'uCadre', 'uPx', 'uTeinte', 'uHeros', 'uFoyer', 'uAsp', 'uEclat', 'uEveil']) U[n] = g.getUniformLocation(prog, n);
    [U.uT, U.uE, U.uBruit].forEach((l, i) => g.uniform1i(l, i)); g.bindVertexArray(g.createVertexArray()); bruitT = null;
    texture('bruit', true).then((t) => { bruitT = t; }).catch(() => {}); return true;
  }
  function charger(nom) {
    if (jeux[nom] || allure.fixe || !preparer()) return; const j = jeux[nom] = {};
    Promise.all([texture(nom + (petit ? '-m' : '')), texture(nom + '-e')]).then((t) => { if (jeux[nom] === j) j.t = t; else t.forEach((x) => x && g.deleteTexture(x)); }).catch(() => { if (jeux[nom] === j) delete jeux[nom]; });
  }
  const liberer = (nom) => { const j = jeux[nom]; if (!j) return; j.t?.forEach((x) => x && g.deleteTexture(x)); delete jeux[nom]; };

  function encadrer(img, nom) {
    const cv = document.createElement('canvas'); cv.className = 'vivante'; cv.setAttribute('aria-hidden', 'true'); img.after(cv);
    const c = { cv, c2: cv.getContext('2d', { alpha: false }), nom, vu: false, img, arme: img.closest('.arme'), feu: img.closest('.finale')?.querySelector('.bouton'), eclat: 0, eveil: 0, choisie: null }; cadres.push(c); return c;
  }
  // les cartes arrivent avant l'image, et repartent quand on s'éloigne : la mémoire du téléphone reste libre
  const pres = new IntersectionObserver((l) => l.forEach((e) => { const c = cadres.find((x) => x.cv === e.target); c.pres = e.isIntersecting; if (c.pres) charger(c.nom); else if (!cadres.some((x) => x.nom === c.nom && x.pres)) { liberer(c.nom); cadres.forEach((x) => { if (x.nom === c.nom) x.cv.classList.remove('vit'); }); } }), { rootMargin: '120% 0px' });
  const vue = new IntersectionObserver((l) => l.forEach((e) => { cadres.find((x) => x.cv === e.target).vu = e.isIntersecting; }));
  images.forEach(([img, nom]) => { const c = encadrer(img, nom); pres.observe(c.cv); vue.observe(c.cv); });

  function peindre(c, t) {
    const w = c.cv.clientWidth, h = c.cv.clientHeight, j = jeux[c.nom]; if (!w || !j?.t || !bruitT) return;
    const D = allure.legere ? .8 * allure.finesse : Math.min(devicePixelRatio || 1, 1.5, 2100 / w) * qualite, W = Math.round(w * D), H = Math.round(h * D); if (c.cv.width !== W || c.cv.height !== H) { c.cv.width = W; c.cv.height = H; if (c.arme) c.place = getComputedStyle(c.img).objectPosition.split(' ').map((v) => parseFloat(v) / 100); }
    if (toile.width < W || toile.height < H) { toile.width = Math.max(toile.width, W); toile.height = Math.max(toile.height, H); }
    const V = VUES[c.nom], r = w / h, R = c.arme ? 1800 / 1227 : 16 / 9, [px, py] = c.place || [.5, .5], cw = Math.min(1, r / R), ch = Math.min(1, R / r);
    g.viewport(0, 0, W, H); [...j.t, bruitT].forEach((x, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, x); });
    g.uniform1f(U.uTemps, t % 900); g.uniform1f(U.uForce, V.force); g.uniform1f(U.uBrume, V.brume); g.uniform1f(U.uMode, V.mode); g.uniform1f(U.uPx, H); g.uniform3fv(U.uTon, V.ton); g.uniform4f(U.uCadre, (1 - cw) * px, (1 - ch) * py, cw, ch); g.uniform4fv(U.uTeinte, V.teinte); g.uniform1f(U.uAsp, R);
    if (c.arme) { g.uniform4fv(U.uHeros, V.heros); g.uniform2fv(U.uFoyer, V.foyer); g.uniform1f(U.uEclat, c.eclat); g.uniform1f(U.uEveil, c.eveil); }
    if (c.feu) g.uniform1f(U.uEveil, c.eveil);
    g.drawArrays(g.TRIANGLES, 0, 3); c.c2.drawImage(toile, 0, toile.height - H, W, H, 0, 0, W, H); c.cv.classList.add('vit');
  }
  function animer(t, dt) {
    if (!g || perdu) return; let L = cadres.filter((c) => c.vu); if (!L.length) return;
    if (allure.legere && L.length > 1) { const ecart = (c) => { const r = c.cv.getBoundingClientRect(); return Math.abs(r.top + r.bottom - innerHeight); }, d = L.map(ecart); L = [L[d.indexOf(Math.min(...d))]]; } // une seule image vit à la fois : celle qu'on regarde
    if (t - dernier < (tactile ? .030 : .015)) return; const pas = Math.min(t - dernier, .1); dernier = t; tour++;
    if (!allure.legere && dt > .04) { if (++lent > 40 && qualite > .6) { qualite *= .8; lent = 0; } } else lent = Math.max(0, lent - .5); // machine modeste : on allège l'image plutôt que le mouvement
    L.forEach((c, i) => {
      if (c.arme) {
        const oui = c.arme.getAttribute('aria-pressed') === 'true', but = oui || c.arme.matches(':hover') ? 1 : 0; if (oui && c.choisie === false) c.eveil = 1; c.choisie = oui;
        const bouge = Math.abs(but - c.eclat) > .01; c.eclat += (but - c.eclat) * (1 - Math.exp(-pas * 6)); c.eveil = Math.max(0, c.eveil - pas / 1.3);
        if (!allure.legere && !oui && !bouge && (tour + i) % 2) return; // au repos : une image sur deux suffit
      }
      if (c.feu) c.eveil += ((c.feu.matches(':hover,:focus-visible') ? 1 : 0) - c.eveil) * (1 - Math.exp(-pas * 5));
      peindre(c, t);
    });
  }
  return { animer };
}
