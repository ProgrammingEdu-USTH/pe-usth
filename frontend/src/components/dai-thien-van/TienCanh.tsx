/**
 * TIỀN CẢNH của Boong quan sát: sàn, lan can, dây đèn, ống kính và một người đứng quay lưng. Gần như đen, chỉ có viền sáng
 * phía mặt trời, vì nó ở đây để đo xem hành tinh lớn cỡ nào. SVG tự vẽ, không ảnh ngoài. Thuần trang trí: đường đi bằng chữ
 * nằm ở Sổ quan trắc, nhãn bấm được nằm ở `BoongQuanSat`.
 */
/** Trụ lan can; kéo dài quá khung nhìn hai bên vì tiền cảnh còn trôi ngang khi người học nhìn quanh. */
const COT = Array.from({ length: 27 }, (_, i) => -970 + i * 130);
/** Độ cao của tay vịn tại x: cung thoải, thấp nhất ở giữa. */
const cong = (x: number) => {
  const d = Math.abs(x - 720);
  return d < 700 ? 0.00005 * d * d : 0.07 * d - 24.5; // ngoài 700 thì thẳng, kẻo màn rất rộng thấy lan can rơi xuống
};
const tay = (x: number) => 196 + cong(x);
const san = (x: number) => 262 + cong(x) * 0.9;
const DEN = COT.slice(0, -1).flatMap((x, i) => {
  const toi = COT[i + 1];
  return [0.2, 0.4, 0.6, 0.8].map((u) => {
    const xx = x + (toi - x) * u;
    return { x: xx, y: tay(xx) + 9 + 26 * 4 * u * (1 - u) * 0.55 };
  });
});
const doan = (f: (x: number) => number, them = 0) => COT.map((x, i) => `${i ? 'L' : 'M'}${x} ${(f(x) + them).toFixed(1)}`).join('');

export default function TienCanh({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 1440 420" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bq-san" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#141426" />
          <stop offset=".35" stopColor="#0A0B17" />
          <stop offset="1" stopColor="#04050B" />
        </linearGradient>
        <linearGradient id="bq-vien" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7FA6E8" stopOpacity=".25" />
          <stop offset=".42" stopColor="#FFC58E" stopOpacity=".95" />
          <stop offset=".62" stopColor="#FFB27A" stopOpacity=".8" />
          <stop offset="1" stopColor="#7A5A7E" stopOpacity=".2" />
        </linearGradient>
        <radialGradient id="bq-den">
          <stop offset="0" stopColor="#FFE3AE" stopOpacity=".95" />
          <stop offset=".18" stopColor="#FFBE6B" stopOpacity=".5" />
          <stop offset="1" stopColor="#FF9A3C" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bq-ao" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0B0D1B" />
          <stop offset=".7" stopColor="#1B1B33" />
          <stop offset="1" stopColor="#3A2C3D" />
        </linearGradient>
      </defs>

      {/* lan can ở mép xa của sàn */}
      <g stroke="#0B0C19" fill="none">
        {COT.map((x) => (
          <path key={x} d={`M${x} ${tay(x)}V${san(x) + 6}`} strokeWidth="7" />
        ))}
        <path d={doan(tay)} strokeWidth="9" />
        <path d={doan(tay, 34)} strokeWidth="3" />
      </g>
      <g stroke="url(#bq-vien)" fill="none">
        <path d={doan(tay, -4.2)} strokeWidth="1.5" />
        <path d={doan(tay, 32.6)} strokeWidth=".7" opacity=".6" />
        {COT.map((x) => (
          <path key={x} d={`M${x + 3.2} ${tay(x) + 4}V${san(x)}`} strokeWidth=".9" opacity=".55" />
        ))}
      </g>
      {/* dây đèn: cùng thứ ánh sáng ấm với khung cửa của Góc học */}
      <path
        d={COT.slice(0, -1).map((x, i) => `M${x} ${tay(x) + 6}Q${(x + COT[i + 1]) / 2} ${tay((x + COT[i + 1]) / 2) + 40} ${COT[i + 1]} ${tay(COT[i + 1]) + 6}`).join('')}
        stroke="#1B1622"
        strokeWidth="1.3"
        fill="none"
      />
      {DEN.map((d) => (
        <g key={d.x} transform={`translate(${d.x.toFixed(1)} ${d.y.toFixed(1)})`}>
          <circle r="15" fill="url(#bq-den)" opacity=".62" />
          <circle r="2.1" fill="#FFE9C4" />
        </g>
      ))}

      {/* sàn */}
      <path d={`${doan(san)}V640H-970Z`} fill="url(#bq-san)" />
      <path d={doan(san)} stroke="url(#bq-vien)" strokeWidth="1.6" fill="none" />
      <g stroke="#23233C" strokeWidth="1.1" opacity=".75">
        {[-900, -620, -360, -120, 90, 280, 460, 640, 820, 1000, 1190, 1400, 1640, 1900, 2180, 2460].map((x) => (
          <path key={x} d={`M${720 + (x - 720) * 0.62} ${san(720 + (x - 720) * 0.62) + 2}L${x * 1.7 - 504} 640`} />
        ))}
      </g>

      {/* ống kính trên ba chân */}
      <g transform="translate(940 290)">
        <g stroke="#090A15" strokeWidth="6" strokeLinecap="round">
          <path d="M0-92L-34 6M0-92L30 8M0-92L4 0" />
        </g>
        <path d="M2-90L31 7" stroke="#E9A877" strokeWidth="1" opacity=".75" />
        <g transform="translate(0 -98) rotate(-33)">
          <rect x="-46" y="-9" width="104" height="18" rx="4" fill="#0D0E1C" />
          <rect x="54" y="-12.5" width="17" height="25" rx="4" fill="#17172B" />
          <rect x="-60" y="-5.5" width="16" height="11" rx="3" fill="#0D0E1C" />
          <rect x="-20" y="-19" width="34" height="6" rx="3" fill="#0D0E1C" />
          <path d="M-44-9.4H54M56-12.8H70M-20-19.3H13" stroke="#FFC993" strokeWidth="1.3" opacity=".9" />
        </g>
        <circle cx="0" cy="-94" r="7" fill="#15162A" />
      </g>

      {/* người học, quay lưng, một tay xách đèn; lật ngang để viền sáng nằm về phía mặt trời */}
      <g transform="translate(740 300) scale(-1 1)">
        <ellipse cx="6" cy="3" rx="54" ry="7" fill="#02030A" opacity=".8" />
        <path d="M-22-66H-3L-5-8H-19ZM3-66H24L21-8H7Z" fill="#0A0B18" />
        <path d="M-20-11H-4V1H-25C-26-5-24-8-20-11ZM7-11H21C25-8 27-5 26 1H6Z" fill="#06070F" />
        <path d="M-27-119C-36-105-38-88-36-66C-35-60-28-60-27-66L-22-100Z" fill="#0C0D1B" />
        <path d="M-14-133C-25-129-29-120-30-108L-31-61C-22-56 22-56 30-61L29-108C28-120 24-129 14-133Z" fill="url(#bq-ao)" />
        <path d="M26-119C36-109 42-95 45-78C46-72 40-70 37-74L21-100Z" fill="#17172C" />
        <path d="M-17-122C-14-127 14-127 17-122L20-85C20-77-20-77-20-85Z" fill="#20203A" />
        <path d="M-13-101H13L15-85C15-81-15-81-15-85Z" fill="#191930" />
        <path d="M-13-101H13" stroke="#3A3552" strokeWidth="1.2" />
        <path d="M-14-139C-18-132-15-126 0-125C15-126 18-132 14-139Z" fill="#141528" />
        <path d="M-13-150C-16-165-8-172 0-171C12-171 16-162 13.5-149C12.5-142 9-137 5-136H-6C-10-138-12-143-13-150Z" fill="#0B0C1A" />
        <path d="M-9-168C-7-177 7-177 9-168Z" fill="#0B0C1A" />
        <g fill="none" stroke="#FFC38C" strokeLinecap="round">
          <path d="M3-171C12-170 15.5-162 13.4-149" strokeWidth="1.8" />
          <path d="M15-133C24-129 27.5-121 28.6-114C37-107 42-94 45-79" strokeWidth="1.7" />
          <path d="M18-123L20.6-86" strokeWidth="1.1" opacity=".8" />
          <path d="M24-63L21-11" strokeWidth="1.3" opacity=".8" />
          <path d="M-1.5-63L-5-11" strokeWidth=".7" opacity=".45" />
        </g>
        <path d="M-36-70C-38-88-36-104-28-117" stroke="#7FA6E8" strokeWidth="1" opacity=".5" fill="none" />
        {/* đèn xách tay: điểm ấm riêng của người học */}
        <g transform="translate(43 -56)">
          <circle r="66" fill="url(#bq-den)" opacity=".55" />
          <path d="M-5-13C-5-20 5-20 5-13" stroke="#2A2030" strokeWidth="1.8" fill="none" />
          <rect x="-7" y="-13" width="14" height="19" rx="3" fill="#FFD38A" />
          <rect x="-4" y="-10" width="8" height="13" rx="2" fill="#FFF3D6" />
          <path d="M-8-13H8M-8 6H8" stroke="#2A2030" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      </g>

      {/* một con mèo ngồi cạnh, đuôi vắt ra */}
      <g transform="translate(826 303)">
        <path d="M-13 0C-18-13-12-28 0-30C12-28 18-13 13 0Z" fill="#0A0B18" />
        <path d="M-9-34C-11-40-10-46-8-49L-3-44H3L8-49C10-46 11-40 9-34C7-28-7-28-9-34Z" fill="#0A0B18" />
        <path d="M11-3C27-1 30-13 23-18" stroke="#0A0B18" strokeWidth="4.5" strokeLinecap="round" fill="none" />
        <path d="M8-48C10-45 11-40 9.4-35M11-26C16-19 17-10 14-3" stroke="#FFC38C" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      </g>

    </svg>
  );
}
