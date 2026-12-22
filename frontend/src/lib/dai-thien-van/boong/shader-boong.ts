/**
 * Shader của Boong quan sát. Ba ảnh NUNG MỘT LẦN (trời, mặt hành tinh, vành) rồi mỗi khung chỉ tra ảnh: nhiễu nhiều
 * bậc tính sống đắt hơn một lần tra ảnh khoảng 12 lần, và điểm ảnh là chỗ nghẽn của máy yếu.
 * Vật tròn vẽ bằng tấm vuông rồi tính mặt cầu trong shader (viền luôn mượt, không cần lưới tam giác, không cần bộ đệm sâu).
 */
import { VS_TAM } from '../troi/shader-nen.ts';

export { VS_TAM };

const NHIEU = `
uniform highp sampler3D uNhieu;
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uNhieu,(i+f+.5)/64.).r;}
float fbm(vec3 p,int n){float s=0.,a=.5;for(int i=0;i<7;i++){if(i>=n)break;s+=a*n3(p);p=p*2.03+vec3(1.7,9.2,4.1);a*=.5;}return s;}
float rung(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)-.5;}`;

const huongTru = `
 vec2 uv=gl_FragCoord.xy/uKich;
 float lon=(uv.x-.5)*6.2831853, lat=(.5-uv.y)*3.14159265;
 vec3 d=vec3(sin(lon)*cos(lat),sin(lat),-cos(lon)*cos(lat));`;

/* Trời: ba tầng mây bụi, tầng nào cũng có mép sáng về phía mặt trời (lấy mật độ ở chỗ dịch về phía nguồn sáng rồi trừ),
   nên mây có khối như tranh thay vì một vệt khói. Màu đổi theo vùng: lam ngọc ở trái, hổ phách quanh mặt trời, tím hồng
   ở phải. Cùng khuôn đầu ra với bầu trời chung: màu đã khai căn, alpha là mặt nạ cho lớp chi tiết. */
export const FS_NUNG_TROI = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uKich; uniform vec3 uNangHuong,uN;
${NHIEU}
float may(vec3 q,vec3 w){return fbm(q+w*1.6,6);}
void main(){${huongTru}
 vec3 L=uNangHuong; float gN=acos(clamp(dot(d,L),-1.,1.));
 vec3 q=d*2.1; vec3 w=vec3(fbm(q+11.,4),fbm(q+23.,4),fbm(q+37.,4))-.5;
 float az=atan(d.x,-d.z);
 float trai=smoothstep(.15,-1.1,az), phai=smoothstep(-.1,1.1,az);
 vec3 c=mix(vec3(.007,.012,.034),vec3(.012,.018,.058),smoothstep(-.5,.7,d.y));
 // dải bụi chéo qua khung, dày ở giữa
 float b=dot(d,uN)+w.x*.34;
 float dai=exp(-b*b/.10);
 float matNa=0.;
 for(int k=0;k<3;k++){
  float fk=float(k); float ts=1.5+fk*1.5; vec3 qq=d*ts+fk*13.7+w*(1.1+.5*fk);
  float m=may(qq,w), m2=may(qq+(L-d)*.20,w);
  float day=smoothstep(.36+.04*fk,.66,m)*(.50+.72*dai);
  float mep=clamp((m-m2)*4.2+.30,0.,1.);
  vec3 xa=mix(vec3(.12,.20,.62),vec3(.46,.14,.52),phai); xa=mix(xa,vec3(.04,.50,.62),trai);
  xa=mix(xa,vec3(.62,.20,.46),smoothstep(.50,.72,m2)*.55);
  float gan=exp(-gN*gN/.085);
  vec3 mau=mix(xa,vec3(1.,.58,.32),clamp(gan*.95,0.,1.));
  float sang=(.10+.95*mep*mep)*(.42+1.1*gan+.40*dai);
  c=mix(c,c*.30,day*.55);
  c+=mau*sang*day*(2.1-.45*fk);
  matNa=max(matNa,day);
 }
 { // một thiên hà xoắn ốc nằm ngoài khung lúc đầu: phần thưởng cho người chịu nhìn quanh
  vec3 G=vec3(-.700,.292,-.651), ex=normalize(cross(G,vec3(.25,1.,0.))), ey=cross(ex,G); vec2 q2=vec2(dot(d-G,ex),dot(d-G,ey)/.46);
  float rr=length(q2)/.17, goc=atan(q2.y,q2.x); if(rr<2.6&&dot(d,G)>0.){
   float tay=pow(.5+.5*cos(2.*(goc-3.1*log(rr+.05))),1.7); float vun=.45+1.1*fbm(vec3(q2*34.,3.),5);
   vec3 mg=mix(vec3(1.,.80,.56),vec3(.36,.58,1.),smoothstep(.08,.75,rr));
   c+=mg*(exp(-rr*7.)*1.1+tay*exp(-rr*2.7)*vun*.55+exp(-rr*3.6)*.10); }
 }
 // làn bụi tối cắt ngang, và quầng ấm quanh mặt trời
 float gan2=1.-abs(2.*fbm(d*4.+w*2.4,5)-1.);
 c*=1.-.72*smoothstep(.68,.95,gan2)*dai;
 c+=vec3(1.,.50,.30)*exp(-gN*9.)*.16+vec3(.42,.16,.46)*exp(-gN*3.)*.05;
 o=vec4(sqrt(max(c,0.))+rung(gl_FragCoord.xy)/255.,matNa*.8);
}`;

/* Mặt hành tinh khí: các đai theo vĩ độ bị gió xoắn, vài cơn bão bầu dục. */
export const FS_NUNG_KHI = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uKich;
${NHIEU}
vec3 dai(float t){
 t=clamp(t,0.,1.); vec3 a=vec3(.20,.10,.13),b=vec3(.50,.24,.20),c=vec3(.86,.55,.36),e=vec3(.98,.82,.62),f=vec3(.60,.42,.46);
 return t<.25?mix(a,b,t/.25):t<.5?mix(b,c,(t-.25)/.25):t<.78?mix(c,e,(t-.5)/.28):mix(e,f,(t-.78)/.22); }
void main(){${huongTru}
 vec3 s=vec3(d.x*1.2,d.y*3.4,d.z*1.2);
 vec3 w=vec3(fbm(s*2.+3.,5),fbm(s*2.+17.,5),fbm(s*2.+31.,5))-.5;
 float v=lat;
 float bao=0.;
 for(int i=0;i<4;i++){ float fi=float(i); vec2 t=vec2(-2.2+fi*1.35,-.32+.27*sin(fi*2.3)); vec2 r=vec2(lon-t.x,(lat-t.y)*2.1); float g=dot(r,r)/(.030+.012*sin(fi*5.));
  float e=exp(-g); v+=e*.10*sin(atan(r.y,r.x)*2.+g*5.); bao+=e*.55; }
 float gon=.035*(fbm(vec3(d.x*5.,d.y*26.,d.z*5.)+w*3.2,5)-.5);
 float y=v+w.y*.085+gon;
 float t=.5+.22*sin(y*9.+.6)+.15*sin(y*21.+1.9)+.09*sin(y*43.)+.20*(fbm(vec3(d.x*3.,y*30.,d.z*3.)+w*2.,5)-.5);
 vec3 c=dai(t+bao*.32);
 c*=.80+.42*fbm(vec3(d.x*9.,y*44.,d.z*9.)+w*5.,5);
 c=mix(c,vec3(.30,.26,.36),smoothstep(.85,1.45,abs(lat))*.75);
 o=vec4(sqrt(c)+rung(gl_FragCoord.xy)/255.,1.);
}`;

/* Mỗi khung, sau trời và sao: hành tinh + vành + ánh mặt trời, trong MỘT lượt phủ khung. Vành trước và sau hành tinh được
   xếp đúng lớp vì cả hai cùng tính trên một tia. Đầu ra đã nhân alpha (ONE, ONE_MINUS_SRC_ALPHA). */
export const FS_HANH_TINH = `#version 300 es
precision highp float; in vec2 vNdc; out vec4 o;
uniform mat3 uCam; uniform vec2 uTan,uLech; uniform vec3 uO,uTam,uTruc,uNang,uRoi; uniform float uBk,uT,uPx; uniform vec2 uVanhR;
uniform sampler2D uKhi,uVanh,uChiTiet;
vec4 vanh(float r){ float x=(r-uVanhR.x)/(uVanhR.y-uVanhR.x); if(x<=0.||x>=1.) return vec4(0.); return texture(uVanh,vec2(x,.5)); }
void main(){
 vec3 v=normalize(uCam*vec3((vNdc-uLech)*uTan,-1.));
 vec3 oc=uO-uTam; float b=dot(oc,v), cc=dot(oc,oc);
 float dm2=cc-b*b, dm=sqrt(max(dm2,0.)); float px=uPx*sqrt(cc);
 float phu=(b<0.)?1.-smoothstep(uBk-px,uBk+px,dm):0.;
 vec3 X=normalize(cross(uTruc,vec3(0.,0.,1.))), Z=cross(X,uTruc);
 vec3 mau=vec3(0.); float a=0.;
 float tC=1e9;
 vec3 P0=oc-v*b; // điểm gần tâm nhất
 if(phu>0.){
  float t=-b-sqrt(max(uBk*uBk-dm2,0.)); tC=t; vec3 p=oc+v*t, n=normalize(p);
  vec3 L=uRoi, q=vec3(dot(n,X),dot(n,uTruc),dot(n,Z)); float lo=atan(q.x,-q.z)+uT*.0045, la=asin(clamp(q.y,-1.,1.));
  vec2 uvk=vec2(lo/6.2831853+.5,.5-la/3.14159265);
  vec3 tex=texture(uKhi,uvk).rgb; tex*=tex;
  tex*=.80+.40*texture(uChiTiet,vec2(uvk.x*7.,uvk.y*22.)).r;
  float nl=dot(n,L); float sang=smoothstep(-.06,.85,nl);
  vec3 anh=mix(vec3(1.,.40,.18),vec3(1.,.93,.82),smoothstep(-.02,.42,nl))*sang*1.35;
  float hh=dot(uTruc,L); float tt=-dot(uTruc,p)/hh; if(tt>0.){ float r=length(p+L*tt)/uBk; anh*=1.-.80*vanh(r).a; }
  float mep=pow(1.-max(dot(n,-v),0.),2.6);
  mau=tex*(anh+vec3(.012,.018,.044))+vec3(.0025,.004,.012);
  mau+=mix(vec3(.95,.42,.22),vec3(.42,.66,1.),smoothstep(-.05,.35,nl))*mep*smoothstep(-.28,.30,nl)*.85;
  mau+=vec3(.05,.08,.17)*mep*.20;
  a=phu; mau*=phu;
 }
 { // khí quyển ngoài rìa: sáng ở phía mặt trời, gần như tắt ở phía đêm
  float h=max(dm-uBk,0.)/uBk; float nl=dot(P0/max(dm,1e-3),uRoi);
  float hao=(b<0.)?(exp(-h*42.)*.75+exp(-h*11.)*.20)*smoothstep(-.35,.55,nl):0.;
  mau+=mix(vec3(1.,.45,.25),vec3(.50,.72,1.),smoothstep(-.1,.4,nl))*hao*(1.-phu)*.8;
 }
 float dn=dot(v,uTruc); float tV=-dot(oc,uTruc)/dn;
 if(tV>0.){
  vec3 p=oc+v*tV; float r=length(p)/uBk; vec4 vv=vanh(r);
  if(vv.a>0.){
   vec3 L=uRoi; float s=dot(-p,L); float g=length(-p-L*s)/uBk; float bong=s>0.?smoothstep(.94,1.05,g):1.;
   float goc=atan(dot(p,X),dot(p,Z));
   float hat=.88+.24*texture(uChiTiet,vec2(r*38.,goc*26.)).r;
   float nguoc=pow(max(dot(v,normalize(uNang-uO)),0.),10.);
   float mat=abs(dot(uTruc,L));
   vec3 cv=vv.rgb*vv.rgb*(bong*(.34+.9*mat+1.5*nguoc)+.012)*hat;
   float av=vv.a*.82*smoothstep(24.,150.,tV); // sát người xem vành tan thành bụi, chừa chỗ tối cho tiền cảnh
   if(tV<tC){ mau=cv*av+mau*(1.-av); a=av+a*(1.-av); }
   else { mau+=cv*av*(1.-a); a+=av*(1.-a); }
  }
 }
 // Mặt trời: lõi trắng, quầng ấm, một vệt ngang mảnh. Vành và hành tinh ở trước thì che lõi, không che quầng.
 // Đo theo trục của chính mặt trời, không theo khung: ảnh toàn cảnh ghép từ nhiều dải, vệt theo khung thì gãy bậc.
 vec3 S=normalize(uNang-uO); float huongS=dot(v,S);
 if(huongS>0.){
  vec3 rs=normalize(cross(S,vec3(0.,1.,0.))); vec2 ps=vec2(dot(v,rs),dot(v,cross(rs,S)))/huongS; float g=length(ps);
  float loi=smoothstep(.021,.017,g)*(1.-a);
  float quang=.0016/(g*g+.0011)*.42+exp(-g*8.)*.30+exp(-g*3.)*.045;
  float vet=exp(-abs(ps.y)*150.)*exp(-abs(ps.x)*3.2)*.34;
  float tia=pow(max(0.,cos(atan(ps.y,ps.x)*3.+.5)),40.)*exp(-g*9.)*.16;
  mau+=vec3(1.,.97,.90)*loi*3.+vec3(1.,.70,.40)*(quang+vet+tia)*(1.-.45*a);
 }
 float ru=fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453)-.5;
 // Nén vùng quá sáng cho mềm (không cần lượt hậu kỳ).
 mau=mau/(1.+max(max(mau.r,mau.g),mau.b)*.28);
 o=vec4(max(mau+ru/255.,0.),a);
}`;

/* ── vật tròn của bốn mốc ── */
export const FLOAT_MOI_VAT = 15;
export const VS_VAT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aTam; layout(location=1) in vec4 aA; layout(location=2) in vec4 aB; layout(location=3) in vec3 aTt;
uniform mat3 uV; uniform vec3 uO; uniform mat4 uP; uniform float uGoc1; // số đơn vị ứng với 1 điểm ảnh ở khoảng cách 1
out vec2 vP; flat out vec4 vA,vB; flat out vec3 vTt; flat out vec3 vTamTg; flat out float vNet;
void main(){
 vec3 c=uV*(aTam.xyz-uO);
 if(c.z>-.4){ gl_Position=vec4(3.,3.,3.,1.); return; }
 float bk=max(aTam.w,uGoc1*-c.z*.9);
 float lan=aA.w>1.5?(aA.w>2.5?2.6:5.5):1.45;
 if(aTt.y>0.||aTt.z>0.) lan=max(lan,3.4);
 vec2 q=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.);
 vP=q*lan; gl_Position=uP*vec4(c+vec3(q*bk*lan,0.),1.);
 vA=aA; vB=aB; vTt=aTt; vTamTg=aTam.xyz; vNet=uGoc1*-c.z/bk;
}`;
export const FS_VAT = `#version 300 es
precision highp float; in vec2 vP; flat in vec4 vA,vB; flat in vec3 vTt; flat in vec3 vTamTg; flat in float vNet; out vec4 o;
uniform mat3 uCam; uniform vec3 uDen; uniform float uT; uniform sampler2D uChiTiet;
float tri(vec3 s,float k){ vec3 w=pow(abs(s),vec3(4.)); w/=w.x+w.y+w.z;
 return texture(uChiTiet,s.yz*k).r*w.x+texture(uChiTiet,s.xz*k+.37).r*w.y+texture(uChiTiet,s.xy*k+.71).r*w.z; }
void main(){
 float r=length(vP); float aa=max(vNet,.002); float phu=1.-smoothstep(1.-aa,1.+aa,r);
 float kieu=vA.w, hat=vB.w; vec3 L=normalize(uDen-vTamTg);
 vec3 nc=vec3(vP,sqrt(max(0.,1.-r*r))); vec3 n=normalize(uCam*nc);
 vec3 mau=vec3(0.); float a=0.;
 float nl=dot(n,L); 
 float g=hat*6.28+uT*.035; vec3 s=vec3(n.x*cos(g)+n.z*sin(g),n.y,n.z*cos(g)-n.x*sin(g)); s=normalize(s+vec3(.0,.22,.0)*s.x);
 if(kieu<1.5&&phu>0.){
  float f=tri(s+hat,.42)*.62+tri(s,1.3)*.38; float den=smoothstep(-.12,.6,nl);
  float mep=pow(1.-nc.z,3.);
  if(kieu<.5){
   float nut=smoothstep(.47,.50,abs(fract(f*3.4)-.5)); // vết nứt băng
   vec3 c=mix(vB.rgb,vA.rgb,smoothstep(.36,.62,f)); c=mix(c,c*.45,nut*.6);
   mau=c*(den*1.25+.020)+vA.rgb*mep*smoothstep(-.3,.5,nl)*.7;
  } else {
   float dat=smoothstep(.515,.545,f); float may=smoothstep(.47,.70,tri(s*1.02+vec3(uT*.0016,0.,0.),.55)*.62+tri(s+.3,2.1)*.38);
   vec3 c=mix(mix(vA.rgb,vA.rgb*1.7+vec3(0.,.05,.02),smoothstep(.36,.52,f)),mix(vB.rgb,vec3(.10,.22,.16),smoothstep(.55,.68,f)),dat);
   float bong=pow(max(dot(reflect(-L,n),normalize(uCam*vec3(0.,0.,1.))),0.),24.)*(1.-dat);
   mau=c*(den*1.3+.02)+vec3(1.,.8,.5)*bong*.5*den; mau=mix(mau,vec3(1.,.95,.90)*(den*1.15+.015),may*.82);
   float dem=smoothstep(.12,-.18,nl); float den2=smoothstep(.66,.80,tri(s,5.5))*dat*(1.-may); mau+=vec3(1.,.66,.28)*den2*dem*2.2;
   mau+=vec3(.30,.62,1.)*mep*smoothstep(-.35,.5,nl)*1.15;
  }
  mau*=phu; a=phu;
 } else if(kieu>2.5){
  // Nút trạm: thân tối, một đai đèn, chấm cửa sổ.
  float den=smoothstep(-.1,.7,nl); float dai=exp(-pow((n.y-.05)/.13,2.)); float cua=smoothstep(.62,.75,tri(s,2.6));
  mau=vB.rgb*(den*1.5+.10)+vA.rgb*(dai*1.35+cua*.28)+vA.rgb*pow(1.-nc.z,2.2)*.9;
  mau*=phu; a=phu;
  mau+=vA.rgb*exp(-max(r-1.,0.)*3.4)*(1.-phu)*.26*smoothstep(2.6,1.6,r);
 }
 if(kieu>1.5&&kieu<2.5){
  float loi=exp(-r*r*2.2), q=.16/(r*r+.22); float mo=smoothstep(5.5,1.6,r);
  mau=mix(vA.rgb,vB.rgb,.55)*loi*1.25+vA.rgb*q*mo*1.25; a=clamp(loi*1.1,0.,1.)*.9;
 } else if(kieu<1.5&&r>1.-aa){
  float hq=exp(-(r-1.)*11.)*smoothstep(-.3,.6,dot(uCam*vec3(normalize(vP),0.),L));
  mau+=(kieu>.5?vec3(.34,.62,1.):vA.rgb)*hq*.55*(1.-phu)*smoothstep(1.45,1.2,r);
 }
 // Đã xong cả chặng: vòng vàng. Đang trỏ: vòng trắng nở ra.
 if(vTt.y>0.){ float v1=exp(-pow((r-1.75)/max(.07,aa*1.2),2.)); mau+=vec3(1.,.80,.36)*v1*vTt.y; }
 if(vTt.z>0.){ float v2=exp(-pow((r-2.5+.25*sin(uT*3.))/max(.06,aa*1.2),2.)); mau+=vec3(1.)*v2*vTt.z*.9; }
 mau*=vTt.x; a*=min(vTt.x,1.);
 if(max(max(mau.r,mau.g),mau.b)<.002&&a<.002) discard;
 o=vec4(mau,a);
}`;

/* ── dây nối ── */
export const FLOAT_MOI_DAY = 11;
export const VS_DAY = `#version 300 es
precision highp float;
layout(location=0) in vec3 aA; layout(location=1) in vec3 aB; layout(location=2) in vec4 aMau; layout(location=3) in float aSang;
uniform mat3 uV; uniform vec3 uO; uniform mat4 uP; uniform vec2 uMan; uniform float uDpr;
out float vN,vD; flat out vec3 vC; flat out float vR,vS;
void main(){
 vec3 a=uV*(aA-uO), b=uV*(aB-uO); if(a.z>-.3||b.z>-.3){ gl_Position=vec4(3.,3.,3.,1.); return; }
 vec4 pa=uP*vec4(a,1.), pb=uP*vec4(b,1.); vec2 sa=pa.xy/pa.w*uMan*.5, sb=pb.xy/pb.w*uMan*.5;
 vec2 h=sb-sa; float l=max(length(h),1e-3); h/=l; vec2 n=vec2(-h.y,h.x);
 float u=float(gl_VertexID&1), k=float(gl_VertexID>>1)*2.-1.; float R=5.*uDpr*max(1.,aMau.a*.6);
 vec2 p=mix(sa,sb,u)+n*k*R; gl_Position=vec4(p/(uMan*.5),0.,1.);
 vN=k*R; vD=u*length(aB-aA); vC=aMau.rgb; vR=aMau.a*uDpr; vS=aSang;
}`;
export const FS_DAY = `#version 300 es
precision highp float; in float vN,vD; flat in vec3 vC; flat in float vR,vS; out vec4 o; uniform float uT;
void main(){
 float x=vN/max(vR*.55,.4); float loi=exp(-x*x); float quang=exp(-abs(vN)/(vR*1.7))*.22;
 float goi=smoothstep(.80,1.,fract(vD*.55-uT*.22)); // hạt sáng chạy dọc dây
 o=vec4(vC*(loi*(.34+1.1*goi)+quang)*vS,0.);
}`;

/* ── đá trôi: một khối mười hai đỉnh bị bóp méo, vẽ lặp ── */
export const FLOAT_MOI_DA = 9;
export const VS_DA = `#version 300 es
precision highp float;
layout(location=0) in vec3 aDinh; layout(location=1) in vec3 aPhap; layout(location=2) in vec4 aTam; layout(location=3) in vec4 aXoay; layout(location=4) in float aHat;
uniform mat3 uV; uniform vec3 uO; uniform mat4 uP; uniform float uT; out vec3 vN,vQ; out float vXa; flat out float vHat;
vec3 xoay(vec3 v,vec3 k,float g){ return v*cos(g)+cross(k,v)*sin(g)+k*dot(k,v)*(1.-cos(g)); }
void main(){
 float g=aXoay.w+uT*(.05+.09*aHat); vec3 co=vec3(1.,.62+.3*fract(aHat*7.),.74+.3*fract(aHat*13.));
 vec3 p=xoay(aDinh*co,aXoay.xyz,g)*aTam.w; vN=xoay(normalize(aPhap/co),aXoay.xyz,g); vQ=aDinh+aHat*9.;
 vec3 c=uV*(aTam.xyz+p-uO); vXa=-c.z; vHat=aHat; gl_Position=c.z>-.2?vec4(3.,3.,3.,1.):uP*vec4(c,1.);
}`;
export const FS_DA = `#version 300 es
precision highp float; in vec3 vN,vQ; in float vXa; flat in float vHat; out vec4 o; uniform vec3 uNangH; uniform sampler2D uChiTiet; uniform float uMo;
void main(){
 vec3 n=normalize(vN); float f=texture(uChiTiet,vQ.xy*.45).r*.6+texture(uChiTiet,vQ.zy*1.3).r*.4;
 float nl=dot(n,uNangH)+(f-.5)*.45; float s=smoothstep(.0,.8,nl);
 vec3 c=mix(vec3(.30,.25,.27),vec3(.55,.42,.34),vHat)*(.45+.9*f);
 vec3 m=c*(s*vec3(1.35,1.02,.74)+vec3(.018,.024,.045));
 m=mix(m,vec3(.030,.030,.058),smoothstep(26.,120.,vXa)*.72); // chìm vào bụi khi ở xa
 o=vec4(m*uMo,uMo);
}`;

/* ── bụi gần: hạt lặp quanh máy quay, chỉ để thấy mình đang di chuyển ── */
export const VS_BUI = `#version 300 es
precision highp float; layout(location=0) in vec4 aP; uniform mat3 uV; uniform vec3 uO; uniform mat4 uP; uniform float uDpr,uT,uCao; out float vA;
void main(){ vec3 h=vec3(44.); vec3 p=mod(aP.xyz*h+vec3(uT*.10,uT*.03,0.)-uO,h)-h*.5; vec3 c=uV*p; if(c.z>-.6){gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=1.;vA=0.;return;}
 gl_Position=uP*vec4(c,1.); float s=.020*(.4+aP.w)*uCao/-c.z; gl_PointSize=clamp(s,1.3*uDpr,9.*uDpr);
 vA=min(1.,s/(1.3*uDpr))*smoothstep(21.,9.,-c.z)*smoothstep(.6,2.2,-c.z)*(.25+.5*aP.w); }`;
export const FS_BUI = `#version 300 es
precision highp float; in float vA; out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; float a=exp(-dot(p,p)*3.)*vA; o=vec4(vec3(1.,.86,.68)*a*.55,0.); }`;
