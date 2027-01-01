import { WebGLRenderer, Scene, OrthographicCamera, ShaderMaterial, Mesh, PlaneGeometry, Texture, LinearFilter, LinearMipmapLinearFilter, MirroredRepeatWrapping, RepeatWrapping, Vector2, Vector3, Vector4 } from 'three';
import { bruit, vie } from './glsl.js';
import { ENTAILLE, RACCORD as RA, COUPE_FINALE, poseDuel, etat, souris, base, borne, cadre, calme } from './etat.js';
import { creerHaie } from './haie.js';
import { allure } from './allure.js';

import { PLANCHES, affiche, pointImpact } from './planches.js';

export function creerMonde(canvas) {
  const leger = allure.legere, defines = leger ? { LEGER: 1 } : {};
  const rendu = new WebGLRenderer({ canvas, antialias: !leger, powerPreference: 'high-performance' });
  rendu.autoClear = false;
  rendu.setClearColor(0x07060d, 1);
  const petit = Math.min(innerWidth, innerHeight) < 600 || innerWidth < 800;
  const temps = { value: 0 };
  // images décodées hors du fil principal, envoyées une par une à la carte graphique : aucun à-coup pendant le scroll.
  // Les illustrations 4K existent aussi en 1920 px pour les petits écrans.
  const grand = innerWidth * Math.min(devicePixelRatio || 1, 1.5) > 1500 && rendu.capabilities.maxTextureSize >= 4096;
  let file = Promise.resolve(), tour = 0, pertes = 0; // tour : numéro du chargement en cours, pertes : fois où le téléphone a vidé la mémoire graphique
  const tex = async (nom, fine = false, option = '') => { // option : « mip » (versions floues pour les halos), « nappe » (image répétée)
    const url = `${base}img/${nom}${leger && fine ? '-p' : (fine ? !grand : petit && !/-[ze]$|^bruit/.test(nom)) ? '-m' : ''}.webp`, n = tour; let source, t;
    // après une perte, on repasse par une image classique : sur iPhone les images déjà décodées reviennent vides
    try { if (pertes) throw 0; source = await createImageBitmap(await (await fetch(url)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); t = new Texture(source); t.flipY = false; }
    catch { source = new Image(); source.src = url; await source.decode(); t = new Texture(source); }
    t.magFilter = LinearFilter; t.minFilter = fine || option ? LinearMipmapLinearFilter : LinearFilter; t.generateMipmaps = fine || !!option; if (option === 'nappe') t.wrapS = t.wrapT = RepeatWrapping; if (fine) { t.anisotropy = 4; t.wrapS = t.wrapT = MirroredRepeatWrapping; }
    t.needsUpdate = true;
    file = file.then(() => new Promise((ok) => { requestAnimationFrame(() => { if (n === tour) rendu.initTexture(t); source.close?.(); ok(); }); })); // la copie décodée est rendue tout de suite : moitié moins de mémoire
    await file; if (n !== tour) throw new Error('chargement abandonné'); return t;
  };
  const haie = creerHaie({ temps, tex });

  /* ───────────── Planches : images en relief, tranchables ───────────── */
  const ecran = new Scene(), camO = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const T = {}; let planchesDemandees = false, ouvrir = null;
  const uP = {
    uT: temps, uA: { value: null }, uB: { value: null }, uZA: { value: null }, uZB: { value: null },
    uCA: { value: new Vector4() }, uCB: { value: new Vector4() }, uR: { value: 1 }, uM: { value: new Vector2() }, uG: { value: new Vector2(1, 1) },
    uL: { value: new Vector4() }, uFente: { value: 0 }, uOuvre: { value: 0 }, uTeinte: { value: new Vector3() }, uImpact: { value: 0 },
    uPitch: { value: new Vector2() }, uProf: { value: 0 }, uMot: { value: null }, uLoin: { value: null }, uCF: { value: new Vector4() }, uAv: { value: 1 }, uYeux: { value: 0 },
    uHA: { value: null }, uHD: { value: null }, uRA: { value: new Vector4() }, uRD: { value: new Vector4() }, uDuo: { value: 0 }, uCroix: { value: new Vector2() }, uChoc: { value: new Vector4() }, uTaille: { value: 1 }, uSeuil: { value: 0 },
    uBruit: { value: null }, uPx: { value: 1 }, uEA: { value: null }, uEB: { value: null }, uEHA: { value: null }, uEHD: { value: null }, uVA: { value: 0 }, uVB: { value: 0 }, uTeA: { value: new Vector4() }, uTeB: { value: new Vector4() }, uRB: { value: 16 / 9 },
  };
  const { x0: eX0, x1: eX1 } = ENTAILLE;
  ecran.add(new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: uP, defines, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vU;void main(){vU=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
#ifdef LEGER
#define PAS_RELIEF 2
#define PAS_FLOU 3
#else
#define PAS_RELIEF 4
#define PAS_FLOU 7
#endif
${bruit}${vie} varying vec2 vU;uniform sampler2D uEA,uEB,uEHA,uEHD;uniform float uVA,uVB;uniform vec4 uTeA,uTeB;uniform float uRB;uniform sampler2D uA,uB,uZA,uZB,uHA,uHD;uniform vec4 uCA,uCB,uL,uRA,uRD;uniform float uDuo;uniform vec2 uCroix;uniform vec4 uChoc;uniform float uTaille;uniform vec2 uM,uG;uniform vec3 uTeinte;uniform float uT,uR,uFente,uOuvre,uImpact,uProf,uAv,uYeux;uniform vec2 uPitch;uniform float uSeuil;float sylve; /* 1 = forêt et arche, avec leurs effets verts ; 0 = les autres planches */ uniform sampler2D uMot,uLoin;uniform vec4 uCF;
      float part=0.;
      vec3 lit(sampler2D t,sampler2D z,vec4 c,vec2 u,float gain,sampler2D en,float F,vec4 te,float asp){float libre=1.,lo=niveau(t,part>0.?part:c.w);
        u=c.xy+u*c.zw;vec2 o=vec2(0.);
        if(sylve>.5){float v=smoothstep(.19,.30,abs(u.x-.5))*smoothstep(.30,.60,u.y)+smoothstep(.10,.0,u.y)*.8;u+=vec2(sin(uT*.95+u.y*15.+u.x*8.),cos(uT*.75+u.x*19.)*.7)*.0024*v*(.6+.4*sin(uT*.31+u.x*4.));} // le feuillage respire
        for(int i=0;i<PAS_RELIEF;i++){float d=texture2D(z,vec2(u.x+o.x,1.-(u.y+o.y))).r;o=(d-.3)*(uM*.022-(u-vec2(.5,.43))*uProf);}
        u+=o;vec3 k=textureLod(t,vec2(u.x,1.-u.y),lo).rgb;k=1.-exp(-k*gain*1.12)*(1.-k*.0);k=mix(textureLod(t,vec2(u.x,1.-u.y),lo).rgb,k,step(1.01,gain));
        float m=max(k.r,max(k.g,k.b)),s=m-min(k.r,min(k.g,k.b));
        k+=k*smoothstep(.45,.95,m)*smoothstep(.25,.6,s)*(.35*bruit(vec2(uT*9.,u.x*5.))+.12*sin(uT*3.)); // les lames et les yeux vibrent
        if(sylve>.5){ // le mot PITCH n'existe pas avant la lame : elle l'écrit en passant sous le torii
          vec2 r=(u-vec2(.5,.405))/vec2(.225,.175);float zone=1.-smoothstep(.55,1.,length(pow(abs(r),vec2(2.4))));
          float ux=u.x+(u.y-.42)*.5,av=mix(${(eX0 - .06).toFixed(3)},${(eX1 + .10).toFixed(3)},uPitch.y),al=(1.-smoothstep(av-.09,av+.006,ux))*step(.001,uPitch.y);
          float choc=exp(-(ux-av)*(ux-av)*420.)*(.12+.88*exp(-abs(u.y-.42)*13.))*step(.001,uPitch.y)*(1.-smoothstep(.85,1.,uPitch.y));
          vec3 mot=texture2D(uMot,vec2(u.x,1.-u.y)).rgb;float vif0=smoothstep(.22,.6,max(mot.g,mot.r));
          libre=1.-.85*zone*al*vif0;k*=1.-.30*uPitch.y*zone;k=mix(k,mix(k*.35+mot*.8,mot*(1.05+choc*1.4+.06*sin(uT*2.1)),vif0),zone*al);
          float hal=exp(-dot(r,r)*1.1);k+=vec3(.05,.2,.03)*hal*(al*(.30+.10*sin(uT*2.1))+choc*2.);
          k*=1.-.5*smoothstep(.58,.76,u.y)*(1.-smoothstep(.2,.42,abs(u.x-.5)))*uPitch.y;
          float br=fbm(vec2(u.x*5.-uT*.05,u.y*7.+uT*.03));k+=vec3(.03,.17,.06)*exp(-dot((u-vec2(.5,.50))*vec2(3.4,3.6),(u-vec2(.5,.50))*vec2(3.4,3.6)))*br*.8; // la brume respire sous l'arche
          vec2 fo=(u-vec2(.502,.44))*vec2(9.,5.2);float dans=exp(-dot(fo,fo)),coup=pow(bruit(vec2(uT*2.3,7.)),4.)*(.55+.45*sin(uT*41.)),hot=smoothstep(.35,.85,k.g);k+=(vec3(.30,.95,.16)*(.10+hot*.75))*dans*coup*2.2*(1.-.75*uPitch.y); // la foudre couve au bout du chemin
        }
        if(sylve>.5&&F>0.){ // l'arche se charge : son contour s'embrase par vagues et un double de lumière s'en détache en grandissant
          vec2 ce=u-vec2(.5,.36),qa=u*vec2(asp,1.);float bat=.6+.4*sin(uT*1.5),on=smoothstep(.38,.72,nappe(qa*vec2(.8,1.1)+vec2(0.,uT*.12)).r),cont=textureLod(en,vec2(u.x,1.-u.y),0.).r,s=0.;
          for(int i=0;i<3;i++){float f=fract(uT*.21+float(i)/3.);vec2 v=vec2(.5,.36)+ce/(1.+f*.20)+(nappe(qa*1.5+uT*.05).rg-.5)*.05*f;s+=textureLod(en,vec2(v.x,1.-v.y),.6+f*2.4).r*(1.-f)*smoothstep(0.,.12,f)*(1.+f*1.6);}
          k+=(te.rgb*(cont*(.30+.9*on)*bat+s*.27*on)+vec3(.8,1.,.75)*cont*on*on*.45)*min(F,2.2)*.62*libre*(1.-k*.6);}
        k=vif(t,en,u,asp,k,F*libre,te,uT,lo);
        float vert=step(.5,sylve),b=mix(smoothstep(-.02,.16,u.y)*smoothstep(1.02,.84,u.y),smoothstep(-.085,.09,u.y)*(1.-.94*smoothstep(.80,1.27,u.y)),vert);float v=c.w>1.?b:1.;v*=c.z>1.?smoothstep(0.,.34,u.x)*step(0.,u.x):1.;
        return mix(sylve>.5?vec3(.0,.012,.007):vec3(.027,.024,.05),k,v*mix(step(-.02,u.y)*step(u.y,1.02),step(u.y,1.28),vert));}
      // l'avancée dans la forêt : l'arche lointaine et l'arche proche partagent le même point de fuite,
      // la seconde naît dans la première à l'échelle exacte, puis remplit l'écran
      vec3 oeil(vec3 c,vec2 u,vec2 o,float k){vec2 q=(u-o)*vec2(1.7778,1.);q.x=abs(q.x)-.0048;float d=length(q*vec2(1.,1.5)),cl=smoothstep(.02,.08,fract(uT*.13+k));
        return c+vec3(1.,.07,.03)*(exp(-d*900.)*1.6+exp(-d*170.)*.35)*uYeux*cl*(.8+.2*sin(uT*2.+k*9.));}
      vec3 chemin(vec2 s){
        const vec2 F=vec2(${RA.fx},${RA.fy});const float E=${RA.e.toFixed(2)};
        vec2 e=s-uCF.xy,g=e*uCF.zw;float r=length(e*vec2(uR,1.)),viv=uAv*(1.-uAv)*4.;
        vec3 l=vec3(0.);float pas=.016*viv*smoothstep(.12,.9,r),tun=1.+viv*.55*smoothstep(.05,1.,r)*r; // les bords filent plus vite que le lointain
        float grain=h2(s*937.),ln=niveau(uLoin,uCF.w);
        for(int i=0;i<PAS_FLOU;i++){vec2 q=F+g/tun*(1.-pas*(float(i)*7./float(PAS_FLOU)+grain));l+=textureLod(uLoin,vec2(q.x,1.-q.y),ln).rgb;}l/=float(PAS_FLOU);
        vec2 q=F+g/tun;l=oeil(l,q,vec2(.338,.468),.1);l=oeil(l,q,vec2(.668,.452),.45);l=oeil(l,q,vec2(.405,.492),.7);l=oeil(l,q,vec2(.742,.505),.27);
        float eclat=pow(bruit(vec2(uT*3.,2.)),3.);l+=l*vec3(.2,1.,.3)*exp(-length((q-F)*vec2(7.,5.)))*(.06+eclat*.4);l*=1.-.62*smoothstep(.12,.95,r)*smoothstep(.15,.7,uAv);
        // au loin, l'arche proche épouse exactement l'autre ; en marchant, elle retrouve sa propre perspective
        vec2 dl=F+g-vec2(${RA.c.join(',')}),pl=vec2(${RA.x[0]}+dl.x*(${RA.x[1]}+${RA.x[2]}*dl.y),${RA.y[0]}+dl.y*(${RA.y[1]}+${RA.y[2]}*dl.y)),p=mix(pl,F+g*E,smoothstep(.42,.98,uAv));
        float bord=min(min(p.x,1.-p.x)*1.6,min(p.y,1.-p.y));
        if(uAv<.12||bord<-.001&&uCF.w*E<1.)return l;
        part=uCF.w*E;vec3 a=lit(uA,uZA,vec4(0.,0.,1.,uCA.w>1.?1.0001:1.),p,1.,uEA,uVA*smoothstep(.45,1.,uAv),uTeA,1.7778);
        a=mix(a,a*1.18+vec3(.045,.17,.035)*(1.-a),.85*(1.-smoothstep(.22,.8,uAv))); // la brume du lointain se dissipe
        float la=max(a.r,max(a.g,a.b)),ombre=1.-smoothstep(.45,1.,uAv);
        // les coins noirs de l'arche proche laissent passer la forêt tant qu'elle n'occupe pas tout l'écran
        a=mix(a,max(a,l*mix(.25,1.,ombre)),ombre*(1.-smoothstep(.03,.16,la)));
        float m=smoothstep(.0,.26,bord+(bruit(p*vec2(13.,9.))-.5)*.07*smoothstep(.0,.05,bord));
        float z=smoothstep(.42,.58,uAv),dx=(p.x-.4987)/.2188,toit=.139-.041*dx*dx;m=max(m*smoothstep(-.02,.17,p.y),smoothstep(toit-mix(.05,.125,z),toit-mix(.004,.06,z),p.y)*smoothstep(1.12+z*.16,1.+z*.08,abs(dx))*step(p.y,.5)); // le toit de l'arche est net, le feuillage au-dessus se fond dans la forêt
        m=mix(m,1.,smoothstep(.86,1.,uAv));
        float hb=(p.y-.02)*3.6;l*=1.-.62*smoothstep(.3,.55,uAv)*exp(-hb*hb)*smoothstep(.46,.2,abs(p.x-.5));
        return mix(l*mix(.35,1.,ombre),a,m*smoothstep(.14,.46,uAv));}
      // les deux héros, posés devant le décor ; tissus et lames bougent, le corps reste ancré
      // brumes qui dérivent : vertes sous l'arche, chaudes et froides de part et d'autre du duel
      vec3 voiles(vec3 c,vec2 q){float l=dot(c,vec3(.3,.5,.2));
        if(sylve>.5){float b=brume(q*1.05+.2,uT*1.7),d=brume(q*vec2(1.5,2.1)+.6,uT*2.6),z=exp(-pow((q.y-.02)*2.6,2.))*(.55+.45*smoothstep(.1,.5,abs(q.x))),s=smoothstep(.12,.42,q.y)*smoothstep(.08,.4,abs(q.x));
          return c*(1.+(b-.5)*.34*z)+vec3(.16,.62,.24)*(b*z*.20+d*s*.16)*(.35+1.6*l)*(1.-c)*(1.-.45*uPitch.y*exp(-pow((q.y-.2)*5.,2.)-q.x*q.x*9.));}
        float b=brume(q*.95,uT*1.6),d=brume(q*1.7+.4,uT*2.4);vec3 t=uDuo>.5?mix(vec3(.95,.40,.16),vec3(.46,.26,.95),smoothstep(-.32,.32,q.x)):vec3(.40,.36,.58);
        return c*(1.+(b-.5)*.7)+t*(b*.65+d*.35)*(.045+.75*l)*(1.-c)*(uDuo>.5?.62:.5);}
      // aura : l'énergie coule dans la lame, en déborde, et fume autour du corps ; feu pour le héros, foudre et ombre pour le double
      vec3 aura(vec3 c,vec4 h,sampler2D t,sampler2D en,vec2 u,vec3 te,float mal,float lo){
        float dans=smoothstep(-.02,.06,u.x)*smoothstep(1.02,.93,u.x)*smoothstep(-.02,.08,u.y)*smoothstep(1.02,.94,u.y);if(dans<=0.)return mix(c,h.rgb,h.a);
        vec2 q=u*vec2(.94,1.);float al=textureLod(t,vec2(u.x,1.-u.y),5.3).a,corps=smoothstep(.03,.62,al)*dans;
        vec2 w=(nappe(q*.8+vec2(mal*.3,uT*.05)).rg-.5)*.36;float f=nappe(q*vec2(1.5,.85)+w+vec2(mal*.4,uT*(.11+.03*mal))).g,g=nappe(q*vec2(2.6,1.5)-w+vec2(.2,uT*.19)).b;
        float fume=smoothstep(.44,.80,f*.6+g*.4),fil=exp(-abs(f-.5)*46.)*smoothstep(.45,.65,g);
        c+=te*corps*(fume*(.46+.50*mal)+fil*(.24+.42*mal))*(1.-c*.7);
        vec3 base=h.rgb*h.a,v=vif(t,en,u,.94,base,dans*(1.05+.2*mal),vec4(te,1.),uT,lo);
        vec3 dessus=max(v-base,0.);return mix(c,h.rgb,h.a)+dessus*(1.-clamp(c,0.,1.)*.4);}
      vec4 heros(sampler2D t,vec2 u,float k,float lo){float bord=smoothstep(.42,.0,u.x)*smoothstep(.08,.3,u.y);
        u+=vec2(sin(uT*1.7+u.y*8.+k),cos(uT*1.3+u.x*9.+k))*.0065*bord; u.y+=sin(uT*1.1+k)*.0022*(1.-u.y);
        if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0.);vec4 h=textureLod(t,vec2(u.x,1.-u.y),lo);
        float m=max(h.r,max(h.g,h.b)),s=m-min(h.r,min(h.g,h.b));h.rgb*=1.+smoothstep(.55,.95,m)*smoothstep(.25,.6,s)*(.3*bruit(vec2(uT*10.,u.x*7.+k))+.1);
        h.rgb*=1.-.55*smoothstep(.62,.98,u.y);return h;}
      vec3 duo(vec3 c,vec2 q){
        vec2 r=q-uCroix;c*=.8;c+=vec3(1.,.36,.07)*exp(-dot(q-vec2(uRA.x+uRA.z*.45,uCroix.y-.1),q-vec2(uRA.x+uRA.z*.45,uCroix.y-.1))*9.)*.2;
        c+=vec3(.42,.16,1.)*exp(-dot(q-vec2(uRD.x+uRD.z*.55,uCroix.y-.1),q-vec2(uRD.x+uRD.z*.55,uCroix.y-.1))*9.)*.26;
        vec2 o=uM*.014,ud=vec2(1.-(q.x+o.x*.7-uRD.x)/uRD.z,(q.y+o.y*.7-uRD.y)/uRD.w),ua=vec2((q.x+o.x-uRA.x)/uRA.z,(q.y+o.y-uRA.y)/uRA.w);
        float ld=niveau(uHD,1./uRD.w),la=niveau(uHA,1./uRA.w);vec4 d=heros(uHD,ud,2.,ld);d.rgb*=1.12;c=aura(c,d,uHD,uEHD,ud,vec3(.60,.26,1.),1.,ld);
        vec4 a=heros(uHA,ua,0.,la);a.rgb*=1.05;c=aura(c,a,uHA,uEHA,ua,vec3(1.,.42,.08),0.,la);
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
        #ifdef LEGER
        if(d>.42)return c;
        #endif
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
        #ifdef LEGER
        l*=smoothstep(.42,.26,d);
        #endif
        l*=e*puls;return c+(1.-exp(-l))*(1.-c*.55);}
      void main(){
        vec2 p=(vU-.5)*vec2(uR,1.);vec2 t=vec2(cos(uL.z),sin(uL.z)),n=vec2(-t.y,t.x);
        float d=dot(p-uL.xy,n),l=dot(p-uL.xy,t);float cote=d<0.?-1.:1.;
        float ouv=uOuvre*1.5;sylve=uPitch.x;if(uSeuil>.5&&abs(d)>=ouv)sylve=0.;
        vec3 c;
        if(abs(d)<ouv)c=uSeuil>.5?voiles(chemin(vU),p):lit(uB,uZB,uCB,vU,uG.y,uEB,uVB,uTeB,uRB);
        else{vec2 q=p-cote*n*ouv+cote*t*ouv*.18;q+=n*sin(l*70.+uT*24.)*bruit(vec2(l*9.,uT*6.))*.0045*exp(-(abs(d)-ouv)*24.)*smoothstep(.9,1.,uFente)*(1.-smoothstep(.0,.25,uOuvre)); // l'air tremble au bord de la coupe
          if(uSeuil>.5)c=lit(uB,uZB,uCB,q/vec2(uR,1.)+.5,uG.y,uEB,uVB,uTeB,uRB);else{c=uAv<1.?chemin(vU):lit(uA,uZA,uCA,q/vec2(uR,1.)+.5,uG.x,uEA,uVA,uTeA,1.7778);c=voiles(c,q);if(uDuo>.5)c=duo(c,q);}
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
        float br=fbm(vec2(vU.x*3.+uT*.04,vU.y*3.));c+=(sylve>.5?vec3(.02,.075,.04):vec3(.05,.045,.08))*smoothstep(.4,.9,br)*.5;
        if(uChoc.z>.004)c=energie(c,(p-uChoc.xy)*uTaille,uChoc.z,uChoc.w);
        if(uImpact>0.){float g=dot(nue,vec3(.4,.35,.25)),an=atan(p.y-uChoc.y,p.x-uChoc.x),lp=length(p-uChoc.xy);float enc=smoothstep(.27,.33,g+.09*(fbm(vU*vec2(uR,1.)*22.)-.5));float vit=smoothstep(.70,.80,bruit(vec2(an*26.,2.)))*smoothstep(.45,1.05,lp)*.9;c=mix(c,mix(vec3(.022,.0,.055),vec3(1.,.97,.93),max(max(enc,vit),exp(-abs(d)*150.)*1.4)),uImpact);}
        gl_FragColor=vec4(c,1.);}`,
  })));

  function chargerPlanches() {
    if (planchesDemandees || perdu) return; planchesDemandees = true; const n = tour;
    // dans l'ordre du film
    const L = [['loin', 'foret-loin', true], ['arche', 'foret-arche', true], ['archez', 'pitch-z'], ['pitch', 'pitch'], ['eArche', 'foret-arche-e', false, 'mip']], suite = [['duel', 'duel-fond'], ['duelz', 'duel-z'], ['amaterasu', 'amaterasu', false, 'mip'], ['double', 'double', false, 'mip'], ['eHeros', 'amaterasu-e', false, 'mip'], ['eDouble', 'double-e', false, 'mip'], ['choc', 'choc'], ['chocz', 'choc-z'], ['eChoc', 'choc-e', false, 'mip']];
    const prendre = (l) => (leger ? (f) => l.reduce((p, x) => p.then(() => n === tour && f(x)), Promise.resolve()) : (f) => Promise.all(l.map(f)))(([cle, nom, fine, option]) => tex(nom, fine, option).then((t) => { T[cle] = t; if (cle === 'arche') reperer(); }).catch((e) => { if (n === tour) console.warn(nom, e); }));
    // téléphone modeste : rien d'autre ne se charge tant que la manette n'est pas fendue
    prendre([['bruit', 'bruit', false, 'nappe']]).then(() => { if (n === tour) { const a = chargerAffiche(); if (leger) return a; } }).then(() => n === tour && prendre(L)).then(() => { if (leger && etat.foret <= 0) return new Promise((ok) => { ouvrir = ok; }); }).then(() => n === tour && haie.charger()).catch((e) => { if (n === tour) console.warn(e); }).then(() => n === tour && prendre(suite));
  }
  // une seule des deux affiches en mémoire, celle du format de l'écran ; elle change quand on tourne le téléphone
  let format = '';
  async function chargerAffiche() {
    const nom = affiche().nom, n = tour; if (nom === format) return; format = nom;
    for (const c of ['affiche', 'affichez', 'eAffiche']) if (T[c]) { T[c].dispose(); delete T[c]; } uP.uB.value = uP.uZB.value = uP.uEB.value = null;
    for (const [c, f, o] of [['affiche', nom, 'mip'], ['affichez', nom + '-z'], ['eAffiche', nom + '-e', 'mip']]) try { const t = await tex(f, false, o); if (n !== tour || nom !== format) { t.dispose(); return; } T[c] = t; } catch (e) { if (n === tour) console.warn(f, e); }
  }

  /* ───────────── Mémoire graphique : un téléphone peut la vider à tout moment ───────────── */
  let perdu = false, point = null, scene = '';
  // un seul pixel de l'arche, relu dans la carte graphique
  function lire(x, y) {
    const g = rendu.getContext(), tx = T.arche && rendu.properties.get(T.arche).__webglTexture; if (!tx) return 0;
    const fb = g.createFramebuffer(), o = new Uint8Array(4); rendu.state.bindFramebuffer(g.FRAMEBUFFER, fb);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tx, 0); g.readPixels(x, y, 1, 1, g.RGBA, g.UNSIGNED_BYTE, o);
    rendu.state.bindFramebuffer(g.FRAMEBUFFER, null); g.deleteFramebuffer(fb); return o[0] + o[1] + o[2];
  }
  function reperer() { point = null; for (const y of [.38, .46, .54, .62]) for (const x of [.42, .5, .58]) { const p = { x: Math.round(x * 1900), y: Math.round(y * 1070), v: 0 }; p.v = lire(p.x, p.y); if (p.v > (point?.v ?? 60)) point = p; } }
  function vider() { tour++; planchesDemandees = false; point = null; format = ''; for (const c in T) { if (!perdu) T[c].dispose(); delete T[c]; } for (const u in uP) if (uP[u].value?.isTexture) uP[u].value = null; haie.vider(); }
  function recharger() { pertes++; vider(); W = 0; if (pertes < 5) chargerPlanches(); }
  canvas.addEventListener('webglcontextlost', () => { perdu = true; vider(); });
  canvas.addEventListener('webglcontextrestored', () => { perdu = false; recharger(); });
  const verifier = () => { if (!perdu && point && lire(point.x, point.y) < point.v * .4) recharger(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) verifier(); });

  // les images de la scène en cours sont-elles là ? Sinon les illustrations prennent le relais
  function prete() {
    if (ouvrir && etat.foret > 0) { ouvrir(); ouvrir = null; }
    const s = etat, n = s.planche < .5 ? (s.foret > 0 ? (s.seuil ? 'affiche' : 'foret') : '') : s.planche > 1.5 ? 'choc' : 'duel', foret = ['loin', 'arche', 'archez', 'pitch'];
    if (n !== scene) { scene = n; if (n) verifier(); }
    if (perdu) return false; if (format) chargerAffiche(); if (!n) return true; chargerPlanches(); if (!compile) return false;
    if (s.pousse > 0 && s.chute < 1 && !haie.pret()) return false;
    return (n === 'affiche' ? ['affiche', 'affichez', ...(s.ouvre > 0 ? foret : [])] : n === 'foret' ? foret : n === 'duel' ? ['duel', 'duelz', 'amaterasu', 'double', ...(s.ouvre > 0 ? ['choc', 'chocz'] : [])] : ['choc', 'chocz']).every((c) => T[c]);
  }

  // téléphone modeste : programmes préparés en arrière-plan, et toutes les images rendues à la mémoire dès qu'on a quitté le film
  let compile = !leger; if (leger) Promise.all([rendu.compileAsync(ecran, camO), haie.preparer(rendu)]).catch(() => {}).then(() => { compile = true; });
  const reposer = () => { if (planchesDemandees && !perdu) vider(); };

  let W = 0, HT = 0, ratio = 1, avant = 0, lent = 0, finesse = 1;
  allure.suivre(() => { W = 0; }); // la taille sera recalculée
  function taille() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || (w === W && h === HT)) return;
    W = w; HT = h; ratio = w / h;
    rendu.setPixelRatio(allure.legere ? .8 * allure.finesse : Math.min(devicePixelRatio || 1, petit ? (pertes > 1 ? 1 : 1.3) : 1.5) * finesse); rendu.setSize(w, h, false);
    haie.taille(ratio);
  }

  const vec = (v, c) => v.set(c.x, c.y, c.w, c.h);
  function rendre(t) {
    // appareil à la peine (moins de 25 images par seconde) : un peu moins de finesse, toujours autant de mouvement
    const dt = t - avant; avant = t; if (!allure.legere && dt > .04 && dt < .5) { if (++lent > 45 && finesse > .7) { finesse *= .84; lent = 0; W = 0; } } else lent = Math.max(0, lent - .5);
    taille(); if (!W) return;
    temps.value = calme ? 4 : t;
    const s = etat, sx = (Math.random() - .5) * s.secousse, sy = (Math.random() - .5) * s.secousse;
    rendu.clear(); uP.uBruit.value = T.bruit || null; uP.uPx.value = canvas.height;
    if (s.planche < .5) {
      if (s.foret <= 0) return;
      const A = PLANCHES.pitch, k = cadre(A.ratio, ratio, s.zoomP, A.fx, A.fy, A.mini); vec(uP.uCA.value, k); uP.uCB.value.copy(uP.uCA.value);
      uP.uA.value = uP.uB.value = T.arche; uP.uZA.value = uP.uZB.value = T.archez; uP.uMot.value = T.pitch; uP.uLoin.value = T.loin;
      // l'énergie de l'arche s'éveille quand on s'en approche, déborde avec le mot PITCH, puis enfle jusqu'aux bambous
      uP.uEA.value = uP.uEB.value = T.eArche || null; uP.uTeA.value.set(.34, 1, .30, 2); uP.uTeB.value.copy(uP.uTeA.value); uP.uVA.value = calme ? 0 : .7 + 1.1 * s.allume + borne((s.zoomP - 1.03) * 2.6) * 1.3; uP.uVB.value = 0;
      uP.uR.value = ratio; uP.uG.value.set(1, 1); uP.uM.value.set(souris.lx * 1.5 + sx * 6, souris.ly * 1.5 + sy * 6);
      uP.uFente.value = uP.uOuvre.value = uP.uImpact.value = 0; uP.uDuo.value = 0; uP.uChoc.value.z = 0; uP.uPitch.value.set(1, s.allume); uP.uSeuil.value = s.seuil; uP.uProf.value = calme ? 0 : s.prof;
      // la largeur d'image visible passe de l'arche lointaine, plein cadre, à l'arche proche (RACCORD.e fois plus grande)
      const av = calme ? (s.avance > .5 ? 1 : 0) : s.avance, F = { x: RA.fx, y: RA.fy }, k0 = cadre(A.ratio, ratio, 1.04, F.x, F.y, 0), w = k0.w * Math.pow(k.w / RA.e / k0.w, av), h = w * k.h / k.w;
      const p = borne((k0.w / w - 1) / (k0.w / (k.w / RA.e) - 1)), fx = (F.x - k0.x) / k0.w, fy = (F.y - k0.y) / k0.h, gx = (F.x - k.x) / k.w, gy = (F.y - k.y) / k.h, m = p * p * (3 - 2 * p);
      const c = 1 - av; // un pas de marche, à peine perceptible
      uP.uCF.value.set(fx + (gx - fx) * m - souris.lx * .012 * c + Math.sin(av * 26) * .004 * c, fy + (gy - fy) * m - souris.ly * .01 * c + Math.abs(Math.sin(av * 26)) * .006 * c, w, h); uP.uAv.value = av; uP.uYeux.value = s.yeux * (1 - borne(av * 1.6 - .5));
      // l'affiche est posée devant la forêt ; la lame l'ouvre en deux
      if (s.seuil) {
        const B = affiche(); uP.uB.value = T.affiche; uP.uZB.value = T.affichez; uP.uEB.value = T.eAffiche || null; uP.uVB.value = calme ? 0 : 1; uP.uTeB.value.set(.62, .24, 1, 0); uP.uRB.value = B.ratio;
        vec(uP.uCB.value, cadre(B.ratio, ratio, s.zoomB, B.fx, B.fy, B.mini, B.large)); uP.uL.value.set(0, 0, COUPE_FINALE, 0); uP.uTeinte.value.set(1, .48, .1); uP.uFente.value = s.fente; uP.uOuvre.value = s.ouvre;
      }
      rendu.render(ecran, camO);
    } else {
      const deux = s.planche > 1.5, a = deux ? 'choc' : 'duel', b = 'choc'; uP.uSeuil.value = 0;
      uP.uA.value = T[a]; uP.uB.value = T[b]; uP.uZA.value = T[a + 'z']; uP.uZB.value = T[b + 'z'];
      uP.uPitch.value.set(0, 0); uP.uProf.value = 0; uP.uAv.value = 1;
      uP.uEA.value = deux ? T.eChoc || null : null; uP.uEB.value = T.eChoc || null; uP.uVA.value = deux && !calme ? 1 : 0; uP.uVB.value = calme ? 0 : 1;
      uP.uTeA.value.set(.62, .24, 1, 1); uP.uTeB.value.set(.62, .24, 1, 1); uP.uEHA.value = T.eHeros || null; uP.uEHD.value = T.eDouble || null;
      const A = PLANCHES[a], B = PLANCHES[b]; uP.uRB.value = B.ratio;
      vec(uP.uCA.value, cadre(A.ratio, ratio, s.zoom, A.fx, A.fy, A.mini, A.large)); vec(uP.uCB.value, cadre(B.ratio, ratio, s.zoomB, B.fx, B.fy, B.mini, B.large));
      uP.uR.value = ratio; uP.uG.value.set(deux ? 1.9 : 1, deux ? 1 : 1.9); uP.uM.value.set(souris.lx + sx * 6, souris.ly + sy * 6);
      uP.uL.value.set(0, 0, .5, 0);
      uP.uTeinte.value.set(.62, .3, 1);
      uP.uFente.value = s.fente; uP.uOuvre.value = s.ouvre; uP.uImpact.value = calme ? 0 : s.impact;
      uP.uDuo.value = deux ? 0 : 1;
      if (!deux) { const o = poseDuel(ratio, s.duo); uP.uHA.value = T.amaterasu; uP.uHD.value = T.double; uP.uRA.value.set(...o.a); uP.uRD.value.set(...o.d); uP.uCroix.value.set(0, o.yc); }
      const i = pointImpact(ratio); uP.uChoc.value.set((i.x - .5) * ratio, i.y - .5, i.e, i.croix ? 0 : 1); uP.uTaille.value = i.taille;
      rendu.render(ecran, camO);
    }
    if (s.pousse > 0 && s.chute < 1) haie.rendre(rendu, s, souris.lx + sx * 5, souris.ly + sy * 5);
  }
  // position de la lame à l'écran (0–1), pour les étincelles 2D
  const lame = () => haie.lame(etat);
  return { rendre, prete, chargerPlanches, reposer, lame, ratio: () => ratio };
}
