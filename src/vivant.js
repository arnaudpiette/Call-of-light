// Les captures du jeu et les quatre armes prennent vie : énergie qui coule et déborde, brume, cercle de runes qui tourne au sol.
// Une seule carte graphique pour toutes : elle peint chaque image, recopiée ensuite dans son cadre. En cas de souci, l'image fixe reste dessous.
import { bruit, vie } from './glsl.js';
import { base, calme, tactile } from './etat.js';

// repère du cercle au sol, relevé sur l'illustration (centre, rayons, fuite)
const VUES = {
  combat:    { fond: 'combat-nu', bande: 'cercle', mode: 1, force: 1, brume: .20, ton: [.62, .27, .14], teinte: [1, .42, .08, 1] },
  torii:     { fond: 'torii', mode: 0, force: 1.15, brume: .34, ton: [.95, .52, .20], teinte: [1, .42, .08, 0] },
  usaretama: { fond: 'usaretama', mode: 2, force: 1.25, brume: .42, ton: [.30, .29, .42], teinte: [.62, .30, 1, 1] },
  // armes : foyer = d'où part l'énergie, heros = ovale (centre, rayons) qui reste net pendant que le décor bouge
  'arme-1': { mode: 3, force: 1.15, brume: .50, ton: [.36, .40, .36], teinte: [1, .44, .08, 1], foyer: [.455, .63], heros: [.36, .53, .13, .30] },
  'arme-2': { mode: 4, force: 1.25, brume: .55, ton: [.22, .34, .62], teinte: [.24, .56, 1, 2], foyer: [.58, .66], heros: [.395, .50, .10, .20] },
  'arme-3': { mode: 5, force: 1.25, brume: .60, ton: [.24, .50, .42], teinte: [.42, 1, .28, 2], foyer: [.567, .53], heros: [.215, .60, .11, .23] },
  'arme-4': { mode: 6, force: 1.35, brume: .55, ton: [.36, .32, .42], teinte: [1, .13, .11, 2], foyer: [.50, .437], heros: [.29, .60, .17, .33] },
  // image finale : le bouton « Jouer maintenant » attise le feu quand on l'approche
  final: { mode: 7, force: 1.1, brume: .40, ton: [.66, .40, .20], teinte: [1, .46, .08, 1] },
};
const FRAG = `#version 300 es
precision highp float;
#define texture2D texture
in vec2 vU;out vec4 sortie;
uniform sampler2D uT,uE,uC;uniform float uTemps,uForce,uBrume,uMode;uniform vec3 uTon;uniform vec4 uCadre,uTeinte,uHeros;uniform vec2 uFoyer;uniform float uAsp,uEclat,uEveil;
${bruit}${vie}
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
  if(uMode>5.5)p.x+=sin(t*.16)*.016*smoothstep(.36,.16,u.y)*(1.-lueur((u-vec2(.30,.20))*A,90.)); // les nuages passent devant la lune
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
  }else{ // les deux flèches se chargent, la lune respire
    for(int i=0;i<2;i++){float y=i==0?.424:.4535,g=fract(t*.62+float(i)*.43),x=mix(.33,.655,g*g*(3.-2.*g));vec2 d=(u-vec2(x,y))*A;
      aj+=(uTeinte.rgb*exp(-abs(d.y)*120.)*exp(-abs(d.x)*(d.x>0.?46.:13.))*.95+vec3(1.,.8,.75)*exp(-abs(d.y)*300.-abs(d.x)*70.)*.8)*sin(g*3.1416);
      vec2 e=(u-vec2(.628,y))*A;aj+=uTeinte.rgb*(exp(-abs(e.x)*90.-abs(e.y)*14.)+exp(-abs(e.y)*160.-abs(e.x)*9.))*pow(smoothstep(.62,.95,g),2.)*.55;}
    aj+=vec3(.50,.55,.68)*lueur((u-vec2(.303,.203))*A,55.)*(.13+.09*sin(t*.7))*(.6+.8*br);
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
  for(int i=0;i<3;i++){float g=float(i),n=8.+6.*g;vec2 z=q*n+vec2(sin(t*.6+q.y*5.+g)*.5-t*.12,t*(1.0+.45*g)),id=floor(z);float al=h2(id+g*31.);z=fract(z)-.5-(vec2(fract(al*17.3),fract(al*41.7))-.5)*.7;
    aj+=vec3(1.,.46,.10)*(smoothstep(.07,.0,length(z))+.25*smoothstep(.22,.0,length(z)))*step(.86-.10*uEveil,al)*(.5+.5*sin(t*(2.+al*5.)+al*40.))*smoothstep(.02,.45,u.y)*(1.-.75*logo);}
  // les monstres guettent : chaque regard cligne à son rythme
  for(int i=0;i<11;i++){vec4 o=YEUX[i];vec2 a=(u-o.xy)*A,b=(u-o.zw)*A;float l=min(length(a),length(b));if(l>.09)continue;
    float g=float(i),R=.0030+.17*length((o.zw-o.xy)*A),ferme=smoothstep(.93,.975,sin(t*(.55+.25*fract(g*.37))+g*2.4)),feu=.55+.45*sin(t*1.5+g*1.9);
    k=mix(k,min(k,textureLod(uT,vec2(u.x,1.-u.y+.03),lo+2.5).rgb*.8),ferme*(1.-smoothstep(R*1.3,R*3.,l)));aj+=vec3(1.,.34,.05)*(exp(-l/R*1.2)*.75+exp(-l/R*.36)*.20)*(1.-ferme)*feu*(1.+uEveil*.8);}
  sortie=vec4(k+aj*(1.-clamp(k,0.,1.)*.8),1.);}
void main(){
  if(uMode>6.5){finale();return;}if(uMode>2.5){arme();return;}
  vec2 u=uCadre.xy+vU*uCadre.zw;float t=uTemps;
  if(uMode<.5){vec2 c=u-vec2(.5,.36);u-=c*.010*sin(t*.8)*exp(-dot(c,c)*9.);}         // le portail respire
  vec2 q=u*vec2(uAsp,1.),p=u;
  float br=brume(q*1.15,t*1.5),b2=brume(q*1.9+.37,t*2.1);
  if(uMode>1.5){vec2 w=(nappe(q*.7+vec2(t*.018,0.)).rg-.5)*.022;vec2 c=(u-vec2(.47,.45))/vec2(.10,.30);p=u+w*smoothstep(.6,1.6,length(c))*smoothstep(.22,.30,u.x);}
  float lo=niveau(uT,uCadre.w);vec3 k=textureLod(uT,vec2(p.x,1.-p.y),lo).rgb;float lu=dot(textureLod(uT,vec2(u.x,1.-u.y),4.).rgb,vec3(.3,.5,.2));
  if(uMode>.5&&uMode<1.5)k=cercle(k,u,t);
  // la brume prend la lumière du décor
  float zone=uMode<.5?smoothstep(.30,.95,u.y)*.8+.35*exp(-pow((u.x-.5)*4.,2.)):uMode<1.5?.55+.45*smoothstep(.9,.1,u.y):smoothstep(.02,.16,lu);
  k*=1.+(br-.5)*uBrume*.9*zone;k+=uTon*(br*.65+b2*.35)*uBrume*zone*(.18+1.5*lu)*(1.-k);
  k=vif(uT,uE,p,uAsp,k,uForce,uTeinte,t,lo);
  if(uMode>1.5){ // les yeux rouges clignent dans la brume
    float m=max(k.r-max(k.g,k.b)*1.25,0.);k+=vec3(1.,.12,.04)*m*(1.4+1.2*sin(t*2.+floor(u.x*24.)*1.7));}
  sortie=vec4(k,1.);}`;

export function creerVivant(images) {
  if (calme) return { animer() {}, montrer() {} };
  let g, prog, U = {}, bruitT = null, perdu = false, essais = 0, file = Promise.resolve(), dernier = 0, tour = 0, lent = 0, qualite = 1;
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
    g.useProgram(prog); U = {}; for (const n of ['uT', 'uE', 'uC', 'uBruit', 'uTemps', 'uForce', 'uBrume', 'uMode', 'uTon', 'uCadre', 'uPx', 'uTeinte', 'uHeros', 'uFoyer', 'uAsp', 'uEclat', 'uEveil']) U[n] = g.getUniformLocation(prog, n);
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
    Promise.all([texture((V.fond || nom) + (petit ? '-m' : '')), texture(nom + '-e'), V.bande ? texture(V.bande, 'x') : null]).then((t) => { if (jeux[nom] === j) j.t = t; else t.forEach((x) => x && g.deleteTexture(x)); }).catch(() => { if (jeux[nom] === j) delete jeux[nom]; });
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
  let grand = null; // la visionneuse
  function montrer(img, nom) { if (!grand) { grand = encadrer(img, nom); grand.vis = true; } grand.nom = nom; grand.cv.classList.remove('vit'); if (nom) charger(nom); }

  function peindre(c, t) {
    const w = c.cv.clientWidth, h = c.cv.clientHeight, j = jeux[c.nom]; if (!w || !j?.t || !bruitT) return;
    const D = Math.min(devicePixelRatio || 1, 1.5, 2100 / w) * qualite, W = Math.round(w * D), H = Math.round(h * D); if (c.cv.width !== W || c.cv.height !== H) { c.cv.width = W; c.cv.height = H; if (c.arme) c.place = getComputedStyle(c.img).objectPosition.split(' ').map((v) => parseFloat(v) / 100); }
    if (toile.width < W || toile.height < H) { toile.width = Math.max(toile.width, W); toile.height = Math.max(toile.height, H); }
    const V = VUES[c.nom], r = w / h, R = c.arme ? 1800 / 1227 : 16 / 9, [px, py] = c.place || [.5, .5], cw = Math.min(1, r / R), ch = Math.min(1, R / r);
    g.viewport(0, 0, W, H); [...j.t, bruitT].forEach((x, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, x || bruitT); });
    g.uniform1f(U.uTemps, t % 900); g.uniform1f(U.uForce, V.force); g.uniform1f(U.uBrume, V.brume); g.uniform1f(U.uMode, V.mode); g.uniform1f(U.uPx, H); g.uniform3fv(U.uTon, V.ton); g.uniform4f(U.uCadre, (1 - cw) * px, (1 - ch) * py, cw, ch); g.uniform4fv(U.uTeinte, V.teinte); g.uniform1f(U.uAsp, R);
    if (c.arme) { g.uniform4fv(U.uHeros, V.heros); g.uniform2fv(U.uFoyer, V.foyer); g.uniform1f(U.uEclat, c.eclat); g.uniform1f(U.uEveil, c.eveil); }
    if (c.feu) g.uniform1f(U.uEveil, c.eveil);
    g.drawArrays(g.TRIANGLES, 0, 3); c.c2.drawImage(toile, 0, toile.height - H, W, H, 0, 0, W, H); c.cv.classList.add('vit');
  }
  function animer(t, dt) {
    if (!g || perdu) return; const ouvert = grand?.cv.closest('dialog')?.open, L = ouvert ? [grand] : cadres.filter((c) => c.vu && !c.vis); if (!L.length) return;
    if (t - dernier < (tactile ? .030 : .015)) return; const pas = Math.min(t - dernier, .1); dernier = t; tour++;
    if (dt > .04) { if (++lent > 40 && qualite > .6) { qualite *= .8; lent = 0; } } else lent = Math.max(0, lent - .5); // machine modeste : on allège l'image plutôt que le mouvement
    L.forEach((c, i) => {
      if (c.arme) {
        const oui = c.arme.getAttribute('aria-pressed') === 'true', but = oui || c.arme.matches(':hover') ? 1 : 0; if (oui && c.choisie === false) c.eveil = 1; c.choisie = oui;
        const bouge = Math.abs(but - c.eclat) > .01; c.eclat += (but - c.eclat) * (1 - Math.exp(-pas * 6)); c.eveil = Math.max(0, c.eveil - pas / 1.3);
        if (!oui && !bouge && (tour + i) % 2) return; // au repos : une image sur deux suffit
      }
      if (c.feu) c.eveil += ((c.feu.matches(':hover,:focus-visible') ? 1 : 0) - c.eveil) * (1 - Math.exp(-pas * 5));
      peindre(c, t);
    });
  }
  return { animer, montrer };
}
