/**
 * Sao: mỗi sao một tấm vuông vẽ lặp (instancing). Lõi Gauss, quầng, và gai nhiễu xạ bốn cánh của sao sáng (bóng giá đỡ
 * gương phụ trong kính phản xạ). Cường độ ∝ f^0,38 để sao sáng và sao mờ cách nhau đủ mà sao mờ không mất.
 * Lấp lánh và mờ dần gần chân trời CHỈ có khi có khí quyển (`uKhi`).
 */
export const VS_SAO = `#version 300 es
precision highp float;
layout(location=0) in vec3 aHuong; layout(location=1) in vec4 aMau; layout(location=2) in float aHat;
uniform mat3 uV,uT2W; uniform mat4 uP; uniform vec2 uMan;
uniform float uDpr,uT,uLim,uKhi,uLap;
out vec2 vP; out vec3 vC; out vec4 vA; out vec2 vB;
void main(){
 vec3 w=uT2W*aHuong; float alt=asin(clamp(w.y,-1.,1.));
 vec3 v=uV*aHuong;
 if(v.z>-1e-3){ gl_Position=vec4(3.,3.,3.,1.); return; }
 vec4 c=uP*vec4(v,1.); vec2 px=c.xy/c.w*uMan*.5;
 float mag=aMau.a+.20*min(uKhi*(1./max(sin(max(alt,.03)),.03)-1.),8.);
 float f=pow(10.,-.4*(mag-1.));
 float hien=1.-smoothstep(uLim-.7,uLim+.15,mag);
 float tw=uLap*uKhi*clamp(f*3.,0.,1.)*(.35+.65*(1.-clamp(alt/1.1,0.,1.)));
 float nh=sin(uT*(7.+aHat*9.)+aHat*60.)*sin(uT*(3.1+aHat*5.)+aHat*17.);
 float I=min(pow(f,.38)*2.2,2.8)*hien*(1.+tw*.5*nh);
 float sig=(.55+.75*pow(min(f,8.),.22))*uDpr;
 float hR=(2.2+9.*sqrt(min(f,4.)))*uDpr, hI=.085*pow(min(f,6.),.7)*hien;
 float gL=f>.45 ? (9.+15.*sqrt(min(f,5.)))*uDpr : 0.;
 float gI=f>.45 ? .55*min(f-.3,2.5)*hien : 0.;
 if(I<.004 && hI<.002){ gl_Position=vec4(3.,3.,3.,1.); return; }
 float R=max(max(3.3*sig,hI>.003 ? hR*2.6 : 0.),gL)+1.;
 vec2 q=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.);
 vP=q*R; gl_Position=vec4((px+q*R)/(uMan*.5),0.,1.);
 vec3 m=aMau.rgb;
 vC=mix(m,m*vec3(1.+.35*nh,1.,1.-.35*nh),tw*.6);
 vA=vec4(I,sig,hI,hR); vB=vec2(gI,gL);
}`;

export const FS_SAO = `#version 300 es
precision highp float; in vec2 vP; in vec3 vC; in vec4 vA; in vec2 vB; out vec4 o;
uniform float uDpr;
void main(){
 float I=vA.x, sig=vA.y, hI=vA.z, hR=vA.w, gI=vB.x, gL=vB.y;
 float d=length(vP);
 float tam=I*exp(-d*d/(2.*sig*sig));
 float a=tam+hI*exp(-d/(hR*.45));
 if(gL>0.){ vec2 p=abs(vP); float w2=.30*uDpr*uDpr;
  a+=gI*(exp(-p.y*p.y/w2)*pow(max(0.,1.-p.x/gL),3.)+exp(-p.x*p.x/w2)*pow(max(0.,1.-p.y/gL),3.)); }
 // Lõi cháy trắng, màu nằm ở quầng, như ảnh chụp thật.
 o=vec4(mix(vC,vec3(1.),clamp(tam*.55,0.,.85))*a,0.);
}`;
