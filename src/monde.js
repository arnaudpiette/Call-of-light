import {
  WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, ShaderMaterial, Mesh, Points,
  CylinderGeometry, PlaneGeometry, CircleGeometry, BufferGeometry, BufferAttribute,
  InstancedBufferGeometry, InstancedBufferAttribute, TextureLoader, LinearFilter,
  AdditiveBlending, DoubleSide, BackSide, FrontSide, Vector2, Vector3, Vector4, Color, SRGBColorSpace,
} from 'three';
import { bruit, bambou } from './glsl.js';
import { ENTAILLE, COUPE_FINALE, poseDuel, etat, souris, base, borne, cadre, calme } from './etat.js';

// hasard reproductible : la forêt est la même à chaque visite
let g = 7; const alea = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
const entre = (a, b) => a + (b - a) * alea();

export const PLANCHES = {
  pitch:   { ratio: 16 / 9, fx: .5, fy: .5, mini: .5 },
  duel:    { ratio: 16 / 9, fx: .46, fy: .5, mini: .62 },
  choc:    { ratio: 16 / 9, fx: .50, fy: .5, mini: .56 },
  affiche: { ratio: 2000 / 1562, fx: .5, fy: .40, mini: .70, large: 1.3 },
};

// Où les lames se touchent (0–1 à l'écran) et avec quelle force : les deux héros croisés,
// puis la planche du choc. Partagé par le shader et les étincelles 2D.
export function pointImpact(r) {
  if (etat.eclairs < .01) { const o = poseDuel(r, 1); return { croix: true, x: .5, y: .5 + o.yc, e: etat.contact * .9, taille: .88 / o.h }; }
  const p = PLANCHES.choc, k = cadre(p.ratio, r, etat.planche > 1.5 ? etat.zoom : etat.zoomB, p.fx, p.fy, p.mini);
  return { croix: false, x: (.5175 - k.x) / k.w, y: (.487 - k.y) / k.h, e: etat.eclairs, taille: Math.max(1, k.h) };
}

export function creerMonde(canvas) {
  const rendu = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  rendu.autoClear = false;
  rendu.setClearColor(0x07060d, 1);
  const petit = innerWidth < 800;
  const temps = { value: 0 };
  const cam = new PerspectiveCamera(50, 1, .1, 90);
  const chargeur = new TextureLoader();
  const tex = (nom) => {
    const t = chargeur.load(`${base}img/${nom}.webp`);
    t.minFilter = t.magFilter = LinearFilter; t.generateMipmaps = false; return t;
  };

  /* ───────────── Forêt ───────────── */
  const foret = new Scene();
  const brume = { value: new Color(.022, .075, .055) };
  const FOND_FORET = new Color().setRGB(.05, .17, .125, SRGBColorSpace);
  const commun = { uT: temps, uBrume: brume, uLueur: { value: 1 } };

  const fond = new Mesh(new PlaneGeometry(46, 25.9), new ShaderMaterial({
    uniforms: { ...commun, uTex: { value: tex('pitch') } },
    vertexShader: `varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `${bruit} varying vec2 vU;uniform sampler2D uTex;uniform float uT;uniform vec3 uBrume;
      void main(){vec3 c=texture2D(uTex,vU).rgb;
        float d=length((vU-vec2(.5,.5))*vec2(1.2,1.));
        vec2 r=(vec2(vU.x,1.-vU.y)-vec2(.5,.405))/vec2(.205,.155);float zone=1.-smoothstep(.62,1.,max(abs(r.x),abs(r.y)));
        c=mix(c,vec3(.012,.05,.026)+c*.06,smoothstep(.2,.55,max(c.g,c.r))*zone); // PITCH reste éteint au loin
        c*=1.3; c+=vec3(.08,.34,.17)*exp(-d*d*15.)*(.35+.4*fbm(vec2(vU.x*6.,vU.y*4.-uT*.12)));
        vec2 b=smoothstep(vec2(0.),vec2(.2,.22),vU)*smoothstep(vec2(0.),vec2(.2,.22),1.-vU);
        gl_FragColor=vec4(mix(vec3(.05,.17,.125),c,b.x*b.y),1.);}`,
    depthWrite: false,
  }));
  fond.position.set(0, 2.0, -34); foret.add(fond);

  const instances = (geo, n, attrs) => {
    const ig = new InstancedBufferGeometry(); ig.index = geo.index;
    for (const k in geo.attributes) ig.setAttribute(k, geo.attributes[k]);
    ig.instanceCount = n;
    for (const [k, taille, f] of attrs) {
      const a = new Float32Array(n * taille);
      for (let i = 0; i < n; i++) { const v = f(i); for (let j = 0; j < taille; j++) a[i * taille + j] = taille === 1 ? v : v[j]; }
      ig.setAttribute(k, new InstancedBufferAttribute(a, taille));
    }
    return ig;
  };

  // tiges : un couloir libre au centre, dense sur les côtés
  const nT = petit ? 150 : 270, tiges = [];
  for (let i = 0; i < nT; i++) {
    const z = entre(11, -27), cote = alea() < .5 ? -1 : 1;
    tiges.push({ x: cote * (1.75 + Math.pow(alea(), 1.5) * 13 + Math.max(0, 4 - z) * .17), z, r: entre(.075, .19), s: alea(), t: entre(-.045, .045) });
  }
  const geoT = instances(new CylinderGeometry(1, 1, 1, 12, 48, true), nT, [
    ['iP', 4, (i) => [tiges[i].x, tiges[i].z, tiges[i].r, tiges[i].s]], ['iT', 1, (i) => tiges[i].t],
  ]);
  foret.add(sansTri(new Mesh(geoT, new ShaderMaterial({
    uniforms: commun,
    vertexShader: `${bruit}${bambou} attribute vec4 iP;attribute float iT;uniform float uT;varying vec3 vN;varying vec3 vC;varying float vZ;
      void main(){float y=position.y*22.+5.;float r=iP.z*renfle(y,iP.w);
        vec3 p=vec3(position.x*r,y,position.z*r);
        p.x+=y*iT+sin(uT*.5+iP.w*20.)*.0016*y*y; p+=vec3(iP.x,-3.,iP.y);
        vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*vec3(position.x,0.,position.z));
        vC=vec3(atan(position.x,position.z),y,iP.w);vZ=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `${bruit}${bambou} varying vec3 vN;varying vec3 vC;varying float vZ;uniform vec3 uBrume;
      void main(){vec3 n=normalize(vN);vec3 c=matiere(vC.x,vC.y,vC.z);
        float l=max(0.,dot(n,normalize(vec3(-.35,.2,.55))))*.55; float contre=pow(1.-abs(n.z),2.4);
        c=c*(.12+l)+vec3(.12,.42,.24)*contre*.55;
        float f=1.-exp(-vZ*vZ*.0024); c=mix(c,uBrume*(1.6+f),f);
        gl_FragColor=vec4(c,1.);}`,
  }))));

  // feuilles
  const geoFeuille = new PlaneGeometry(1, 1, 2, 5); geoFeuille.translate(0, -.5, 0);
  const nF = petit ? 900 : 2200;
  const touffes = Array.from({ length: Math.round(nF / 6) }, () => { const t = tiges[Math.floor(alea() * nT)]; return { x: t.x + entre(-.5, .5), y: entre(.8, 7.5), z: t.z + entre(-.3, .3) }; });
  foret.add(sansTri(new Mesh(instances(geoFeuille, nF, [
    ['iP', 4, (i) => { const c = touffes[Math.floor(i / 6)] || touffes[0]; return [c.x, c.y, c.z, alea()]; }],
    ['iR', 3, () => [entre(-1.5, 1.5), entre(0, 6.28), entre(.45, 1.05)]],
  ]), new ShaderMaterial({
    uniforms: commun, side: DoubleSide,
    vertexShader: `attribute vec4 iP;attribute vec3 iR;uniform float uT;varying vec2 vU;varying float vZ;varying float vS;
      void main(){vU=uv;float v=1.-uv.y;float l=sin(min(v*1.12,1.)*3.14159);
        vec3 p=vec3(position.x*.085*pow(l,.75)*iR.z,position.y*iR.z,0.);
        p.z+=v*v*.28;float a=iR.x+sin(uT*.9+iP.w*30.)*.09;
        p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;p.xz=mat2(cos(iR.y),sin(iR.y),-sin(iR.y),cos(iR.y))*p.xz;
        vec4 mv=modelViewMatrix*vec4(p+iP.xyz,1.);vZ=-mv.z;vS=iP.w;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec2 vU;varying float vZ;varying float vS;uniform vec3 uBrume;
      void main(){float n=1.-smoothstep(0.,.06,abs(vU.x-.5));vec3 c=mix(vec3(.02,.09,.05),vec3(.10,.24,.09),vS)*(.7+vU.y*.7)+n*.02;
        float f=1.-exp(-vZ*vZ*.0026);c=mix(c,uBrume*(1.5+f),f);gl_FragColor=vec4(c,1.);}`,
  }))));

  // sol
  const sol = new Mesh(new PlaneGeometry(60, 60, 1, 1), new ShaderMaterial({
    uniforms: commun, transparent: true,
    vertexShader: `varying vec3 vP;varying float vZ;void main(){vP=position;vec4 mv=modelViewMatrix*vec4(position,1.);vZ=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `${bruit} varying vec3 vP;varying float vZ;uniform vec3 uBrume;
      void main(){float a=fbm(vP.xy*vec2(5.,3.)),b=fbm(vP.yx*vec2(11.,8.)+3.);
        vec3 c=mix(vec3(.008,.025,.016),vec3(.05,.10,.045),smoothstep(.35,.75,a)*b*1.5);
        c+=vec3(.05,.17,.08)*exp(-vP.x*vP.x*.35)*b*.8;
        float f=1.-exp(-vZ*vZ*.003);c=mix(c,uBrume*2.,f);
        gl_FragColor=vec4(c,1.-smoothstep(13.,29.,vZ));}`,
  }));
  sol.rotation.x = -Math.PI / 2; sol.position.set(0, -2.1, -6); foret.add(sol);

  // nappes de brume et rais de lumière
  const matBrume = (rai) => new ShaderMaterial({
    uniforms: { ...commun, uK: { value: alea() * 9 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: `varying vec2 vU;varying float vZ;void main(){vU=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vZ=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `${bruit} varying vec2 vU;varying float vZ;uniform float uT,uK;
      void main(){float b=smoothstep(0.,.35,vU.x)*smoothstep(1.,.65,vU.x)*smoothstep(0.,.4,vU.y)*smoothstep(1.,.5,vU.y);
        ${rai ? `float n=pow(sin(vU.x*3.14159),3.)*(.6+.4*bruit(vec2(uT*.2+uK,vU.y*3.)));vec3 c=vec3(.20,.62,.36)*n*.11*smoothstep(0.,.5,vU.y);`
      : `float n=smoothstep(.35,.9,fbm(vec2(vU.x*3.+uT*.035+uK,vU.y*2.+uK)));vec3 c=vec3(.10,.30,.21)*n*b*.55;`}
        gl_FragColor=vec4(c*smoothstep(1.,5.,vZ),1.);}`,
  });
  for (let i = 0; i < 6; i++) { const m = new Mesh(new PlaneGeometry(26, 7), matBrume(false)); m.position.set(entre(-3, 3), entre(-1, 1.5), 8 - i * 6); foret.add(m); }
  for (let i = 0; i < 6; i++) { const m = new Mesh(new PlaneGeometry(entre(.8, 2.2), 17), matBrume(true)); m.position.set(entre(-7, 7), 5, 3 - i * 5); m.rotation.z = -.42; foret.add(m); }

  // lucioles
  const nL = petit ? 90 : 190, geoL = new BufferGeometry();
  const pl = new Float32Array(nL * 3), gl = new Float32Array(nL);
  for (let i = 0; i < nL; i++) { pl.set([entre(-7, 7), entre(-1.8, 3.5), entre(-24, 12)], i * 3); gl[i] = alea(); }
  geoL.setAttribute('position', new BufferAttribute(pl, 3)); geoL.setAttribute('iS', new BufferAttribute(gl, 1));
  const lucioles = new Points(geoL, new ShaderMaterial({
    uniforms: { ...commun, uH: { value: 800 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute float iS;uniform float uT,uH;varying float vA;void main(){vec3 p=position;
      p+=vec3(sin(uT*.5+iS*40.),sin(uT*.37+iS*70.),cos(uT*.43+iS*20.))*.55;
      vec4 mv=modelViewMatrix*vec4(p,1.);vA=(.35+.65*pow(.5+.5*sin(uT*(1.+iS*2.)+iS*50.),3.))*smoothstep(.4,2.,-mv.z)*exp(mv.z*.05);
      gl_PointSize=uH*.055*(.5+iS)/max(.5,-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*9.)+.25*exp(-d*3.5)*(1.-d);
      gl_FragColor=vec4(vec3(1.,.72,.26)*max(a,0.)*vA,1.);}`,
  }));
  foret.add(lucioles);

  // yeux rouges dans la brume
  const nY = 16;
  const uY = { value: 0 };
  foret.add(sansTri(new Mesh(instances(new PlaneGeometry(1, .5), nY, [
    ['iP', 4, () => { const z = entre(-3, -24); return [(alea() < .5 ? -1 : 1) * entre(1.8, 9), entre(-.9, 2.1), z, alea()]; }],
  ]), new ShaderMaterial({
    uniforms: { ...commun, uY }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute vec4 iP;varying vec2 vU;varying float vS;void main(){vU=uv*2.-1.;vS=iP.w;vec4 mv=viewMatrix*vec4(iP.xyz,1.);mv.xy+=position.xy*(1.+iP.w*.9);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec2 vU;varying float vS;uniform float uT,uY;void main(){
      float o=smoothstep(vS*.7,vS*.7+.25,uY);float cl=smoothstep(.0,.03,abs(fract(uT*.13+vS*7.)-.5));o*=cl;
      vec2 p=vec2(abs(vU.x)-.42,vU.y*.5);p.y-=p.x*.35;
      float d=length(p*vec2(1.,2.6/max(o,.05)));float a=(exp(-d*d*190.)*1.7+exp(-d*13.)*.5)*o;
      gl_FragColor=vec4(vec3(1.,.13,.03)*a+vec3(1.,.6,.2)*exp(-d*d*700.)*o,1.);}`,
  }))));

  /* ───────────── Haie, coupée dans la géométrie ───────────── */
  const haie = new Scene();
  const camH = new PerspectiveCamera(45, 1, .1, 30);
  const uH = {
    uT: temps, uPousse: { value: 0 }, uCoupe: { value: 0 }, uChute: { value: 0 },
    uDemi: { value: 4 }, uLame: { value: new Vector4(-9, 0, 0, 0) },
  };
  const H = 3.4, PENTE = .1;
  const mouvement = /* glsl */`
    uniform float uPousse,uCoupe,uChute,uDemi,uT;
    // progression de chaque tige : la lame passe, puis la moitié haute tombe
    float passe(float x){return clamp((uCoupe-(x/uDemi*.5+.5)*.56-.02)/.42,0.,1.);}
    vec3 bouge(vec3 p,vec3 c,float s,float s2,float haut){
      float t=passe(c.x);
      float pousse=clamp(uPousse*1.7-s2*.7,0.,1.);pousse=1.-pow(1.-pousse,3.);
      p.y-=(1.-pousse)*7.6;
      p.x+=sin(uT*.8+s*20.)*.012*(p.y+3.4);
      if(haut>.5){
        float a=(s-.5)*1.5*t*t, b=-(.15+s2*.75)*t*t;
        vec3 q=p-c;q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xy;q.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*q.yz;p=q+c;
        float glisse=smoothstep(0.,.22,t);
        p+=vec3(-.16*glisse,-.05*glisse,.12*glisse)+vec3((s2-.5)*1.4*t,-8.6*pow(t,2.1),.9*s*t);
      }else{
        float r=sin(t*14.)*.05*(1.-t)*step(.001,t);p.x+=r*(p.y+3.4)*.4;
        float d=clamp(uChute*1.6-s*.6,0.,1.);p.y-=d*d*4.6;
      }
      return p;}
    float coupeY(float x,float z,vec3 inc,float cx){return inc.z+${PENTE}*cx+inc.x*x+inc.y*z;}
  `;
  const lumiere = /* glsl */`
    uniform vec4 uLame;
    vec3 eclaire(vec3 c,vec3 n,vec3 p,float fond){
      float l=max(0.,dot(n,normalize(vec3(-.45,.35,.75))));float contre=pow(1.-abs(n.z),2.);
      vec3 o=c*(.22+1.05*l*l)*mix(1.25,.8,smoothstep(1.8,-2.2,p.y))+vec3(.12,.46,.27)*contre*.42; o*=fond;
      vec3 d=uLame.xyz-p;float r=dot(d,d);
      o+=(c*1.7+.05)*vec3(1.,.44,.12)*uLame.w*(.25+max(0.,dot(n,normalize(d))))/(1.+r*5.)*fond;
      return o;}
  `;
  let maillagesHaie = [];
  function planterHaie(demi) {
    maillagesHaie.forEach((m) => { haie.remove(m); m.geometry.dispose(); }); maillagesHaie = [];
    g = 21; const L = [];
    [[0, .235, .30], [-.55, .25, .31], [-1.15, .27, .33]].forEach(([z, r0, r1], rang) => {
      const large = demi * (1 + -z * .22) + .5;
      for (let x = -large + (rang === 1 ? .28 : rang * .1); x < large; x += entre(r0, r1) * 1.72)
        L.push({ x: x + entre(-.04, .04), z: z + entre(-.1, .1), r: entre(r0, r1) * .93, s: alea(), s2: alea(), f: [1, .5, .2][rang], a: entre(-.3, .3), b: -entre(.35, .8), c: entre(-.05, .05) });
    });
    const n = L.length, attrs = [
      ['iP', 4, (i) => [L[i].x, L[i].z, L[i].r, L[i].s]], ['iI', 3, (i) => [L[i].a, L[i].b, L[i].c]], ['iQ', 2, (i) => [L[i].s2, L[i].f]],
    ];
    const tube = new CylinderGeometry(1, 1, 1, 22, 56, true); tube.translate(0, .5, 0);
    const disque = new CircleGeometry(1, 26);
    for (const haut of [1, 0]) {
      const m = sansTri(new Mesh(instances(tube, n, attrs), new ShaderMaterial({
        uniforms: { ...uH, uHaut: { value: haut } }, side: haut ? FrontSide : BackSide, // la moitié basse est étirée vers le bas : ses faces s'inversent
        vertexShader: `${bruit}${bambou}${mouvement} attribute vec4 iP;attribute vec3 iI;attribute vec2 iQ;uniform float uHaut;
          varying vec3 vN,vC,vP;varying float vE,vF,vT;
          void main(){vec2 d=position.xz*iP.z;float yc=coupeY(d.x,d.y,iI,iP.x);
            float y=mix(yc,uHaut>.5?${H.toFixed(2)}:-${H.toFixed(2)},position.y);d*=renfle(y,iP.w);
            vec3 c=vec3(iP.x,iI.z+${PENTE}*iP.x,iP.y);
            vec3 p=bouge(vec3(iP.x+d.x,y,iP.y+d.y),c,iP.w,iQ.x,uHaut);
            vC=vec3(atan(position.x,position.z),y,iP.w);vE=abs(y-yc);vF=iQ.y;vT=passe(iP.x);
            vN=vec3(position.x,0.,position.z);vec4 mv=viewMatrix*vec4(p,1.);vP=p;gl_Position=projectionMatrix*mv;}`,
        fragmentShader: `${bruit}${bambou}${lumiere} varying vec3 vN,vC,vP;varying float vE,vF,vT;
          void main(){vec3 n=normalize(vN);vec3 c=matiere(vC.x,vC.y,vC.z);vec3 o=eclaire(c,n,vP,vF);
            float chaud=smoothstep(0.,.02,vT)*(1.-smoothstep(.1,.75,vT));
            o+=vec3(1.,.42,.07)*exp(-vE*13.)*chaud*1.3+vec3(1.,.85,.5)*exp(-vE*60.)*chaud*1.6;
            gl_FragColor=vec4(o,1.);}`,
      })));
      const cap = sansTri(new Mesh(instances(disque, n, attrs), new ShaderMaterial({
        uniforms: { ...uH, uHaut: { value: haut } }, side: DoubleSide,
        vertexShader: `${bruit}${mouvement} attribute vec4 iP;attribute vec3 iI;attribute vec2 iQ;uniform float uHaut;varying vec2 vD;varying vec3 vP;varying float vF,vT;
          void main(){vec2 d=position.xy*iP.z;float y=coupeY(d.x,d.y,iI,iP.x);vec3 c=vec3(iP.x,iI.z+${PENTE}*iP.x,iP.y);
            vec3 p=bouge(vec3(iP.x+d.x,y,iP.y+d.y),c,iP.w,iQ.x,uHaut);vD=position.xy;vF=iQ.y;vT=passe(iP.x);vP=p;
            gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader: `${bruit}${lumiere} varying vec2 vD;varying vec3 vP;varying float vF,vT;
          void main(){if(vT<=0.)discard;float r=length(vD);float paroi=smoothstep(.70,.74,r);
            float fibre=bruit(vD*34.)*.5+bruit(vD*70.)*.5;
            vec3 c=mix(vec3(.03,.035,.02)*(1.-vD.y),vec3(.62,.62,.36)*(.7+fibre*.5),paroi);
            c=mix(c,vec3(.2,.32,.12),smoothstep(.94,.99,r));
            vec3 o=c*(.35+.65*vF);float chaud=1.-smoothstep(.05,.7,vT);
            o+=vec3(1.,.45,.08)*paroi*chaud*1.5+vec3(1.,.3,.05)*(1.-paroi)*chaud*.35;
            gl_FragColor=vec4(o,1.);}`,
      })));
      haie.add(m, cap); maillagesHaie.push(m, cap);
    }
    // feuillage accroché à la haie, qui s'envole au passage de la lame
    const nf = Math.round(n * 6), grp = Array.from({ length: Math.ceil(nf / 5) }, () => { const t = L[Math.floor(alea() * n)]; return { x: t.x + entre(-.1, .1), y: entre(-2.4, 2.9), z: .25 + entre(0, .5) }; });
    const feuilles = sansTri(new Mesh(instances(geoFeuille, nf, [
      ['iP', 4, (i) => { const c = grp[Math.floor(i / 5)]; return [c.x, c.y, c.z, alea()]; }],
      ['iR', 3, () => [entre(-1.35, 1.35), entre(-.7, .7), entre(.5, 1.15)]],
    ]), new ShaderMaterial({
      uniforms: uH, side: DoubleSide,
      vertexShader: `${bruit}${mouvement} attribute vec4 iP;attribute vec3 iR;varying vec2 vU;varying vec3 vP;varying float vS;
        void main(){vU=uv;vS=iP.w;float v=1.-uv.y;float l=sin(min(v*1.1,1.)*3.14159);float t=passe(iP.x);float s2=h1(iP.w*91.);
          vec3 p=vec3(position.x*.13*pow(l,.7)*iR.z,position.y*iR.z*.85,v*v*.22);
          float a=iR.x+sin(uT*1.1+iP.w*30.)*.06+t*(s2-.5)*16.;float b=iR.y+t*(iP.w-.5)*14.;
          p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;p.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*p.xz;p+=iP.xyz;
          float g=clamp(uPousse*1.7-s2*.7,0.,1.);p.y-=pow(1.-g,3.)*7.6;
          p+=vec3((s2-.35)*3.4*t,(1.6*t-7.4*t*t)*(.6+iP.w*.6),t*(.4+iP.w));p.y-=uChute*uChute*5.;
          vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `${lumiere} varying vec2 vU;varying vec3 vP;varying float vS;void main(){
          float n=1.-smoothstep(0.,.05,abs(vU.x-.5));float bord=abs(vU.x-.5)*2.;
          vec3 c=mix(vec3(.05,.17,.08),vec3(.24,.36,.10),vS)*(.65+.5*vU.y)*(1.-.35*bord)+n*.035;
          gl_FragColor=vec4(eclaire(c,normalize(vec3(vU.x-.5,.3,.8)),vP,.95),1.);}`,
    })));
    haie.add(feuilles); maillagesHaie.push(feuilles);
  }

  /* ───────────── Planches : images en relief, tranchables ───────────── */
  const ecran = new Scene(), camO = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const T = {}; let planchesDemandees = false;
  const uP = {
    uT: temps, uA: { value: null }, uB: { value: null }, uZA: { value: null }, uZB: { value: null },
    uCA: { value: new Vector4() }, uCB: { value: new Vector4() }, uR: { value: 1 }, uM: { value: new Vector2() }, uG: { value: new Vector2(1, 1) },
    uL: { value: new Vector4() }, uFente: { value: 0 }, uOuvre: { value: 0 }, uTeinte: { value: new Vector3() }, uImpact: { value: 0 },
    uPitch: { value: new Vector2() }, uProf: { value: 0 }, uPort: { value: 1 },
    uHA: { value: null }, uHD: { value: null }, uRA: { value: new Vector4() }, uRD: { value: new Vector4() }, uDuo: { value: 0 }, uCroix: { value: new Vector2() }, uChoc: { value: new Vector4() }, uTaille: { value: 1 },
  };
  const { x0: eX0, x1: eX1 } = ENTAILLE;
  ecran.add(new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: uP, depthTest: false, depthWrite: false, transparent: true,
    vertexShader: `varying vec2 vU;void main(){vU=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `${bruit} varying vec2 vU;uniform sampler2D uA,uB,uZA,uZB,uHA,uHD;uniform vec4 uCA,uCB,uL,uRA,uRD;uniform float uDuo;uniform vec2 uCroix;uniform vec4 uChoc;uniform float uTaille;uniform vec2 uM,uG;uniform vec3 uTeinte;uniform float uT,uR,uFente,uOuvre,uImpact,uProf,uPort;uniform vec2 uPitch;
      vec3 lit(sampler2D t,sampler2D z,vec4 c,vec2 u,float gain){
        u=c.xy+u*c.zw;vec2 o=vec2(0.);
        for(int i=0;i<4;i++){float d=texture2D(z,vec2(u.x+o.x,1.-(u.y+o.y))).r;o=(d-.3)*(uM*.022-(u-vec2(.5,.43))*uProf);}
        u+=o;vec3 k=texture2D(t,vec2(u.x,1.-u.y)).rgb;k=1.-exp(-k*gain*1.12)*(1.-k*.0);k=mix(texture2D(t,vec2(u.x,1.-u.y)).rgb,k,step(1.01,gain));
        float m=max(k.r,max(k.g,k.b)),s=m-min(k.r,min(k.g,k.b));
        k+=k*smoothstep(.45,.95,m)*smoothstep(.25,.6,s)*(.35*bruit(vec2(uT*9.,u.x*5.))+.12*sin(uT*3.)); // les lames et les yeux vibrent
        if(uPitch.x>.5){ // PITCH : gravé dans l'ombre, puis allumé par la lame
          vec2 r=(u-vec2(.5,.405))/vec2(.205,.155);float zone=1.-smoothstep(.62,1.,max(abs(r.x),abs(r.y)));
          float ux=u.x+(u.y-.42)*.5,av=mix(${(eX0 - .03).toFixed(3)},${(eX1 + .06).toFixed(3)},uPitch.y),al=(1.-smoothstep(av-.075,av+.006,ux))*step(.001,uPitch.y);
          float lum=max(k.g,k.r);vec3 mort=mix(k,vec3(.012,.05,.026)+k*.06,smoothstep(.2,.55,lum));
          float choc=exp(-(ux-av)*(ux-av)*420.)*(.12+.88*exp(-abs(u.y-.42)*13.))*step(.001,uPitch.y)*(1.-smoothstep(.85,1.,uPitch.y));
          k=mix(k,mix(mort,k*(1.+choc*1.6),al),zone);
          float hal=exp(-dot(r,r)*1.2);k+=vec3(.05,.2,.03)*hal*al*(.35+.12*sin(uT*2.1)+choc*2.2);
          k*=1.-.42*smoothstep(.6,.76,u.y)*(1.-smoothstep(.2,.42,abs(u.x-.5)));
        }
        float b=smoothstep(-.02,.16,u.y)*smoothstep(1.02,.84,u.y);float v=c.w>1.?b:1.;v*=c.z>1.?smoothstep(0.,.34,u.x)*step(0.,u.x):1.;
        return mix(uPitch.x>.5?vec3(.0,.012,.007):vec3(.027,.024,.05),k,v*step(-.02,u.y)*step(u.y,1.02));}
      // les deux héros, posés devant le décor ; tissus et lames bougent, le corps reste ancré
      vec4 heros(sampler2D t,vec2 u,float k){float bord=smoothstep(.42,.0,u.x)*smoothstep(.08,.3,u.y);
        u+=vec2(sin(uT*1.7+u.y*8.+k),cos(uT*1.3+u.x*9.+k))*.0065*bord; u.y+=sin(uT*1.1+k)*.0022*(1.-u.y);
        if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0.);vec4 h=texture2D(t,vec2(u.x,1.-u.y));
        float m=max(h.r,max(h.g,h.b)),s=m-min(h.r,min(h.g,h.b));h.rgb*=1.+smoothstep(.55,.95,m)*smoothstep(.25,.6,s)*(.3*bruit(vec2(uT*10.,u.x*7.+k))+.1);
        h.rgb*=1.-.55*smoothstep(.62,.98,u.y);return h;}
      vec3 duo(vec3 c,vec2 q){
        vec2 r=q-uCroix;c*=.8;c+=vec3(1.,.36,.07)*exp(-dot(q-vec2(uRA.x+uRA.z*.45,uCroix.y-.1),q-vec2(uRA.x+uRA.z*.45,uCroix.y-.1))*9.)*.2;
        c+=vec3(.42,.16,1.)*exp(-dot(q-vec2(uRD.x+uRD.z*.55,uCroix.y-.1),q-vec2(uRD.x+uRD.z*.55,uCroix.y-.1))*9.)*.26;
        vec2 o=uM*.014;vec4 d=heros(uHD,vec2(1.-(q.x+o.x*.7-uRD.x)/uRD.z,(q.y+o.y*.7-uRD.y)/uRD.w),2.);c=mix(c,d.rgb*1.12,d.a);
        vec4 a=heros(uHA,vec2((q.x+o.x-uRA.x)/uRA.z,(q.y+o.y-uRA.y)/uRA.w),0.);c=mix(c,a.rgb*1.05,a.a);
        return c;}
      // énergie au croisement des lames : aucun trait dessiné, seulement de la lumière qui s'effile
      float anneau(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mod(i.x,n),b=mod(i.x+1.,n);
        return mix(mix(h2(vec2(a,i.y)),h2(vec2(b,i.y)),f.x),mix(h2(vec2(a,i.y+1.)),h2(vec2(b,i.y+1.)),f.x),f.y);}
      vec3 energie(vec3 c,vec2 r,float e,float froid){
        float d=length(r)+1e-4,a=atan(r.y,r.x)/6.28318+.5,ld=log(d*9.+.3),x=abs(r.x);
        float w=fbm(r*4.5+vec2(uT*.22,-uT*.4))-.47,puls=.8+.4*bruit(vec2(uT*4.,3.));
        float y=r.y+(froid>.5?(r.x<0.?.10*sin(x*5.)*x:-.24*x):.42*x);            // axe des deux lames
        vec3 teinte=mix(vec3(1.,.40,.08),vec3(.56,.20,1.),max(froid*.92,smoothstep(-.26,.26,r.x+w*.5)));
        // la scène reçoit la lumière : brume, chapeaux et tissus s'éclairent
        c*=1.+teinte*e*puls*(.95*exp(-d*5.5)+.30*exp(-d*2.4));
        // filaments : ils partent du point d'impact et se tordent comme une flamme
        float v=fbm(r*15.+vec2(-uT*.7,uT*.9))-.47;
        float n=anneau(vec2(a*9.+w*2.2+v*.6,ld*.8-uT*.8),9.)*.68+anneau(vec2(a*21.+w*4.+v*1.3,ld*1.9-uT*1.6),21.)*.32;
        float axe=exp(-abs(y+w*.10)*(9.+5.*x)),f=.017/(abs(n-.5)+.017),vie=smoothstep(.36,.68,bruit(vec2(r.x*9.+w*3.,r.y*9.-uT*1.3))+.22*exp(-d*14.));
        float fil=f*f*vie*(exp(-d*7.5)*1.25+axe*exp(-x*3.8)*1.5)*smoothstep(.0,.05,d);
        // gaine de plasma qui court le long des lames
        float g=fbm(vec2(x*6.-uT*1.5,y*13.+w*4.)),gaine=exp(-abs(y+w*.07)*26.)*exp(-x*4.6)*smoothstep(.28,.75,g);
        // voile de lumière dans la brume
        float voile=exp(-d*4.2)*(.35+.9*fbm(r*3.2+w*1.4-vec2(0.,uT*.18)));
        float coeur=exp(-d*d*5200.)*1.5+exp(-d*46.)*.7,raie=exp(-abs(r.y)*260.)*exp(-x*6.)*.4;
        vec3 l=teinte*(fil*1.5+gaine*1.35+voile*.17+exp(-d*15.)*.4+raie)+vec3(1.,.93,.97)*(pow(fil,2.)*.75+gaine*gaine*.55+coeur+raie*.5);
        l*=e*puls;return c+(1.-exp(-l))*(1.-c*.55);}
      void main(){
        vec2 p=(vU-.5)*vec2(uR,1.);vec2 t=vec2(cos(uL.z),sin(uL.z)),n=vec2(-t.y,t.x);
        float d=dot(p-uL.xy,n),l=dot(p-uL.xy,t);float cote=d<0.?-1.:1.;
        float ouv=uOuvre*1.5;
        vec3 c;
        if(abs(d)<ouv)c=lit(uB,uZB,uCB,vU,uG.y);
        else{vec2 q=p-cote*n*ouv+cote*t*ouv*.18;q+=n*sin(l*70.+uT*24.)*bruit(vec2(l*9.,uT*6.))*.0045*exp(-(abs(d)-ouv)*24.)*smoothstep(.9,1.,uFente)*(1.-smoothstep(.0,.25,uOuvre)); // l'air tremble au bord de la coupe
          c=lit(uA,uZA,uCA,q/vec2(uR,1.)+.5,uG.x);if(uDuo>.5)c=duo(c,q);
          c*=1.-.35*exp(-(abs(d)-ouv)*9.)*smoothstep(.05,.3,uOuvre);}
        vec3 nue=c;float e=abs(abs(d)-ouv);if(abs(d)<ouv)c*=1.-.6*exp(-e*7.)*(1.-smoothstep(.5,1.,uOuvre)); // les moitiés portent leur ombre sur ce qui apparaît
        float tete=(uFente*2.6-1.3)*max(1.,uR*.62);
        float trace=smoothstep(.0,-.25,l-tete)*step(.001,uFente);
        // le bord est incandescent, puis s'éteint par morceaux comme une braise ; la lumière irradie au moment de la coupe
// la fente refroidit d'abord là où la lame est passée en premier ; le trait respire, s'affine aux extrémités et se casse en braises
        float gr=fbm(vec2(l*3.2+3.,cote*5.)),passe=clamp(.5+l*.42,0.,1.),froid=clamp(uOuvre*2.6+.22*(1.-passe)*smoothstep(.0,.02,uOuvre)+.55*(gr-.5)*smoothstep(.0,.05,uOuvre),0.,1.);
        float braise=1.-smoothstep(.18,.62,froid),vif=1.-smoothstep(.0,.035,uOuvre),pointe=exp(-abs(l-tete)*7.)*step(uFente,.999);
        float fin=.35+1.1*bruit(vec2(l*5.+cote*9.,1.7)),bout=exp(-l*l*.55),dedans=step(abs(d),ouv);
        float fil=exp(-e*mix(1100.,430.,vif)/fin),halo=exp(-e*mix(70.,34.,vif)/fin)*(1.-.75*dedans*(1.-vif));
        c+=(mix(uTeinte*1.5,vec3(1.,.95,.86)*2.,1.-smoothstep(.0,.3,froid))*fil+uTeinte*halo*.62)*trace*braise*mix(bout,1.,.35);
        c+=(uTeinte*exp(-abs(d)*5.5)*.34+vec3(1.,.9,.82)*exp(-abs(d)*17.)*.26)*trace*vif*smoothstep(.8,1.,uFente);
        c+=(vec3(1.,.95,.9)*exp(-e*70.)+uTeinte*exp(-e*14.)*.7)*pointe*step(.001,uFente);
        float br=fbm(vec2(vU.x*3.+uT*.04,vU.y*3.));c+=(uPitch.x>.5?vec3(.02,.075,.04):vec3(.05,.045,.08))*smoothstep(.4,.9,br)*.5;
        if(uChoc.z>.004)c=energie(c,(p-uChoc.xy)*uTaille,uChoc.z,uChoc.w);
        if(uImpact>0.){float g=dot(nue,vec3(.4,.35,.25)),an=atan(p.y-uChoc.y,p.x-uChoc.x),lp=length(p-uChoc.xy);float enc=smoothstep(.27,.33,g+.09*(fbm(vU*vec2(uR,1.)*22.)-.5));float vit=smoothstep(.70,.80,bruit(vec2(an*26.,2.)))*smoothstep(.45,1.05,lp)*.9;c=mix(c,mix(vec3(.022,.0,.055),vec3(1.,.97,.93),max(max(enc,vit),exp(-abs(d)*150.)*1.4)),uImpact);}
        // le torii se dévoile depuis son ouverture lumineuse
        float voile=1.;if(uPort<1.){float r=length((vU-vec2(.5,.43))*vec2(uR,1.))/length(vec2(uR*.5,.57));voile=1.-smoothstep(uPort*1.6-.6,uPort*1.6,r+.18*(fbm(vU*4.+uT*.1)-.5));c+=vec3(.12,.4,.16)*voile*(1.-voile)*1.2;}
        gl_FragColor=vec4(c,voile);}`,
  })));

  function chargerPlanches() {
    if (planchesDemandees) return; planchesDemandees = true;
    for (const n of ['pitch', 'duel', 'choc', 'affiche']) { T[n] = tex(n === 'duel' ? 'duel-fond' : n); T[n + 'z'] = tex(n + '-z'); }
    T.amaterasu = tex('amaterasu'); T.double = tex('double');
  }

  let W = 0, HT = 0, ratio = 1;
  function taille() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || (w === W && h === HT)) return;
    const large = Math.abs(w - W) > 2; W = w; HT = h; ratio = w / h;
    rendu.setPixelRatio(Math.min(devicePixelRatio || 1, petit ? 1.3 : 1.5)); rendu.setSize(w, h, false);
    cam.aspect = camH.aspect = ratio; cam.fov = ratio < 1 ? 66 : 50; cam.updateProjectionMatrix(); camH.updateProjectionMatrix();
    camH.position.set(0, 0, 5); uH.uDemi.value = Math.tan(22.5 * Math.PI / 180) * 5 * ratio;
    lucioles.material.uniforms.uH.value = h * rendu.getPixelRatio();
    if (large) planterHaie(uH.uDemi.value);
  }

  const vec = (v, c) => v.set(c.x, c.y, c.w, c.h);
  function rendre(t) {
    taille(); if (!W) return;
    temps.value = calme ? 4 : t;
    const s = etat, sx = (Math.random() - .5) * s.secousse, sy = (Math.random() - .5) * s.secousse;
    rendu.clear();
    if (s.planche < .5) {
      if (s.foret <= 0) return;
      const d = calme ? .45 : s.dolly;
      cam.position.set(souris.lx * .35 + Math.sin(d * 5) * .25 + sx, .15 - souris.ly * .2 + Math.sin(d * 9) * .06 + sy, 15 - d * 20);
      cam.lookAt(souris.lx * .9, .75 - souris.ly * .3, cam.position.z - 12);
      uY.value = s.yeux;
      if (s.portail < 1) { rendu.setClearColor(FOND_FORET, 1); rendu.clear(); rendu.render(foret, cam); rendu.setClearColor(0x07060d, 1); }
      if (s.portail > 0) {
        if (!T.pitch) chargerPlanches();
        const A = PLANCHES.pitch; vec(uP.uCA.value, cadre(A.ratio, ratio, s.zoomP, A.fx, A.fy, A.mini)); uP.uCB.value.copy(uP.uCA.value);
        uP.uA.value = uP.uB.value = T.pitch; uP.uZA.value = uP.uZB.value = T.pitchz; uP.uR.value = ratio; uP.uG.value.set(1, 1); uP.uM.value.set(souris.lx * 1.5, souris.ly * 1.5);
        uP.uFente.value = uP.uOuvre.value = uP.uImpact.value = 0; uP.uDuo.value = 0; uP.uChoc.value.z = 0; uP.uPitch.value.set(1, s.allume); uP.uProf.value = calme ? 0 : s.prof; uP.uPort.value = s.portail;
        rendu.render(ecran, camO);
      }
    } else {
      const deux = s.planche > 1.5, a = deux ? 'choc' : 'duel', b = deux ? 'affiche' : 'choc';
      if (!T.duel) chargerPlanches();
      uP.uA.value = T[a]; uP.uB.value = T[b]; uP.uZA.value = T[a + 'z']; uP.uZB.value = T[b + 'z'];
      uP.uPitch.value.set(0, 0); uP.uProf.value = 0; uP.uPort.value = 1;
      const A = PLANCHES[a], B = PLANCHES[b];
      vec(uP.uCA.value, cadre(A.ratio, ratio, s.zoom, A.fx, A.fy, A.mini, A.large)); vec(uP.uCB.value, cadre(B.ratio, ratio, s.zoomB, B.fx, B.fy, B.mini, B.large));
      uP.uR.value = ratio; uP.uG.value.set(deux ? 1.9 : 1, deux ? 1 : 1.9); uP.uM.value.set(souris.lx + sx * 6, souris.ly + sy * 6);
      uP.uL.value.set(deux ? 0 : (.518 - .5) * ratio * 0, 0, deux ? COUPE_FINALE : .5, 0);
      uP.uTeinte.value.set(...(deux ? [1, .48, .1] : [.62, .3, 1]));
      uP.uFente.value = s.fente; uP.uOuvre.value = s.ouvre; uP.uImpact.value = calme ? 0 : s.impact;
      uP.uDuo.value = deux ? 0 : 1;
      if (!deux) { const o = poseDuel(ratio, s.duo); uP.uHA.value = T.amaterasu; uP.uHD.value = T.double; uP.uRA.value.set(...o.a); uP.uRD.value.set(...o.d); uP.uCroix.value.set(0, o.yc); }
      const i = pointImpact(ratio); uP.uChoc.value.set((i.x - .5) * ratio, i.y - .5, i.e, i.croix ? 0 : 1); uP.uTaille.value = i.taille;
      rendu.render(ecran, camO);
    }
    if (s.pousse > 0 && s.chute < 1) {
      uH.uPousse.value = s.pousse; uH.uCoupe.value = s.coupe; uH.uChute.value = s.chute;
      const x = lameX(); uH.uLame.value.set(x * uH.uDemi.value, PENTE * x * uH.uDemi.value, .55, s.coupe > 0 ? 2.2 * (1 - borne((s.coupe - .6) * 4)) : 0);
      camH.position.x = souris.lx * .12 + sx * .5; camH.position.y = -souris.ly * .08 + sy * .5;
      rendu.clearDepth(); rendu.render(haie, camH);
    }
  }
  const lameX = () => ((etat.coupe - .02) / .56) * 2 - 1;
  // position de la lame à l'écran (0–1), pour les étincelles 2D
  const lame = () => { const x = lameX(); return { x: x * .5 + .5, y: .5 - (PENTE * x * uH.uDemi.value) / (2 * Math.tan(22.5 * Math.PI / 180) * 5), pente: PENTE }; };
  return { rendre, chargerPlanches, lame, ratio: () => ratio };
}

function sansTri(m) { m.frustumCulled = false; return m; }
