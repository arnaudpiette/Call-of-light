// Dessin d'une scène de jeu : un seul passage par image. Repère : u = position dans l'illustration (0–1, origine en haut à gauche).
import { bruit, vie } from './glsl.js';

export const MAX = { voiles: 10, monstres: 9, ui: 8, vie: 4, impacts: 5, arcs: 5, cercles: 2, sec: 8, choix: 5, courants: 9, fleches: 13 };
export const SOMMET = '#version 300 es\nout vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
// cadres de l’interface et mouvements des corps : communs au dessin complet et au dessin léger (jeu-leger.js)
export const BOUGE = `vec2 cadreUi(vec2 u){vec2 m=vec2(0.);for(int i=0;i<${MAX.ui};i++){vec4 r=uUi[i];if(r.z<=0.)break;vec2 d=max(abs(u-(r.xy+r.zw)*.5)-(r.zw-r.xy)*.5,0.)*A;float l=length(d);m=max(m,1.-vec2(smoothstep(.002,.022,l),smoothstep(-.001,.005,l)));}return m;} // x : large et doux, pour les mouvements ; y : au ras du cadre, pour la lumière
// tout ce qui bouge dans la scène : tissus, cheveux, herbes, monstres qui respirent et encaissent, héros qui frappe
vec2 bouge(vec2 u,out float sujet){
  vec2 q=u*A,o=vec2(0.);float t=uT0,recul=exp(-uDepuis*5.)*smoothstep(0.,.05,uDepuis)*(1.-uCalme),ride=exp(-uDepuis*2.2);sujet=0.;
  for(int i=0;i<${MAX.monstres};i++){vec4 m=uMonstre[i];if(m.z<=0.)break;vec2 d=u-m.xy;float l=length(d/m.zw);if(l>1.3)continue;
    float f=float(i),k=1.-smoothstep(.45,1.3,l),haut=1.-.85*smoothstep(-.15,.85,d.y/m.w);sujet=max(sujet,k);d*=A;
    float s=t*(1.5+.25*f)+f*2.1;vec2 fuite=normalize((m.xy-uHeros.xy)*A);
    o+=k*haut*(d*vec2(.010,.026)*sin(s)+vec2(-d.y,d.x)*.022*sin(s*.53+f)+vec2(.0045*sin(s*.41+1.),0.));
    o+=k*haut*fuite*(recul*.030*max(uMonstreF[i],0.)*sin(1.57+uDepuis*9.)-uElan*.007);
    if(uMonstreF[i]<0.)o+=k*haut*vec2(sin(t*.6+f)*.003,-.024*smoothstep(-.7,.8,sin(t*.85+f*2.4)));} // recul négatif : il surgit de l'ombre, puis y retourne
  {vec4 m=uHeros;vec2 d=u-m.xy;float l=length(d/m.zw);if(l<1.3){float k=1.-smoothstep(.4,1.3,l),haut=1.-.9*smoothstep(.0,.8,d.y/m.w);sujet=max(sujet,k);vec2 v=normalize((uCible-m.xy)*A);d*=A;
    o+=k*haut*(d*vec2(.006,.016)*sin(t*2.1)+(v*(recul*.020-uElan*.012)+vec2(-d.y,d.x)*(uElan*.05-recul*.07)*sign(v.x))*(1.-uCalme));
    // en exploration, il marche : le corps se balance, les jambes alternent
    float w=t*3.1,mar=uMarche;o+=k*mar*(vec2(sin(w)*.0034,-abs(cos(w))*.0040)*(.4+.6*haut)+vec2(sin(w+d.x*60.)*.0040,0.)*smoothstep(.35,.9,d.y/ m.w));}}
  if(uFlotte.z>0.){vec2 d=(u-uFlotte.xy)*A;float k=1.-smoothstep(.75,1.5,length(d/vec2(uFlotte.z,uFlotteF.x)));o+=k*(vec2(0.,sin(t*1.5)*.0085)+vec2(-d.y,d.x)*.09*uFlotteF.y*sin(t*.9));}
  for(int i=0;i<${MAX.voiles};i++){vec4 v=uVoile[i];vec2 f=uVoileF[i];if(f.x<=0.)break;vec2 a=v.xy*A,b=v.zw*A-a,x=q-a;float L=length(b);b/=L;float h=dot(x,b)/L,n=dot(x,vec2(-b.y,b.x));if(h<-.1||h>1.5||abs(n)>f.x*1.8)continue;
    float m=(1.-smoothstep(f.x*.75,f.x*1.8,abs(n)))*smoothstep(-.02,.85,h)*(1.-smoothstep(1.12,1.5,h)),w=t*(3.+.35*float(i))+float(i)*1.9;
    float vent=.7+.6*nappe(vec2(t*.05,.13*float(i))).r+ride*.6;
    o+=vec2(-b.y,b.x)*m*min(L,.16)*f.y*vent*(.062*sin(h*5.2-w)+.028*sin(h*10.5-w*1.7+1.));o+=b*m*min(L,.16)*f.y*.03*sin(w*.8);}
  if(uEtoile.z>0.){vec2 d=(u-uEtoile.xy)*A;float l=length(d)/uEtoile.z;if(l<1.5){float an=(sin(t*2.3)*.07+sin(t*7.1)*.02+recul*.5*sin(uDepuis*26.))*(1.-smoothstep(.85,1.5,l));o+=vec2(-d.y,d.x)*an;}}
  return o/A;}
`;
// flèches en plein vol : leur image est effacée du décor (uH : décor repeint ; sa transparence donne la silhouette), puis chacune est redessinée plus loin sur son axe, jusqu'à sa cible
export const VOLEE = `uniform vec4 uVol,uFleche[${MAX.fleches}],uFlecheF[${MAX.fleches}];uniform vec3 uFlecheE[${MAX.fleches}]; // uVol : cadre de uH ; uFlecheF : demi-largeur, avance, présence, avance à l'arrivée ; uFlecheE : éclat de l'impact, force du faisceau, point de départ
vec4 enVol(vec2 p){vec2 z=(p-uVol.xy)/(uVol.zw-uVol.xy);return z.x<0.||z.x>1.||z.y<0.||z.y>1.?vec4(0.):textureLod(uH,vec2(z.x,1.-z.y),0.);}
vec3 voler(vec2 p,vec3 k,float lo){vec4 d=enVol(p);k=mix(k,d.rgb,smoothstep(.05,.2,d.a));
  for(int i=0;i<${MAX.fleches};i++){vec4 f=uFlecheF[i];if(f.x<=0.)break;vec2 a=uFleche[i].xy*A,b=uFleche[i].zw*A-a,x=p*A-a;float L=length(b);b/=L;float h=dot(x,b),n=dot(x,vec2(-b.y,b.x));vec3 e=uFlecheE[i];
    if(e.x>.01){vec2 c=x-b*(L+f.w);float r=dot(c,c);k+=(vec3(1.,.22,.14)*exp(-r*900.)*.6+vec3(1.,.8,.7)*exp(-r*9000.))*e.x*(1.-k);}
    // le faisceau : un cœur clair, des filaments qui ondulent et se défont en s'éloignant de la flèche
    float z=min(f.y,f.w)+L*.55-h,d=z/(f.w+L*.55-e.z);if(e.y>.01&&z>-.01&&d<1.&&abs(n)<.07){float l=f.x*(.30+.5*d),s=uT0*1.7+float(i)*.37,o=(nappe(vec2(h*1.3-s,s*.21)).r-.5)*.05*d,fl=nappe(vec2(h*.9-s*1.6,n*9.+float(i)*.31)).g,g=abs(n-o)/l,m=e.y*smoothstep(-.01,.03,z)*(1.-d)*(1.-d*.4);
      k+=(vec3(1.,.10,.05)*exp(-g*1.15)*(.35+1.5*fl*fl)+vec3(1.,.42,.26)*exp(-g*g*7.)*(.35+fl)+vec3(1.,.86,.78)*exp(-g*g*60.)*.9*(1.-d))*m*(1.-k*.8);}
    if(f.z<=0.||h<f.y||h>f.y+L+.006||abs(n)>f.x)continue;vec2 s=p-b*f.y/A;
    k=mix(k,textureLod(uT,vec2(s.x,1.-s.y),lo).rgb*1.3,clamp((enVol(s).a-.27)/.7,0.,1.)*f.z*smoothstep(.005,-.005,h-L-f.w));} // arrivée, elle s'enfonce dans sa cible
  return k;}
`;
export const FRAGMENT = `#version 300 es
precision highp float;precision highp int;
#define texture2D texture
in vec2 vU;out vec4 sortie;
uniform sampler2D uT,uE,uR,uH;
uniform float uT0,uDepuis,uElan,uForce,uBrume,uEau,uGraine,uLieu; // uDepuis : secondes depuis le dernier coup ; uElan : le héros arme son geste
uniform vec3 uTon,uTemps,uCouleur;uniform vec4 uTeinte,uCadre,uHeros;uniform vec2 uCam,uCible;
uniform vec4 uVoile[${MAX.voiles}];uniform vec2 uVoileF[${MAX.voiles}];uniform vec4 uMonstre[${MAX.monstres}];uniform float uMonstreF[${MAX.monstres}];uniform vec4 uUi[${MAX.ui}];uniform vec4 uVie[${MAX.vie}];uniform vec4 uArc[${MAX.arcs}];uniform vec4 uCercle[${MAX.cercles}];
uniform vec3 uImpact[${MAX.impacts}];uniform vec3 uEtoile;uniform vec4 uSec[${MAX.sec}];uniform vec4 uDegats;uniform vec3 uFlotte,uFoudre;uniform vec2 uFlotteF;uniform float uTorrent;uniform float uCalme,uPanneau,uMarche;uniform vec4 uChoix[${MAX.choix}];uniform vec3 uChoixC[${MAX.choix}];uniform vec4 uPente[${MAX.choix}];
uniform vec4 uMarteau;uniform float uLeve;uniform vec3 uFeuille;uniform vec4 uCourant[${MAX.courants}];uniform float uCourantL[${MAX.courants}]; // uMarteau : cadre du marteau détouré (uH : décor derrière lui, puis sa silhouette) ; uLeve : hauteur du marteau ; uCourant : le fil de l'eau, d'amont en aval, et sa largeur
uniform vec4 uCoupe;uniform float uRole,uEcran,uTrait,uPerte,uFil; // uCoupe : centre, normale ; uRole 0 = seule, 1 = image qui apparaît, 2 = image tranchée ; uFil : avancée de la lame ; uPerte : écart des moitiés ; uTrait : secondes depuis la première blessure
${bruit}${vie}
const float ASP=16./9.;const vec2 A=vec2(ASP,1.);
float lueur(vec2 d,float k){return exp(-dot(d,d)*k);}
${BOUGE}${VOLEE}float eclairs(vec2 q,vec4 s,float t,float g){ // un arc électrique qui change de chemin plusieurs fois par seconde
  vec2 a=s.xy*A,b=s.zw*A-a;float L=length(b);b/=L;vec2 x=q-a;float h=dot(x,b)/L,n=dot(x,vec2(-b.y,b.x));if(h<-.03||h>1.03||abs(n)>.12)return 0.;
  float r=0.;for(int k=0;k<2;k++){float c=t*(9.+4.*float(k))+g*3.7+float(k)*.5,id=floor(c),f=1.-fract(c);
    float z=(nappe(vec2(h*L*.95+id*.37,id*.61+g*.2)).r-.5)*.13+(nappe(vec2(h*L*4.+id*.23,id*.41)).g-.5)*.035;z*=smoothstep(0.,.12,h)*smoothstep(1.,.88,h);
    float d=abs(n-z);r+=(exp(-d*900.)*1.5+exp(-d*130.)*.28)*f*step(.30,h1(id+g*7.));}
  return r*smoothstep(-.03,.0,h)*smoothstep(1.03,1.,h);}
void main(){
  vec2 S=vec2(uEcran,1.),P=(vU-.5)*S,n=uCoupe.zw,tg=vec2(-n.y,n.x);float bord=9.;vec2 s=vU;
  if(uRole>1.5){ // chaque moitié glisse de son côté
    bool ici=false;for(int i=0;i<2;i++){float c=i==0?1.:-1.;vec2 Q=P-(n*uPerte*1.35+tg*uPerte*.28)*c;float an=-.10*uPerte*c,co=cos(an),si=sin(an);Q=vec2(Q.x*co-Q.y*si,Q.x*si+Q.y*co);float d=dot(Q-uCoupe.xy,n)*c;if(d>0.){ici=true;bord=d;s=Q/S+.5;break;}}
    if(!ici)discard;}
  vec2 u=uCadre.xy+s*uCadre.zw;float t=uT0;
  vec2 ca=cadreUi(u);float ui=ca.x,net=ca.y;vec2 pd=u;
  if(uDegats.z>0.){vec2 c=(uDegats.xy+uDegats.zw)*.5,e=abs(u-c)/((uDegats.zw-uDegats.xy)*.5);float k=1.-smoothstep(1.,1.7,max(e.x,e.y)),z=1.+.42*exp(-uDepuis*5.)*cos(uDepuis*13.)+.02*sin(t*3.);pd=mix(u,c+(u-c)/z,k);}
  // relief : le décor glisse selon sa distance, puis chaque corps bouge
  float sujet;vec2 dep=bouge(pd,sujet)*(1.-ui),p=pd;for(int i=0;i<3;i++)p=pd+uCam*(textureLod(uR,vec2(p.x,1.-p.y),0.).r-.35);p-=dep;
  p=uPanneau>.5?clamp(p,0.,1.):1.-abs(1.-abs(p));vec2 hors=max(max(-u,u-1.),0.)*A;float loin=length(hors);
  float prof=textureLod(uR,vec2(p.x,1.-p.y),0.).r,lo=niveau(uT,uCadre.w)+smoothstep(0.,.10,loin)*6.;
  if(uEau>0.){float w=uEau*(1.-sujet)*(1.-ui)*smoothstep(.12,.3,u.y)*(1.-smoothstep(.62,.8,prof));for(int i=0;i<${MAX.sec};i++){vec4 m=uSec[i];if(m.z<=0.)break;w*=smoothstep(.9,1.15,length((u-m.xy)/m.zw));}vec2 z=nappe(u*A*vec2(1.6,4.)+vec2(t*.03,-t*.05)).rg-.5;p+=(z*vec2(.010,.004)+vec2(sin(u.y*210.-t*3.+z.x*18.)*.0010,0.))*w;}
  vec3 k=textureLod(uT,vec2(p.x,1.-p.y),lo).rgb,brut=k,nue=k;vec2 q=u*A;if(uVol.z>0.){k=voler(p,k,lo);brut=k;nue=k;}
  // le torrent : deux copies de l'eau se relaient et descendent le courant ; seul ce qui a la couleur de l'eau bouge, pas les rochers
  if(uCourantL[0]>0.){vec2 dir=vec2(0.);float w=0.;for(int i=0;i<${MAX.courants};i++){float l=uCourantL[i];if(l<=0.)break;vec2 a=uCourant[i].xy*A,b=uCourant[i].zw*A-a;float h=clamp(dot(q-a,b)/dot(b,b),0.,1.),m=1.-smoothstep(.55,1.,length(q-a-b*h)/l);dir+=normalize(b)*m;w=max(w,m);}
    for(int i=0;i<${MAX.sec};i++){vec4 m=uSec[i];if(m.z<=0.)break;w*=smoothstep(.85,1.15,length((u-m.xy)/m.zw));} // les corps sortis de l'eau ne coulent pas avec elle
    if(w>.001){vec3 z=textureLod(uT,vec2(p.x,1.-p.y),lo+1.5).rgb;w*=smoothstep(.02,.09,z.b-z.r)*(1.-ui);dir=normalize(dir+1e-5)/A*.034*uTorrent;float ph=t*.85*uTorrent+nappe(q*.9).r*1.5,a=fract(ph),b=fract(ph+.5),pa=1.-abs(2.*a-1.);
      vec3 c=textureLod(uT,vec2(p.x-dir.x*(a-.5),1.-p.y+dir.y*(a-.5)),lo).rgb*pa+textureLod(uT,vec2(p.x-dir.x*(b-.5),1.-p.y+dir.y*(b-.5)),lo).rgb*(1.-pa);
      k=mix(k,c*(1.02+.35*smoothstep(.25,.7,c.b)),w);brut=k;}}
  vec3 flou=textureLod(uT,vec2(u.x,1.-u.y),5.).rgb;float lu=dot(flou,vec3(.3,.5,.2)),coup=exp(-uDepuis*3.2)*(1.-.62*uCalme*step(uMarteau.z,0.)),choc=exp(-uDepuis*9.)*(1.-uCalme);
  // brume : plus dense au loin, elle prend la couleur de la lumière
  float br=brume(q*1.15,t*2.),b2=brume(q*2.1+.37,t*3.2),zone=(.35+.65*(1.-prof))*(1.-ui)*(1.-.55*sujet);
  k*=1.+(br-.5)*uBrume*.7*zone;k+=(uTon*.55+flou*1.1)*(br*.6+b2*.4)*uBrume*zone*(.10+1.35*lu)*(1.-k);
  // lanternes et fenêtres : la flamme tremble derrière le papier
  vec3 re=textureLod(uR,vec2(p.x,1.-p.y),0.).rgb;float cel=floor(u.x*7.)+floor(u.y*5.)*7.,fl=.80+.5*(nappe(vec2(t*.33,cel*.173)).r-.5)+.5*(nappe(vec2(t*1.1,cel*.071)).g-.5);
  k*=1.+re.g*(fl-.55)*.9;vec3 aj=vec3(1.,.55,.18)*(textureLod(uR,vec2(u.x,1.-u.y),3.2).g*.40+textureLod(uR,vec2(u.x,1.-u.y),4.6).g*.8)*(fl-.25);
  // les coups éclairent toute la scène
  float vac=.75+.5*(nappe(vec2(t*.6,.37)).r-.5);
  for(int i=0;i<${MAX.impacts};i++){vec3 m=uImpact[i];if(m.z<=0.)break;vec2 d=(u-m.xy)*A;float r=length(d);
    vec3 w=uTeinte.rgb;if(uTeinte.a<.5){vec3 z=textureLod(uT,vec2(m.x,1.-m.y),4.6).rgb;float h=max(z.r,max(z.g,z.b));w=z/h;w=w*w;}
    k*=1.+w*lueur(d,9.)*(.16*vac+1.05*coup+.3*uElan)*m.z*(1.-net);
    if(r<.42){float a=atan(d.y,d.x),ray=pow(nappe(vec2(a*.95+floor(t*14.)*.31,.2+m.x)).r,3.)*3.;
      aj+=w*(lueur(d,520.)*(.32*vac+.85*coup)+exp(-r*24.)*ray*(.16+1.15*coup))*m.z+vec3(1.,.97,.9)*lueur(d,3800.)*(.35*vac+1.1*coup)*m.z;
      aj+=w*exp(-abs(r-uDepuis*.62)*55.)*exp(-uDepuis*4.2)*.8*m.z; // onde de choc
      for(int j=0;j<11;j++){float f=float(j),vie=.55+.5*h1(f+m.x*9.),c=t/vie+h1(f*3.1+m.y*7.),id=floor(c),e=fract(c),al=h2(vec2(id+uGraine,f*1.7+m.x*31.)),an=al*6.283,v=(.05+.20*h1(al*91.))*(.55+1.1*coup)*m.z;
        vec2 dir=vec2(cos(an),sin(an)*.8-.25),x=dir*v*(1.-exp(-e*2.6))*1.25+vec2(0.,.10*e*e),y=normalize(dir*exp(-e*2.6)+vec2(0.,.35*e));vec2 z=d-x;float h=clamp(dot(z,y),-.018*(1.-e),.0),g=length(z-y*h);
        aj+=mix(w,vec3(1.,.95,.85),.45)*exp(-g*g*260000.)*(1.-e)*(.55+1.6*coup)*m.z*step(h1(al*13.),.45+.7*coup);}}}
  // menu et marchand : la sélection passe d'un choix à l'autre, chacun se réveille à son tour
  float actif=0.;vec3 sel=vec3(0.);if(uChoix[0].z>0.){float c=t*.42,f=fract(c),a=smoothstep(0.,.10,f)*smoothstep(1.,.86,f);int j=int(mod(c,uChoix[4].z>0.?5.:4.));vec4 r=uChoix[j],pe=uPente[j];float qx=clamp((u.x-r.x)/(r.z-r.x),0.,1.);r.y=mix(pe.x,pe.y,qx);r.w=mix(pe.z,pe.w,qx);vec3 w=uChoixC[j];vec2 e=(abs(u-(r.xy+r.zw)*.5)-(r.zw-r.xy)*.5)*A;float d=length(max(e,0.))+min(max(e.x,e.y),0.);
    actif=a*step(d,0.);k*=1.+.28*actif;float fil=pow(.5+.5*cos((u.x-r.x)*9.+(u.y-r.y)*7.-f*13.),6.);sel=w*a*(exp(-abs(d)*520.)*(.55+.9*fil)+exp(-abs(d)*60.)*.16*step(0.,d)+.05*step(d,0.));
    float bal=(u.x-r.x)/(r.z-r.x)-f*2.6+.3-(u.y-r.y)*.6;sel+=w*.16*exp(-bal*bal*60.)*actif;}
  // énergie : elle coule dans les runes, la lame, la chaîne
  vec3 eclaire=(k+.03)/(nue+.03);
  float ener=textureLod(uE,vec2(u.x,1.-u.y),3.4).r;
  k=vif(uT,uE,p,ASP,k,uForce*(.85+.25*uElan+.55*coup)*(1.-net*(1.-uPanneau))*(1.+1.1*actif),uTeinte,t,lo);
  if(uLeve>.002){vec2 z=(p-uMarteau.xy)/(uMarteau.zw-uMarteau.xy);if(z.x>0.&&z.x<1.&&z.y>0.&&z.y<1.){ // le marteau se lève devant le décor repeint : l'avant-bras se plie, la lame et l'enclume ne bougent pas
    vec2 s1=p;for(int i=0;i<3;i++)s1=p+uLeve*vec2(.0022,.0235)*smoothstep(.466,.512,s1.y);vec2 y=(s1-uMarteau.xy)/(uMarteau.zw-uMarteau.xy);
    float la=textureLod(uH,vec2(.5+z.x*.5,1.-z.y),0.).r,ici=y.y<1.?textureLod(uH,vec2(.5+clamp(y.x,.01,.99)*.5,1.-y.y),0.).r:0.;vec3 fond=textureLod(uH,vec2(clamp(z.x,.01,.99)*.5,1.-z.y),0.).rgb;
    float bord=smoothstep(.02,.22,textureLod(uH,vec2(.5+clamp(z.x,.04,.96)*.5,1.-z.y),4.).r)*step(la,.9);k=mix(k,nue*eclaire,bord*smoothstep(.0,.35,uLeve)); // l'énergie qui coule autour ne garde pas l'ombre du marteau
    k=mix(k,fond*eclaire,smoothstep(.0,.25,la)*smoothstep(.0,.08,uLeve));k=mix(k,textureLod(uT,vec2(s1.x,1.-s1.y),lo).rgb*eclaire,ici*smoothstep(.0,.08,uLeve));}}
  for(int i=0;i<${MAX.cercles};i++){vec4 c=uCercle[i];if(c.z<=0.)break;vec2 g=(u-c.xy)/c.zw;float r=length(g),a=atan(g.y,g.x);if(r>2.)continue;
    float e1=textureLod(uE,vec2(p.x,1.-p.y),1.).r*smoothstep(1.35,1.1,r)*smoothstep(.45,.6,r),sg=i==0?1.:-1.;
    float tour=pow(.5+.5*cos(a*sg-t*1.35),7.)+.8*pow(.5+.5*cos(a*sg-t*1.35+3.1416),12.);
    k*=1.+e1*(tour*1.5-.18+.9*uElan)*(1.-net);vec3 w=uTeinte.rgb;if(uTeinte.a<.5){vec3 z=textureLod(uT,vec2(c.x+c.z*.75,1.-c.y-c.w*.66),4.4).rgb;w=z/max(z.r,max(z.g,z.b));w=w*w;}
    float libre=1.-.85*smoothstep(.1,.5,sujet),R=1.+uDepuis*1.6,nz=nappe(vec2(a*.4775,uDepuis*.2)).b;
    aj+=w*(exp(-abs(r-R)*26.)*.55+exp(-abs(r-R)*7.)*.12)*exp(-uDepuis*2.6)*(.3+1.2*nz)*libre*smoothstep(0.,.06,uDepuis);
    aj+=w*exp(-abs(r-(1.35-.4*uElan))*22.)*uElan*(1.-uElan)*1.3*libre*nz;
    aj+=w*exp(-abs(r-1.)*12.)*(.05+.12*tour)*libre;}
  for(int i=0;i<${MAX.arcs};i++){vec4 c=uArc[i];if(c.x+c.z<=0.)break;float e=eclairs(q,c,t,float(i));aj+=(uFoudre*.8+.2)*e*(.42+.35*step(.6,nappe(vec2(t*.4,float(i)*.21)).r)+1.7*coup);}
  // regards
  float ry=re.b;vec2 cz=floor(u*vec2(16.,9.));float ouv=sujet<.05?smoothstep(-.96,-.86,sin(t*.8+h2(cz)*40.)):1.;
  k=mix(k*(1.-.8*ry*(1.-ouv)),k,ouv);aj+=vec3(1.,.10,.03)*(ry*(.45+.35*sin(t*2.2+cz.x))+textureLod(uR,vec2(p.x,1.-p.y),2.6).b*(.55+.35*sin(t*2.2+cz.x)+.8*uElan))*ouv;
  // le temps qu'il fait : braises, pluie, feuilles
  if(uTemps.x>0.)for(int i=0;i<3;i++){float g=float(i),N=7.+6.*g;vec2 z=q*N+vec2(sin(t*.7+q.y*5.+g)*.45-t*.35,t*(1.1+.5*g)),id=floor(z);float al=h2(id+g*31.);z=fract(z)-.5-(vec2(fract(al*17.3),fract(al*41.7))-.5)*.7;
    aj+=mix(uCouleur,vec3(1.,.5,.14),.65)*(smoothstep(.055,.0,length(z))+.22*smoothstep(.2,.0,length(z)))*step(.86-.05*coup,al)*(.5+.5*sin(t*(2.5+al*5.)+al*40.))*uTemps.x*(1.-ui);}
  if(uTemps.y>0.)for(int i=0;i<3;i++){float g=float(i),N=34.-9.*g;vec2 z=vec2(q.x*N+q.y*N*.11,q.y*(2.2-.45*g)-t*(3.6+.7*g));float c=floor(z.x);z.y+=h1(c+g*17.)*9.;float al=h2(vec2(c,floor(z.y))+g);vec2 f=fract(z);
    aj+=vec3(.55,.68,.92)*smoothstep(.09+.03*g,.0,abs(f.x-.5-(al-.5)*.6))*smoothstep(.0,.3,f.y)*smoothstep(.62,.3,f.y)*step(.42,al)*(.10+.05*g+.25*lu+.35*coup*lu)*uTemps.y*(1.-ui);}
  if(uTemps.y<0.)for(int i=0;i<3;i++){float g=float(i),N=6.+7.*g;vec2 z=q*N+vec2(sin(t*.5+q.y*3.+g*2.)*.4-t*(.22+.12*g),-t*(.62+.42*g)),id=floor(z);float al=h2(id+g*23.+5.);z=fract(z)-.5-(vec2(fract(al*17.3),fract(al*41.7))-.5)*.6; // neige : trois distances, la plus proche est floue
    aj+=vec3(.78,.85,1.)*smoothstep(.13-.02*g,.0,length(z))*step(.5,al)*(.28+.16*g)*(.55+.9*lu)*-uTemps.y*(1.-ui);}
  if(uTemps.z>0.)for(int i=0;i<2;i++){float g=float(i),N=4.6-1.7*g;vec2 z=q*N+vec2(t*(.42+.16*g)+sin(t*.8+q.y*4.+g*2.)*.22,-t*(.52+.2*g)),id=floor(z);float al=h2(id+g*13.+3.);z=fract(z)-.5-(vec2(fract(al*17.3),fract(al*41.7))-.5)*.6;
    float an=al*20.+t*(1.2+al*2.),co=cos(an),si=sin(an);z=vec2(z.x*co-z.y*si,z.x*si+z.y*co);z.y/=.35+.65*abs(sin(t*1.7+al*30.));float f=smoothstep(.0,.012,.055*(1.-pow(abs(z.x)/.115,2.))-abs(z.y))*step(.80,al)*(1.-ui);
    vec3 cf=uFeuille;k=mix(k,cf*(.16+1.7*lu+.7*coup*lueur((u-uCible)*A,3.))*(1.-.35*smoothstep(.006,.0,abs(z.y))),f*uTemps.z*.92);}
  k+=aj*(1.-clamp(k,0.,1.)*.78)*(1.-.9*net*(1.-uPanneau))+sel*(1.-clamp(k,0.,1.)*.78);
  // barres de vie : la perte apparaît en clair, puis se vide
  for(int i=0;i<${MAX.vie};i++){vec4 v=uVie[i];if(v.y<=0.)break;float l=mix(v.y,v.x,smoothstep(.55,1.25,uTrait)),y=1.-smoothstep(.85,1.,abs(u.y-v.z)/v.w),dedans=step(v.x,u.x)*step(u.x,l)*y,texte=smoothstep(.42,.66,min(brut.r,min(brut.g,brut.b)));
    k=mix(k,mix(vec3(1.,.66,.26),vec3(.98,.42,.10),smoothstep(.1,.7,uTrait)),dedans*(1.-texte)*step(.001,uTrait)*(1.-smoothstep(1.2,1.25,uTrait)));}
  k*=1.+ui*choc*.55;if(uDegats.z>0.){vec2 e=abs(u-(uDegats.xy+uDegats.zw)*.5)/((uDegats.zw-uDegats.xy)*.5);k*=1.+(1.-smoothstep(1.,1.4,max(e.x,e.y)))*coup*.8;}
  k+=uCouleur*choc*.07;
  k*=1.-smoothstep(.0,.20,loin)*.9;
  vec2 vg=s-.5;k*=1.-dot(vg,vg)*.42;
  // la coupe : le trait file, l'image se fige, s'ouvre, ses bords brûlent
  if(uRole>.5){float d=abs(dot(P-uCoupe.xy,n)),h=dot(P-uCoupe.xy,tg);
    if(uRole>1.5){float L=length(S)*.62,f=mix(-L,L,uFil),av=smoothstep(.02,-.02,h-f),b=bord;
      k=mix(k,vec3(dot(k,vec3(.3,.55,.15)))*.62,av*.7);k+=(vec3(1.,.98,.92)*(exp(-b*620.)*2.2)+uCouleur*(exp(-b*70.)*.9+exp(-b*11.)*.28))*av*(1.-.55*uPerte);
      k+=(vec3(1.,.97,.9)*exp(-dot(vec2(h-f,b*3.),vec2(h-f,b*3.))*900.)*2.+uCouleur*exp(-abs(h-f)*14.-b*60.))*step(uPerte,.001);}
    else k+=uCouleur*exp(-d*3.2)*(1.-uPerte)*.55+vec3(1.,.95,.88)*exp(-d*26.)*(1.-uPerte)*.5;}
  k+=(h2(gl_FragCoord.xy+fract(t)*61.)-.5)*.012;
  sortie=vec4(k,1.);}`;
