// Les scènes de jeu pour les téléphones modestes. Mêmes repères que jeu-nuanceur.js, mais le calcul lourd (corps, brume, lumière des coups) se fait
// aux nœuds d'une grille au lieu de chaque pixel, et les étincelles, braises, feuilles et gouttes sont de petits points posés par-dessus.
import { bruit, vie } from './glsl.js';
import { MAX, BOUGE, VOLEE } from './jeu-nuanceur.js';

export const COLONNES = 26, LIGNES = 34, SOMMETS = COLONNES * LIGNES * 6, POINTS = 112;
const tete = '#version 300 es\n#define LEGER\n#define texture2D texture\nprecision highp float;precision highp int;\n';
const communs = `uniform sampler2D uT,uE,uR,uH;uniform float uT0,uDepuis,uElan,uForce,uBrume,uGraine,uEau;uniform vec3 uTon,uTemps,uCouleur;uniform vec4 uTeinte,uCadre,uHeros;uniform vec2 uCam,uCible;
uniform vec3 uImpact[${MAX.impacts}];uniform float uCalme,uPanneau,uMarche;uniform vec4 uMarteau,uCoupe;uniform float uRole,uEcran,uTrait,uPerte,uFil,uCote,uLeve;
const float ASP=16./9.;const vec2 A=vec2(ASP,1.);`;
const passage = (s) => `${s} vec2 vU,vI,vP,vQ,vB;${s} vec3 vLum,vCour;${s} vec4 vD;`; // vU écran, vI image, vP image déplacée, vQ repère de la coupe ; vD : bord de coupe, vacillement, sujet, décor

export const SOMMET_L = `${tete}${communs}
uniform vec4 uVoile[${MAX.voiles}];uniform vec2 uVoileF[${MAX.voiles}];uniform vec4 uMonstre[${MAX.monstres}];uniform float uMonstreF[${MAX.monstres}];uniform vec4 uUi[${MAX.ui}];uniform vec3 uEtoile,uFlotte;uniform vec2 uFlotteF;uniform vec4 uDegats,uSec[${MAX.sec}];uniform vec4 uCourant[${MAX.courants}];uniform float uCourantL[${MAX.courants}];
${passage('out')}
${bruit}${vie}${BOUGE}
void main(){
  int c=gl_VertexID/6,v=gl_VertexID%6;vec2 g=vec2(float(c%${COLONNES}),float(c/${COLONNES}))+vec2(v==1||v==2||v==4?1.:0.,v==2||v==4||v==5?1.:0.);vU=g/vec2(${COLONNES}.,${LIGNES}.);if(uRole>1.5)vU=vU*1.5-.25; // une moitié qui glisse ne doit pas montrer son bord
  vec2 S=vec2(uEcran,1.),Q=(vU-.5)*S,P=Q,n=uCoupe.zw,tg=vec2(-n.y,n.x);vD=vec4(9.,1.,0.,0.);
  if(uRole>1.5){vD.x=dot(Q-uCoupe.xy,n)*uCote;float a=-.10*uPerte*uCote,co=cos(a),si=sin(a);P=vec2(Q.x*co+Q.y*si,Q.y*co-Q.x*si)+(n*1.35+tg*.28)*uPerte*uCote;} // chaque moitié est un morceau de grille qui glisse
  vQ=P;gl_Position=vec4(P.x*2./uEcran,-P.y*2.,0.,1.);
  vec2 u=uCadre.xy+vU*uCadre.zw,pd=u;vI=u;float t=uT0,ui=cadreUi(u).x,sujet;
  if(uDegats.z>0.){vec2 m=(uDegats.xy+uDegats.zw)*.5,e=abs(u-m)/((uDegats.zw-uDegats.xy)*.5);float k=1.-smoothstep(1.,1.9,max(e.x,e.y));pd=mix(u,m+(u-m)/(1.+.32*exp(-uDepuis*5.)*cos(uDepuis*13.)),k);}
  float prof=textureLod(uR,vec2(u.x,1.-u.y),2.).r;vP=pd+uCam*(prof-.35)-bouge(pd,sujet)*(1.-ui);vec2 q=u*A;
  if(uEau>0.){float w=uEau*(1.-sujet)*(1.-ui)*smoothstep(.12,.3,u.y)*(1.-smoothstep(.62,.8,prof));for(int i=0;i<${MAX.sec};i++){vec4 m=uSec[i];if(m.z<=0.)break;w*=smoothstep(.9,1.15,length((u-m.xy)/m.zw));}vP+=(textureLod(uBruit,q*vec2(1.6,4.)+vec2(t*.03,-t*.05),1.).rg-.5)*vec2(.010,.004)*w;}
  vec3 flou=textureLod(uT,vec2(u.x,1.-u.y),5.).rgb;float lu=dot(flou,vec3(.3,.5,.2)),zone=(.35+.65*(1.-prof))*(1.-ui)*(1.-.55*sujet)*uBrume;
  vec2 b=vec2(brume(q*1.15,t*2.),brume(q*2.1+.37,t*3.2));vB=vec2((b.x-.5)*.7*zone,(b.x*.6+b.y*.4)*zone*(.10+1.35*lu));
  vec2 cel=u*vec2(7.,5.);vD.y=.80+.5*(nappe(vec2(t*.33,floor(cel.x)*.173+floor(cel.y)*.21)).r-.5)+.5*(nappe(vec2(t*1.1,floor(cel.x)*.071+floor(cel.y)*.5)).g-.5);vD.z=sujet;vD.w=1.-ui;
  float coup=exp(-uDepuis*3.2)*(1.-.62*uCalme*step(uMarteau.z,0.)),vac=.75+.5*(nappe(vec2(t*.6,.37)).r-.5);vLum=vec3(1.+ui*exp(-uDepuis*9.)*(1.-uCalme)*.55);
  for(int i=0;i<${MAX.impacts};i++){vec3 m=uImpact[i];if(m.z<=0.)break;vec2 d=(u-m.xy)*A;vec3 w=uTeinte.rgb;if(uTeinte.a<.5){vec3 z=textureLod(uT,vec2(m.x,1.-m.y),4.6).rgb;w=z/max(z.r,max(z.g,z.b));w=w*w;}vLum*=1.+w*exp(-dot(d,d)*9.)*(.16*vac+1.05*coup+.3*uElan)*m.z*(1.-ui);}
  vCour=vec3(0.);for(int i=0;i<${MAX.courants};i++){float l=uCourantL[i];if(l<=0.)break;vec2 a=uCourant[i].xy*A,e=uCourant[i].zw*A-a;float h=clamp(dot(q-a,e)/dot(e,e),0.,1.),m=1.-smoothstep(.55,1.,length(q-a-e*h)/l);vCour.xy+=normalize(e)*m;vCour.z=max(vCour.z,m*(1.-ui));}
  if(vCour.z>0.)for(int i=0;i<${MAX.sec};i++){vec4 m=uSec[i];if(m.z<=0.)break;vCour.z*=smoothstep(.85,1.15,length((u-m.xy)/m.zw));}
}`;

export const FRAGMENT_L = `${tete}${communs}
uniform vec4 uVie[${MAX.vie}],uArc[${MAX.arcs}],uCercle[${MAX.cercles}],uChoix[${MAX.choix}],uPente[${MAX.choix}];uniform vec3 uChoixC[${MAX.choix}],uFoudre;uniform float uTorrent;
${passage('in')}out vec4 sortie;
${bruit}${vie}
${VOLEE}vec3 image(vec2 p){return texture(uT,vec2(p.x,1.-p.y)).rgb;}
void main(){
  if(vD.x<0.)discard;
  vec2 u=vI,p=uPanneau>.5?clamp(vP,0.,1.):1.-abs(1.-abs(vP)),v=vec2(p.x,1.-p.y),q=u*A;float t=uT0;
  vec3 k=image(p);if(uVol.z>0.)k=voler(p,k,0.);vec3 brut=k,re=texture(uR,v).rgb;
  float coup=exp(-uDepuis*3.2)*(1.-.62*uCalme*step(uMarteau.z,0.)),choc=exp(-uDepuis*9.)*(1.-uCalme);
  if(vCour.z>.01){float w=vCour.z*smoothstep(.02,.09,k.b-k.r);vec2 d=normalize(vCour.xy+1e-5)/A*.034*uTorrent;float ph=t*.85*uTorrent+nappe(q*.9).r*1.5,a=fract(ph),b=fract(ph+.5);
    k=mix(k,(image(p+d*(.5-a))*(1.-abs(2.*a-1.))+image(p+d*(.5-b))*abs(2.*a-1.))*1.08,w);}
  k*=1.+vB.x;k+=(uTon*.55+k*.6)*vB.y*(1.-k);
  k*=1.+re.g*(vD.y-.55)*.9;vec3 aj=vec3(1.,.55,.18)*textureLod(uR,vec2(u.x,1.-u.y),4.).g*(vD.y-.25);
  k*=vLum;
  for(int i=0;i<${MAX.impacts};i++){vec3 m=uImpact[i];if(m.z<=0.)break;vec2 d=(u-m.xy)*A;float r2=dot(d,d);if(r2>.16)continue;float r=sqrt(r2);vec3 w=uTeinte.rgb;if(uTeinte.a<.5){vec3 z=textureLod(uT,vec2(m.x,1.-m.y),4.6).rgb;w=z/max(z.r,max(z.g,z.b));w=w*w;}
    aj+=(w*exp(-r2*520.)*(.24+.85*coup)+vec3(1.,.97,.9)*exp(-r2*3800.)*(.26+1.1*coup)+w*exp(-abs(r-uDepuis*.62)*50.-uDepuis*4.2)*.8)*m.z;}
  // la sélection passe d'un choix à l'autre
  float actif=0.;vec3 sel=vec3(0.);if(uChoix[0].z>0.){float c=t*.42,f=fract(c),a=smoothstep(0.,.10,f)*smoothstep(1.,.86,f);int j=int(mod(c,uChoix[4].z>0.?5.:4.));vec4 r=uChoix[j],pe=uPente[j];float qx=clamp((u.x-r.x)/(r.z-r.x),0.,1.);r.y=mix(pe.x,pe.y,qx);r.w=mix(pe.z,pe.w,qx);vec2 e=(abs(u-(r.xy+r.zw)*.5)-(r.zw-r.xy)*.5)*A;float d=length(max(e,0.))+min(max(e.x,e.y),0.);
    actif=a*step(d,0.);k*=1.+.28*actif;sel=uChoixC[j]*a*(exp(-abs(d)*380.)*(.6+.4*sin((u.x-r.x)*9.-f*13.))+exp(-abs(d)*60.)*.16*step(0.,d)+.06*step(d,0.));}
  vec3 eclaire=(k+.03)/(brut+.03);
  k=vif(uT,uE,p,ASP,k,uForce*(.85+.25*uElan+.55*coup)*mix(1.,vD.w,1.-uPanneau)*(1.+1.1*actif),uTeinte,t,0.);
  if(uLeve>.002){vec2 z=(p-uMarteau.xy)/(uMarteau.zw-uMarteau.xy);if(z.x>0.&&z.x<1.&&z.y>0.&&z.y<1.){
    vec2 s1=p;for(int i=0;i<2;i++)s1=p+uLeve*vec2(.0022,.0235)*smoothstep(.466,.512,s1.y);vec2 y=(s1-uMarteau.xy)/(uMarteau.zw-uMarteau.xy);
    float la=textureLod(uH,vec2(.5+z.x*.5,1.-z.y),0.).r,ici=y.y<1.?textureLod(uH,vec2(.5+clamp(y.x,.01,.99)*.5,1.-y.y),0.).r:0.;vec3 fond=textureLod(uH,vec2(clamp(z.x,.01,.99)*.5,1.-z.y),0.).rgb;
    float bord=smoothstep(.02,.22,textureLod(uH,vec2(.5+clamp(z.x,.04,.96)*.5,1.-z.y),4.).r)*step(la,.9);k=mix(k,brut*eclaire,bord*smoothstep(.0,.35,uLeve));
    k=mix(k,fond*eclaire,smoothstep(.0,.25,la)*smoothstep(.0,.08,uLeve));k=mix(k,textureLod(uT,vec2(s1.x,1.-s1.y),0.).rgb*eclaire,ici*smoothstep(.0,.08,uLeve));}}
  for(int i=0;i<${MAX.cercles};i++){vec4 c=uCercle[i];if(c.z<=0.)break;vec2 g=(u-c.xy)/c.zw;float r2=dot(g,g);if(r2>4.)continue;float r=sqrt(r2),cs=cos(atan(g.y,g.x)*(i==0?1.:-1.)-t*1.35),tour=pow(.5+.5*cs,7.);vec3 w=uTeinte.a<.5?uCouleur:uTeinte.rgb;
    k*=1.+textureLod(uE,v,1.).r*smoothstep(1.35,1.1,r)*smoothstep(.45,.6,r)*(tour*1.5-.18+.9*uElan);aj+=w*(exp(-abs(r-1.-uDepuis*1.6)*14.-uDepuis*2.6)*.4+exp(-abs(r-1.)*12.)*(.05+.12*tour))*(1.-.85*vD.z);}
  for(int i=0;i<${MAX.arcs};i++){vec4 c=uArc[i];if(c.x+c.z<=0.)break;vec2 a=c.xy*A,b=c.zw*A-a;float L=length(b);b/=L;vec2 x=q-a;float h=dot(x,b)/L,n=dot(x,vec2(-b.y,b.x));if(h<0.||h>1.||abs(n)>.10)continue;
    float tc=t*11.+float(i)*3.7,id=floor(tc);vec2 z=nappe(vec2(h*L*1.6+id*.37,id*.61)).rg-.5;float d=abs(n-(z.x*.13+z.y*.03)*smoothstep(0.,.12,h)*smoothstep(1.,.88,h));aj+=(uFoudre*.8+.2)*(exp(-d*500.)*1.5+exp(-d*110.)*.3)*(1.-fract(tc))*(.6+1.7*coup)*vD.w;}
  aj+=vec3(1.,.10,.03)*re.b*(.75+.35*sin(t*2.2+floor(u.x*16.))+.8*uElan);
  k+=(aj*mix(1.,.1+.9*vD.w,1.-uPanneau)+sel)*(1.-clamp(k,0.,1.)*.78);
  for(int i=0;i<${MAX.vie};i++){vec4 b=uVie[i];if(b.y<=0.)break;if(u.x<b.x||u.x>b.y||abs(u.y-b.z)>b.w)continue;float l=mix(b.y,b.x,smoothstep(.55,1.25,uTrait));
    k=mix(k,mix(vec3(1.,.66,.26),vec3(.98,.42,.10),smoothstep(.1,.7,uTrait)),step(u.x,l)*(1.-smoothstep(.42,.66,min(brut.r,min(brut.g,brut.b))))*step(.001,uTrait)*(1.-smoothstep(1.2,1.25,uTrait)));}
  k+=uCouleur*choc*.07;vec2 hors=max(max(-u,u-1.),0.)*A,vg=vU-.5;k*=(1.-smoothstep(.0,.20,length(hors))*.9)*(1.-dot(vg,vg)*.42);
  if(uRole>.5){vec2 n=uCoupe.zw,tg=vec2(-n.y,n.x),P=vQ-uCoupe.xy;float d=abs(dot(P,n)),h=dot(P,tg);
    if(uRole>1.5){float L=length(vec2(uEcran,1.))*.62,f=mix(-L,L,uFil),av=smoothstep(.02,-.02,h-f),b=vD.x;
      k=mix(k,vec3(dot(k,vec3(.3,.55,.15)))*.62,av*.7);k+=(vec3(1.,.98,.92)*exp(-b*420.)*2.+uCouleur*(exp(-b*70.)*.9+exp(-b*11.)*.28))*av*(1.-.55*uPerte);
      k+=uCouleur*exp(-abs(h-f)*14.-b*60.)*2.*step(uPerte,.001);}
    else k+=(uCouleur*exp(-d*3.2)*.55+vec3(1.,.95,.88)*exp(-d*26.)*.5)*(1.-uPerte);}
  sortie=vec4(k,1.);}`;

// points : 0-39 étincelles des coups, 40-63 braises, 64-79 feuilles et pétales, 80-111 pluie, ou neige si sa force est négative
export const SOMMET_P = `${tete}uniform sampler2D uT;uniform float uT0,uDepuis,uGraine,uCalme,uEcran,uPx,uVoir;uniform vec4 uCadre,uTeinte,uMarteau;uniform vec3 uTemps,uCouleur,uFeuille,uImpact[${MAX.impacts}];
out vec4 vC;flat out vec2 vG;
${bruit}
void main(){
  float f=float(gl_VertexID),t=uT0,taille=0.;vec2 s=vec2(-9.);vC=vec4(0.);vG=vec2(0.);
  if(f<40.){int n=0;for(int i=0;i<${MAX.impacts};i++)if(uImpact[i].z>0.)n++;if(n>0){vec3 m=uImpact[gl_VertexID%n];float vie=.55+.5*h1(f+m.x*9.),c=t/vie+h1(f*3.1+m.y*7.),e=fract(c),al=h2(vec2(floor(c)+uGraine,f*1.7+m.x*31.)),an=al*6.283,coup=exp(-uDepuis*3.2)*(1.-.62*uCalme*step(uMarteau.z,0.)),v=(.05+.20*h1(al*91.))*(.55+1.1*coup)*m.z;
      vec2 x=vec2(cos(an),sin(an)*.8-.25)*v*(1.-exp(-e*2.6))*1.25+vec2(0.,.10*e*e);s=(m.xy+x*vec2(.5625,1.)-uCadre.xy)/uCadre.zw;taille=.016+.012*coup;
      vec3 w=uTeinte.rgb;if(uTeinte.a<.5){vec3 z=textureLod(uT,vec2(m.x,1.-m.y),4.6).rgb;w=z/max(z.r,max(z.g,z.b));w=w*w;}
      vC=vec4(mix(w,vec3(1.,.95,.85),.45)*(1.-e)*(.55+1.4*coup)*step(h1(al*13.),.45+.7*coup),0.);}}
  else if(f<64.){if(uTemps.x>0.){float c=t*(.09+.10*h1(f))+h1(f*7.3),e=fract(c),a=h2(vec2(f,floor(c)));s=vec2(a+.05*sin(t*.9+f)-.08*e,1.05-1.15*e);taille=.008+.012*h1(f*3.);vC=vec4(mix(uCouleur,vec3(1.,.5,.14),.65)*uTemps.x*sin(e*3.14)*(.6+.4*sin(t*(3.+a*5.)+f)),0.);}}
  else if(f<80.){if(uTemps.z>0.){float c=t*(.07+.05*h1(f))+h1(f*5.1),e=fract(c),a=h2(vec2(f,floor(c)));s=vec2(1.15*a+.15-.35*e+.04*sin(t*.8+f),-.05+1.1*e);taille=.026+.024*h1(f*3.);vG=vec2(1.,a*20.+t*(1.2+a*2.));vC=vec4(uFeuille*(.75+.5*h1(f*9.)),uTemps.z*.9*step(.35,h1(f*2.7)));}}
  else if(uTemps.y>0.){float c=t*(1.5+.8*h1(f))+h1(f*5.7),a=h2(vec2(f,floor(c)));s=vec2(a*1.1-.02-.05*fract(c),-.06+1.12*fract(c));taille=.05+.05*h1(f);vG=vec2(2.,0.);vC=vec4(vec3(.55,.68,.92)*.34*uTemps.y,0.);}
  else if(uTemps.y<0.){float c=t*(.08+.08*h1(f))+h1(f*5.7),e=fract(c),a=h2(vec2(f,floor(c)));s=vec2(1.15*a+.1-.2*e+.03*sin(t*.9+f),-.04+1.08*e);taille=.010+.014*h1(f*3.);vC=vec4(vec3(.78,.85,1.)*(.35+.4*h1(f*9.))*-uTemps.y,0.);}
  vC*=uVoir;gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);gl_PointSize=max(1.5,taille*uPx);}`;
export const FRAGMENT_P = `${tete}in vec4 vC;flat in vec2 vG;out vec4 sortie;
void main(){vec2 z=gl_PointCoord-.5;float f;
  if(vG.x<.5){float r=length(z);f=smoothstep(.5,.0,r);f*=f;}
  else if(vG.x<1.5){float c=cos(vG.y),s=sin(vG.y);z=vec2(z.x*c-z.y*s,z.x*s+z.y*c);z.y/=.35+.65*abs(sin(vG.y*1.3));f=smoothstep(.0,.05,.22*(1.-z.x*z.x/.23)-abs(z.y));}
  else f=smoothstep(.035,.0,abs(z.x+z.y*.11))*smoothstep(.5,.1,abs(z.y));
  sortie=vec4(vC.rgb*f*(vC.a>0.?vC.a:1.),vC.a*f);}`;
