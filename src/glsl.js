export const bruit = /* glsl */`
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float bruit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*bruit(p);p=p*2.03+7.1;a*=.5;}return s;}
`;

// Matière du bambou : nœuds, cire pâle sous le nœud, fibres verticales.
export const bambou = /* glsl */`
float entre(float graine){return 1.05+h1(graine+3.)*.75;}
vec3 matiere(float ang,float y,float graine){
  float s=entre(graine), yy=y/s+graine*7.3, f=fract(yy), id=floor(yy);
  float t=h1(id*3.1+graine*17.);
  vec3 c=mix(vec3(.085,.21,.12),vec3(.24,.36,.13),t*.55+h1(graine)*.45);
  float fib=bruit(vec2(ang*9.+graine*40.,y*1.1));
  float tache=fbm(vec2(ang*1.6+graine*9.,y*2.4));
  c*=.62+.5*fib*.55+.62*tache;
  c=mix(c,vec3(.45,.5,.27),smoothstep(.6,.86,tache)*.32);
  c=mix(c,vec3(.55,.66,.5),smoothstep(.86,.985,f)*.3);
  c*=1.-.72*(smoothstep(.0,.006,f)*(1.-smoothstep(.012,.03,f)));
  c=mix(c,vec3(.6,.68,.45),(smoothstep(.02,.034,f)*(1.-smoothstep(.04,.075,f)))*.5);
  return c;
}
float renfle(float y,float graine){
  float s=entre(graine), f=fract(y/s+graine*7.3); f=min(f,1.-f)*s;
  return 1.+.055*exp(-f*f/.0032);
}
`;
