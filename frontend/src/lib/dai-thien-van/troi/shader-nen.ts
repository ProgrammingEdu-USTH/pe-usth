/**
 * Hai chương trình của NỀN trời: nung Ngân Hà thành một ảnh trụ (một lần), rồi mỗi khung tra ảnh đó theo hướng nhìn.
 */

/* Nhiễu đọc từ kết cấu 3D 64³, KHÔNG băm số học: bản băm làm trình dịch shader của ANGLE/D3D11 chạy 5,9 giây, một lần
   đứng trang (đo 08/12). Nội suy mượt bằng mẹo dời toạ độ (i + smoothstep(f)). */
const NHIEU = `
uniform highp sampler3D uNhieu;
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uNhieu,(i+f+.5)/64.).r;}
float fbm(vec3 p,int n){float s=0.,a=.5;for(int i=0;i<7;i++){if(i>=n)break;s+=a*n3(p);p=p*2.03+vec3(1.7,9.2,4.1);a*=.5;}return s;}`;

/** Một tam giác phủ kín khung, không cần bộ đệm đỉnh. */
export const VS_TAM = `#version 300 es
out vec2 vNdc; void main(){ vec2 p=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*4.-1.; vNdc=p; gl_Position=vec4(p,0.,1.); }`;

/* Ảnh trụ: dải Ngân Hà có mây sao, làn bụi tối dạng sợi, lõi ấm; bốn tinh vân của bốn vùng khoá; một thiên hà xa.
   Kênh alpha là mặt nạ cho lớp chi tiết lúc vẽ. */
export const FS_NUNG = `#version 300 es
precision highp float; out vec4 o;
uniform vec2 uKich; uniform vec3 uN,uC,uE,uThienHa; uniform vec3 uVung[4];
${NHIEU}
void main(){
 vec2 uv=gl_FragCoord.xy/uKich;
 float lon=(uv.x-.5)*6.2831853, lat=(.5-uv.y)*3.14159265;
 vec3 d=vec3(sin(lon)*cos(lat),sin(lat),-cos(lon)*cos(lat));
 float b=asin(clamp(dot(d,uN),-1.,1.)), l=atan(dot(d,uE),dot(d,uC));
 vec3 q=d*3.;
 vec3 w=vec3(fbm(q+11.,4),fbm(q+23.,4),fbm(q+37.,4))-.5;
 float may=fbm(d*7.+w*1.7,6), may2=fbm(d*21.+w*2.6,5);
 float day=.13+.06*cos(l)+.04*(may-.5);
 float dia=exp(-pow(b/day,2.))*(.28+.72*exp(-pow(l/1.45,2.)));
 float loi=exp(-pow(l/.45,2.)-pow(b/.17,2.));
 float sang=dia*(.16+2.6*pow(may*may2*1.6,1.6))+loi*(1.2+.8*may);
 float rift=exp(-pow((b-.03*sin(l*2.7)+.012)/(.040+.022*may),2.));
 float gan=1.-abs(2.*fbm(d*16.+w*3.,5)-1.);
 float bui=smoothstep(.66,.93,gan)*.85+smoothstep(.48,.78,fbm(d*9.+w*2.2,6))*.55;
 float tong=clamp(rift*(.35+.8*bui)*(.45+.55*exp(-pow(l/1.25,2.)))+bui*exp(-pow(b/.16,2.))*.55,0.,1.);
 vec3 mauDia=mix(vec3(.56,.64,.88),vec3(1.,.83,.62),clamp(loi*1.25+exp(-pow(l/.95,2.))*.4,0.,1.));
 vec3 c=mauDia*sang*(1.-.92*tong)*.78;
 c*=mix(vec3(1.),vec3(1.,.74,.55),tong*.55);
 c+=vec3(.0075,.011,.024)+vec3(.006,.007,.011)*exp(-pow(b/.55,2.));
 float matNa=clamp(sang*1.6+tong,0.,1.);
 for(int i=0;i<4;i++){
  float g=acos(clamp(dot(d,uVung[i]),-1.,1.));
  if(g>.55) continue;
  float f1=fbm(d*24.+w*3.+float(i)*7.,6), f2=fbm(d*48.+w*2.+float(i)*3.,4);
  if(i==0){ // phản xạ xanh như quanh chòm Thất Tinh: bụi mỏng được sao trẻ rọi
   float s=exp(-pow(g/.17,2.));
   c+=vec3(.22,.42,1.)*s*(.18+1.5*f1*f1*f2)*.55;
   c*=1.-.45*s*smoothstep(.55,.8,f2);
   matNa=max(matNa,s*.8);
  } else if(i==1){ // vỏ khí như tinh vân Mạng Che: cung mảnh xanh ngọc, mép đỏ
   vec3 R=uVung[i], ex=normalize(cross(R,vec3(0,1,0))), ey=cross(ex,R);
   float goc=atan(dot(d-R,ey),dot(d-R,ex));
   float cung=smoothstep(.12,.7,abs(sin(goc+.5)))*smoothstep(.25,.62,f1);
   float rr=g-.13+.05*(f2-.5)+.018*sin(goc*3.+1.);
   float vo=exp(-pow(rr/.009,2.))*cung, vo2=exp(-pow((rr+.011)/.006,2.))*cung, mo=exp(-pow(rr/.032,2.))*cung;
   c+=vec3(.22,.80,.74)*(vo*.40+mo*.04)+vec3(.95,.38,.44)*vo2*.22;
   matNa=max(matNa,vo);
  } else if(i==2){ // mây bụi vàng đồng như quanh Antares, có làn bụi tối cắt ngang
   float s=exp(-pow(g/.21,2.));
   c+=vec3(1.,.70,.36)*s*pow(f1,2.2)*.62;
   c*=1.-.75*s*smoothstep(.48,.74,fbm(d*30.+5.,5));
   matNa=max(matNa,s);
  } else { // tinh vân phát xạ như Lagoon: hồng đỏ, lõi xanh, một làn bụi
   float s=exp(-pow(g/.12,2.));
   c+=vec3(1.,.30,.50)*s*pow(f1,1.4)*.85+vec3(.45,.6,1.)*exp(-pow(g/.035,2.))*.16;
   c*=1.-.6*s*smoothstep(.55,.8,f2);
   matNa=max(matNa,s);
  }
 }
 vec3 tx=normalize(cross(uThienHa,vec3(0,1,0))), ty=cross(tx,uThienHa);
 vec3 r=d-uThienHa; float x=dot(r,tx), y=dot(r,ty);
 float xr=x*.88+y*.47, yr=-x*.47+y*.88;
 c+=vec3(.95,.88,.80)*(exp(-(xr*xr/(.016*.016)+yr*yr/(.0045*.0045)))*.22+exp(-(xr*xr/(.006*.006)+yr*yr/(.0025*.0025)))*.4)*step(0.,dot(d,uThienHa));
 // Rung ±1/255: trời tối 8 bit dễ lộ dải màu.
 float rung=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
 o=vec4(sqrt(max(c,0.))+rung/255.,matNa);
}`;

/* Nền mỗi khung: tra ảnh đã nung theo hướng tia, thêm sợi bụi sắc (kết cấu lặp, tra ba mặt) để phóng gần không nhoè. */
export const FS_NEN = `#version 300 es
precision highp float; in vec2 vNdc; out vec4 o;
uniform mat3 uCam,uTroi; uniform vec2 uTan,uLech; uniform sampler2D uAnh,uChiTiet;
uniform float uHien,uT,uLop;
float tri(vec3 s,float k){ vec3 wt=pow(abs(s),vec3(4.)); wt/=wt.x+wt.y+wt.z;
 return texture(uChiTiet,s.yz*k).r*wt.x+texture(uChiTiet,s.xz*k).r*wt.y+texture(uChiTiet,s.xy*k).r*wt.z; }
void main(){
 vec3 v=normalize(vec3((vNdc.x-uLech.x)*uTan.x,(vNdc.y-uLech.y)*uTan.y,-1.));
 vec3 s=uTroi*(uCam*v);
 float lon=atan(s.x,-s.z), lat=asin(clamp(s.y,-1.,1.));
 vec4 t=texture(uAnh,vec2(lon/6.2831853+.5,.5-lat/3.14159265));
 vec3 c=t.rgb*t.rgb;
 float k=tri(s,7.); if(uLop>1.5) k=mix(k,tri(s,23.),.5);
 c*=mix(1.,.45+1.1*k,t.a*.9);
 if(uLop>1.5) c*=mix(1.,.55+.9*tri(s,71.),t.a*.55); // hạt "mây sao" chưa phân giải
 c*=uHien;
 float r=length(vNdc*vec2(1.,.82)); c*=1.-.20*smoothstep(.45,1.35,r);
 float rung=fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(gl_FragCoord.xy,vec2(39.35,11.1)))*24634.6345)-1.;
 o=vec4(c+rung/255.,1.);
}`;
