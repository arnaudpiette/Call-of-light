export const bruit = /* glsl */`
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float bruit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
#ifndef LEGER
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*bruit(p);p=p*2.03+7.1;a*=.5;}return s;}
#endif
`;

// L'énergie vivante, commune au film et aux captures. Chaque image a sa carte « -e » :
// rouge = cœur brûlant, vert et bleu = sens dans lequel l'énergie s'écoule. Le bruit vient d'une petite image répétée : un seul accès par nappe.
export const vie = /* glsl */`
uniform sampler2D uBruit;uniform float uPx;
// La finesse de chaque image est toujours calculée ici, jamais devinée par la carte graphique :
// au bord d'une image, celle d'un iPhone se trompe et laisse une ligne d'un pixel. part = fraction de l'image visible sur la hauteur de l'écran.
float niveau(sampler2D t,float part){return max(0.,log2(part*float(textureSize(t,0).y)/uPx)-.25);}
vec3 nappe(vec2 p){return textureLod(uBruit,p,0.).rgb;}
#ifdef LEGER
float fbm(vec2 p){return nappe(p*.11).r*.94;} // une lecture au lieu de seize calculs
#endif
// brume : deux nappes qui glissent l'une sur l'autre
float brume(vec2 q,float t){vec2 a=nappe(q*vec2(.30,.52)+vec2(-t*.016,t*.004)).rg;float b=nappe(q*vec2(.55,.86)+vec2(t*.024,-t*.006)+a*.16).b;return smoothstep(.40,.86,a.r*.55+b*.55);}
// t image, e carte, u position (0–1, origine en haut), k couleur de départ, F force, lo finesse (voir niveau), teinte.a = 1 si la couleur est imposée, 2 pour des éclairs plus fins
#ifdef LEGER
// version des téléphones modestes : la matière coule et déborde toujours, en trois fois moins de lectures
vec3 vif(sampler2D t,sampler2D e,vec2 u,float asp,vec3 k,float F,vec4 teinte,float T,float lo){
  if(F<=.001||u.x<0.||u.x>1.||u.y<0.||u.y>1.)return k;
  vec2 v=vec2(u.x,1.-u.y);float e2=textureLod(e,v,3.7).r;if(e2<.008)return k;
  vec3 m=textureLod(e,v,1.).rgb;vec2 fl=(m.gb-.5)*2.,q=u*vec2(asp,1.),ia=vec2(1./asp,1.);vec3 n=nappe(q*.9+vec2(T*.02,-T*.03));
  float ph=T*.62+n.r*1.6,a=fract(ph),pa=1.-abs(2.*a-1.),b=fract(ph+.5);vec2 ua=u-fl*.034*(a-.5)*ia,ub=u-fl*.034*(b-.5)*ia;
  if(m.r>.03){vec3 c=textureLod(t,vec2(ua.x,1.-ua.y),lo).rgb*pa+textureLod(t,vec2(ub.x,1.-ub.y),lo).rgb*(1.-pa);k=mix(k,max(c*1.04,k*.55),smoothstep(.04,.42,m.r)*min(F,1.));}
  vec3 w=teinte.rgb;if(teinte.a<.5){vec3 z=textureLod(t,v,4.).rgb;float mx=max(z.r,max(z.g,z.b))+.001,mn=min(z.r,min(z.g,z.b));w=(z-mn*.82)/(mx-mn*.82);w=w*w*.85+w*.15;}
  float respire=.72+.20*sin(T*1.25+n.g*7.)+.16*sin(T*2.9+n.b*11.),o=smoothstep(.2,1.,sin(dot(q,fl)*16.-T*3.2+n.b*9.));
  k*=1.+m.r*F*(o*.75-.16+.08*respire);
  float r=abs(nappe(q*.92*(teinte.a>1.5?1.75:1.)+(n.gb-.5)*.3-fl*a*.10+floor(ph)*vec2(.37,.19)).r-.5),fil=exp(-r*80.)*pa*1.5;
  vec3 aj=w*m.r*o*F*.16+(w*(fil*1.25+exp(-r*24.)*pa*.2)+.5*fil*fil)*smoothstep(.015,.34,e2)*(1.-.62*smoothstep(.35,.9,m.r))*min(F,1.5)*respire+w*e2*F*respire*.34*(1.-.75*e2);
  return k+aj*(1.-clamp(k,0.,1.)*.82);}
#else
vec3 vif(sampler2D t,sampler2D e,vec2 u,float asp,vec3 k,float F,vec4 teinte,float T,float lo){
  if(F<=.001||u.x<0.||u.x>1.||u.y<0.||u.y>1.)return k;
  vec2 v=vec2(u.x,1.-u.y);float e3=textureLod(e,v,5.2).r;if(e3<.004)return k;
  float e1=textureLod(e,v,2.).r,e2=textureLod(e,v,3.7).r;vec3 m=textureLod(e,v,0.).rgb;vec2 fl=(textureLod(e,v,2.).gb-.5)*2.,q=u*vec2(asp,1.),ia=vec2(1./asp,1.);
  vec3 n0=nappe(q*1.35+vec2(T*.021,-T*.034)),n1=nappe(q*.8+.31);
  // deux copies qui se relaient : la matière coule sans jamais sauter
  float ph=T*.62+n1.r*1.6,a=fract(ph),b=fract(ph+.5),pa=1.-abs(2.*a-1.),pb=1.-pa;vec2 tr=(n0.rg-.5)*.012;
  vec2 ua=u-(fl*.034*(a-.5)+tr)*ia,ub=u-(fl*.034*(b-.5)-tr*.6)*ia;
  vec3 c=textureLod(t,vec2(ua.x,1.-ua.y),lo).rgb*pa+textureLod(t,vec2(ub.x,1.-ub.y),lo).rgb*pb;
  k=mix(k,max(c*1.04,k*.55),smoothstep(.04,.42,e1)*min(F,1.));vec3 aj=vec3(0.);
  // couleur de l'énergie, prise dans l'image
  vec3 w=teinte.rgb;if(teinte.a<.5){vec3 z=textureLod(t,v,5.).rgb+textureLod(t,v,3.).rgb;float mx=max(z.r,max(z.g,z.b))+.001,mn=min(z.r,min(z.g,z.b));w=(z-mn*.82)/(mx-mn*.82);w=w*w*.85+w*.15;}
  float respire=.72+.20*sin(T*1.25+n1.g*7.)+.16*sin(T*2.9+n1.b*11.);
  // des impulsions courent le long des veines
  float o=nappe(vec2(dot(q,fl)*.95-T*.26,dot(q,vec2(-fl.y,fl.x))*.5+.2)).g;o=smoothstep(.46,.78,o);
  k*=1.+m.r*F*(o*.75-.16+.08*respire);aj+=w*m.r*o*F*.16;
  // l'énergie déborde : filaments qui naissent sur la veine, s'écartent et meurent
  float champ=smoothstep(.015,.34,e2)*(1.-.62*smoothstep(.35,.9,m.r)),fil=0.,vf=0.;vec2 wq=(nappe(q*.62+vec2(T*.013,T*.02)).gb-.5)*.42;
  float fin=teinte.a>1.5?1.75:1.;float ia1=floor(ph),ib1=floor(ph+.5);
  float ra=abs(nappe(q*.92*fin+wq-fl*a*.10+vec2(ia1*.37,ia1*.19)).r-.5),rb=abs(nappe(q*.92*fin+wq-fl*b*.10+vec2(ib1*.37+.5,ib1*.19)).b-.5);
  fil=exp(-ra*95.)*pa+exp(-rb*95.)*pb;vf=exp(-ra*26.)*pa+exp(-rb*26.)*pb;
  aj+=(w*(fil*1.25+vf*(fin>1.?.06:.20))+vec3(1.,.95,.9)*fil*fil*(fin>1.?.22:.55))*champ*min(F,1.5)*respire;
  // vagues de lumière qui se détachent du contour et grandissent
  float loin=-log(e3*.6+e2*.4+.004),vg=fract(loin*.42-T*.30+n0.b*.55),va=exp(-pow((vg-.5)*5.2,2.));
  aj+=w*(e3*.42+e2*.16)*F*respire*(.22+va*.9)*(1.-.75*e2);
  // braises emportées
  vec2 g=q*vec2(26.,22.)+vec2(sin(T*.7+q.y*9.)*.5,T*2.1),id=floor(g);float al=h2(id);vec2 z=fract(g)-.5-(vec2(fract(al*17.3),fract(al*41.7))-.5)*.7;
  aj+=(w*.7+.3)*smoothstep(.10,.0,length(z))*step(.80,al)*(.4+.6*sin(T*(3.+al*6.)+al*40.))*smoothstep(.01,.16,e3)*F*1.2;
  return k+aj*(1.-clamp(k,0.,1.)*.82);}
#endif
`;
