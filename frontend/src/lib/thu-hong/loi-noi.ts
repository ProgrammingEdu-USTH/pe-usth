/**
 * Lời nói của "Thử cho hỏng". Bộ thử (pe_thu.py) chỉ trả dữ liệu; mọi câu người học đọc nằm ở đây.
 *
 * Hai luật cho cả tệp:
 *  · Máy không biết người viết MUỐN gì, nên chỉ nói điều nó thấy, rồi hỏi. Không câu nào nói "mã của bạn sai" hay "mã đúng".
 *  · Câu ngắn, chữ của sinh viên năm nhất: không "counterexample", "property", "assert".
 *
 * Chữ trong dấu ` là mã, giao diện dựng bằng `withInlineCode`.
 */
import { BANG_LOI } from '../loi-python.ts';
import type { CauHoi, DauVao, GiaDinh, KetQuaLuot, KetQuaThu, MaGiaDinh, PhatHien, ThuXong } from './kieu.ts';

const ma = (chu: string) => (chu.includes('`') ? chu : `\`${chu}\``);
const gon = (chu: string, dai = 90) => (chu.length > dai ? `${chu.slice(0, dai - 1)}…` : chu);

/** Đầu vào viết thành chữ đọc được: lời gọi hàm, biến đã đổi, hoặc các dòng gõ cho input(). */
export function tenDauVao({ goi, vao }: { goi: string | null; vao: DauVao[] }): string {
  if (goi) return gon(goi);
  if (vao[0]?.ten == null) return vao.length ? vao.map((v) => v.gt || '(để trống)').join(', rồi ') : '(không gõ gì)';
  const doi = vao.filter((v) => v.doi);
  return (doi.length ? doi : vao).map((v) => `${v.ten} = ${gon(v.gt, 60)}`).join(', ');
}

/** "`f(0)`" · "khi `so_ban = 0`" · "khi gõ `0`". */
function luc(p: { goi: string | null; vao: DauVao[] }): string {
  if (p.goi) return ma(tenDauVao(p));
  return `${p.vao[0]?.ten == null ? 'Khi gõ' : 'Khi'} ${ma(tenDauVao(p))}`;
}

/** Như trên nhưng làm chủ ngữ: "`so_ban = 0` làm chương trình báo lỗi", không phải "Khi so_ban = 0 làm…". */
const chuNgu = (p: { goi: string | null; vao: DauVao[] }) =>
  p.goi || p.vao[0]?.ten != null ? ma(tenDauVao(p)) : `Gõ ${ma(tenDauVao(p))}`;

/** Kết quả một lượt, gọn trong một dòng. */
export function ketQua(r: KetQuaLuot): string {
  if (r.loai === 'loi') return `lỗi ${r.tenLoi}`;
  if (r.loai === 'lau') return r.tenLoi === 'in' ? 'in mãi không dừng' : r.tenLoi === 'bo-nho' ? 'hết bộ nhớ' : 'chạy mãi không xong';
  if (r.loai === 'tu-choi') return r.nhan ? `từ chối: ${gon(r.nhan, 60)}` : 'dừng theo ý người viết';
  if (r.loai === 'het-nhap') return 'còn chờ gõ thêm';
  if (r.trong) return r.in.trim() ? `in ra ${gon(r.in.trim().replace(/\n/g, ' ⏎ '), 70)}` : 'None (không trả về gì)';
  return gon(r.gt);
}

const GIA_DINH: Record<MaGiaDinh, (ten: string) => string> = {
  'khong-rong': (t) => `${t} không bao giờ rỗng`,
  'khong-am': (t) => `${t} không bao giờ âm`,
  'khac-0': (t) => `${t} không bao giờ bằng 0`,
  'ptu-khong-am': (t) => `${t} không bao giờ có số âm`,
  'ptu-khac-0': (t) => `${t} không bao giờ có số 0`,
  'ptu-khong-rong': (t) => `${t} không bao giờ có phần tử rỗng`,
  'tu-2': (t) => `${t} luôn có từ 2 phần tử`,
  'khong-trung': (t) => `${t} không bao giờ có hai phần tử giống nhau`,
};
export const nhanGiaDinh = (g: GiaDinh) => GIA_DINH[g.dieu](ma(g.ten));

export type LoiNoi = {
  /** Điều máy thấy, một câu. */
  tieuDe: string;
  /** Vì sao, và nhìn vào đâu. */
  ke: string;
  /** Câu hỏi cho người học, vì chỉ họ biết đầu vào này có thật không hay kết quả này có đúng ý không. */
  hoi: string;
  /** Hai cách trả lời: sửa mã, hoặc nói "không phải lỗi". */
  sua: string;
  bo: string;
};

export function noiPhatHien(p: PhatHien, dich: ThuXong['dich']): LoiNoi {
  const dauVao = luc(p);
  const dong = 'dong' in p.ra && p.ra.dong ? p.ra.dong : null;
  const sua = dong ? `Có, sửa dòng ${dong}` : 'Có, để mình sửa';
  const thatKhong = dich === 'nhap' ? 'Người dùng có thể gõ như vậy không?' : 'Đầu vào này có thể xảy ra thật không?';
  const khongThat = p.giaDinh[0] ? `Không, ${nhanGiaDinh(p.giaDinh[0])}` : 'Không, bỏ qua';

  switch (p.loai) {
    case 'loi': {
      const r = p.ra as Extract<KetQuaLuot, { loai: 'loi' }>;
      const vi = BANG_LOI[r.tenLoi]?.replace(/ — /g, ': ') ?? r.nhan;
      return { tieuDe: `${chuNgu(p)} làm chương trình báo lỗi`, ke: `${dong ? `Dòng ${dong}, ` : ''}${ma(r.tenLoi)}. ${vi}`, hoi: thatKhong, sua, bo: khongThat };
    }
    case 'lau': {
      const vi = (p.ra as { tenLoi: string }).tenLoi;
      return {
        tieuDe: `${chuNgu(p)} ${vi === 'in' ? 'làm chương trình in mãi không dừng' : vi === 'bo-nho' ? 'làm chương trình ngốn hết bộ nhớ' : 'làm chương trình chạy mãi không xong'}`,
        ke: vi === 'bo-nho'
          ? 'Có một danh sách hoặc một chuỗi cứ dài ra mãi, hoặc dài quá mức máy chứa được.'
          : `${dong ? `Máy đang ở dòng ${dong} thì phải cắt. ` : ''}Với đầu vào này, điều kiện dừng không bao giờ tới.`,
        hoi: thatKhong,
        sua,
        bo: khongThat,
      };
    }
    case 'quen-tra':
      return {
        tieuDe: `${dauVao} không trả về gì cả`,
        ke: 'Với đầu vào khác, hàm gặp một dòng `return`. Với đầu vào này, hàm chạy hết mà không gặp dòng nào, nên kết quả là `None`.',
        hoi: 'Đúng ý bạn không?',
        sua: 'Không, để mình sửa',
        bo: 'Đúng, trả về None là chủ ý',
      };
    case 'nho':
      return {
        tieuDe: `Gọi ${dauVao} hai lần ra hai kết quả khác nhau`,
        ke: `Lần đầu ra ${ma(gon(p.lan1 ?? '', 60))}, lần hai ra ${ma(gon(p.lan2 ?? '', 60))}. Có thứ được giữ lại giữa hai lần gọi: thường là một biến ở ngoài hàm, hoặc một giá trị mặc định như ${ma('ds=[]')}.`,
        hoi: 'Đúng ý bạn không?',
        sua: 'Không, để mình sửa',
        bo: 'Đúng, hàm cần nhớ như vậy',
      };
    case 'khac':
      return {
        tieuDe: `${dauVao} chưa ra đúng điều đề bài cần`,
        ke: `Đề bài cần ${ma(p.kia ? ketQua(p.kia) : '')}, mã của bạn ra ${ma(ketQua(p.ra))}.`,
        hoi: '',
        sua: 'Để mình sửa',
        bo: '',
      };
    case 'vi-du':
      return {
        tieuDe: `${dauVao} chưa ra điều bạn nói`,
        // Người học gõ chữ không kèm nháy, nên phía mã cũng bỏ nháy: "Bạn nói Bạc, mã ra Đồng".
        ke: `Bạn nói ${ma(gon(bocNhay(p.mong ?? ''), 60))}, mã ra ${ma(bocNhay(ketQua(p.ra)) || "''")}.${chiKhacCachViet(p.mong ?? '', p.ra) ? ' Hai bên chỉ khác nhau ở chữ hoa hoặc dấu cách.' : ''}`,
        hoi: 'Bên nào đúng ý bạn?',
        sua: dong ? `Mình đúng, để mình sửa dòng ${dong}` : 'Mình đúng, để mình sửa mã',
        bo: 'Mình tính nhầm',
      };
  }
}

const bocNhay = (chu: string) => chu.trim().replace(/^(["'])(.*)\1$/, '$2');
/** Gõ "đạt" trong khi mã trả "Đạt": phải nói rõ là khác ở đâu, kẻo người học đọc hai chữ giống hệt nhau mà không hiểu máy bắt lỗi gì. */
export const chiKhacCachViet = (go: string, r: KetQuaLuot) => {
  if (r.loai !== 'ra' || r.trong) return false;
  const [x, y] = [bocNhay(go), bocNhay(r.gt)];
  const rut = (chu: string) => chu.toLowerCase().replace(/\s+/g, '');
  return x !== y && rut(x) === rut(y);
};

/** Dấu cách ở đầu, ở cuối hay đi liền hai cái thì mắt không thấy, mà lại chính là thứ đáng hỏi. */
function dauCachKhuat(args: string): string {
  const chuoi = [...args.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1] ?? m[2]);
  const o = [
    chuoi.some((c) => /\S {2,}\S/.test(c)) && 'có hai dấu cách liền nhau',
    chuoi.some((c) => /^ +\S/.test(c)) && 'có dấu cách ở đầu',
    chuoi.some((c) => /\S +$/.test(c)) && 'có dấu cách ở cuối',
  ].filter(Boolean);
  return o.length ? `Để ý: chuỗi này ${o.join(', ')}.` : '';
}

export type LoiHoi = { cau: string; chuY: string; goiY: string };
/** Câu hỏi về một đầu vào. Không để lộ mã ra gì: người học phải nói trước. */
export function noiCauHoi(h: CauHoi): LoiHoi {
  const dauVao = tenDauVao(h);
  const cau = h.goi
    ? `Theo bạn, ${ma(dauVao)} phải ${h.in ? 'in ra' : 'ra'} gì?`
    : `Nếu ${h.vao[0]?.ten == null ? 'gõ ' : ''}${ma(dauVao)}, theo bạn chương trình phải in ra gì?`;
  return { cau, chuY: dauCachKhuat(h.args), goiY: h.in ? 'Chỉ cần gõ con số hoặc chữ chính.' : 'Gõ như khi nó hiện ra màn hình, không cần dấu nháy.' };
}

const KIEU_KQ: [RegExp, string][] = [
  [/^-?[\d.]/, 'một con số, ví dụ `7` hoặc `2.5`'],
  [/^(True|False)$/, '`True` hoặc `False`'],
  [/^\[/, 'một danh sách, ví dụ `[1, 2]`'],
  [/^\(/, 'một bộ giá trị, ví dụ `(1, 2)`'],
  [/^\{/, 'giá trị đặt trong ngoặc nhọn, ví dụ `{1, 2}`'],
];
/** Máy không đọc được câu trả lời. Nói mã đang trả về LOẠI gì chứ không nói giá trị. */
export function noiChuaHieu(h: CauHoi): string {
  const gt = h.ra.loai === 'ra' ? h.ra.gt : '';
  const kieu = KIEU_KQ.find(([re]) => re.test(gt))?.[1];
  return kieu ? `Máy chưa hiểu câu này. Mã của bạn trả về ${kieu}.` : 'Máy chưa hiểu câu này, bạn gõ lại giúp.';
}

export const noiKhop = (h: CauHoi) => `${ma(tenDauVao(h))}: khớp, mã cũng ra ${ma(ketQua(h.ra))}.`;
export const noiKhongChac = (h: CauHoi) => ({
  tieuDe: `${luc(h)}, mã ra ${ma(ketQua(h.ra))}`,
  ke: 'Tính lại bằng tay theo đề bài. Bạn thấy kết quả này hợp lý không?',
});

const SO_HAM = (kq: { dich: ThuXong['dich']; ten: string | null }) =>
  kq.dich === 'ham' ? `gọi ${ma(`${kq.ten}()`)}` : kq.dich === 'bien' ? 'đổi các giá trị ở đầu chương trình' : 'gõ thử vào chương trình';

/** Số lượt chạy tới cùng. Lượt bị chính người viết chặn bằng `raise` không cho biết thêm gì về kết quả nên không tính vào. */
const soChay = (kq: ThuXong) => kq.soLuot - kq.tuChoi;

/** Câu mở đầu: máy vừa làm gì. */
export const noiDaLam = (kq: ThuXong) => `Máy vừa tự ${SO_HAM(kq)} ${kq.soLuot} lần, mỗi lần một đầu vào.`;
/** Trước câu hỏi đầu tiên: vì sao lại hỏi. */
export const noiTruocKhiHoi = (kq: ThuXong) =>
  `Máy vừa tự ${SO_HAM(kq)} ${kq.soLuot} lần và chưa thấy lỗi nào. Còn kết quả có đúng ý hay không thì chỉ bạn biết.`;

/** Không thấy gì thì nói đúng mức: chưa thấy, không phải "mã đúng". */
export function noiSach(kq: ThuXong, daKhop: number): { tieuDe: string; ke: string } {
  const thu = soChay(kq) < 30 ? `Máy mới chạy được ${soChay(kq)} đầu vào` : `Máy đã chạy ${soChay(kq)} đầu vào`;
  if (daKhop)
    return {
      tieuDe: daKhop === 1 ? 'Mã khớp với điều bạn nói' : `Mã khớp với cả ${daKhop} điều bạn nói`,
      ke: `${thu} và chưa thấy lỗi. Vẫn có thể còn chỗ sai mà máy chưa hỏi tới.`,
    };
  return {
    tieuDe: 'Chưa thấy đầu vào nào làm chương trình báo lỗi',
    ke: `${thu}. Máy chỉ biết chương trình không báo lỗi, không biết kết quả có đúng ý bạn hay không.`,
  };
}

/** Những lúc chưa thử được: nói vì sao và làm gì tiếp. */
export function noiChuaThu(kq: Exclude<KetQuaThu, { loai: 'xong' | 'doi' }>): { tieuDe: string; ke: string; dong?: number | null } {
  switch (kq.loai) {
    case 'cu-phap':
      return {
        tieuDe: `Python chưa đọc được mã${kq.dong ? `, vướng ở dòng ${kq.dong}` : ''}`,
        ke: `${BANG_LOI.SyntaxError.replace(/ — /g, ': ')} Sửa xong rồi thử lại.`,
        dong: kq.dong,
      };
    case 'cu-phap-ban-khac':
      return { tieuDe: `Python chưa đọc được bản thứ hai${kq.dong ? `, vướng ở dòng ${kq.dong}` : ''}`, ke: 'Kiểm tra xem đã dán đủ cả đoạn mã chưa.' };
    case 'khong-mo-duoc':
      return {
        tieuDe: 'Chương trình báo lỗi trước khi thử được gì',
        ke: `${kq.dong ? `Dòng ${kq.dong}, ` : ''}${ma(kq.tenLoi)}. ${BANG_LOI[kq.tenLoi]?.replace(/ — /g, ': ') ?? kq.nhan}`,
        dong: kq.dong,
      };
    case 'khong-mo-duoc-ban-khac':
      return { tieuDe: 'Bản thứ hai báo lỗi trước khi so được gì', ke: `${kq.dong ? `Dòng ${kq.dong}, ` : ''}${ma(kq.tenLoi)}. ${kq.nhan}` };
    case 'goi-ra-ngoai':
      return { tieuDe: `Máy không thử mã dùng ${ma(kq.nhan)}`, ke: 'Thử nghĩa là chạy mấy trăm lần, nên mã gọi ra ngoài (mạng, cửa sổ, chương trình khác) không hợp.' };
    case 'doc-tep':
      return {
        tieuDe: 'Máy không thử mã đọc tệp',
        ke: 'Muốn thử phần tính toán, tách nó ra một hàm nhận dữ liệu qua tham số, rồi dán riêng hàm đó vào đây.',
      };
    case 'khong-tra':
      return {
        tieuDe: `Hàm ${ma(`${kq.ten}()`)} chưa trả về gì`,
        ke: `Đầu vào nào nó cũng cho ra ${ma('None')}. Nếu hàm tính xong một kết quả, thêm dòng ${ma('return')} để đưa kết quả đó ra ngoài.`,
      };
    case 'chua-ho-tro':
      return {
        tieuDe: `Máy chưa thử được hàm ${ma(`${kq.ten}()`)}`,
        ke: 'Máy mới tự nghĩ ra được số, chữ, True/False, danh sách và từ điển. Hàm này cần thứ khác, ví dụ một đối tượng của `class`.',
      };
    case 'khong-co-dau-vao':
      return {
        tieuDe: 'Chưa có gì để máy thay đổi',
        ke: 'Máy tìm lỗi bằng cách đổi đầu vào. Chương trình cần một hàm có tham số, một câu hỏi `input()`, hoặc một biến đặt sẵn ở đầu như `so_ban = 4`.',
      };
    case 'can-vi-du':
      return {
        tieuDe: `Máy chưa biết ${ma(`${kq.ten}()`)} nhận kiểu dữ liệu nào`,
        ke: `Thêm một dòng gọi hàm ở cuối, ví dụ ${ma(`print(${kq.ten}(...))`)} với giá trị thật, rồi thử lại.${kq.goi ? ` Máy vừa đoán ${ma(gon(kq.goi, 60))} và hàm báo lỗi.` : ''}`,
      };
    case 'ban-khac-thieu-ham':
      return { tieuDe: `Bản thứ hai không có hàm ${ma(`${kq.ten}()`)}`, ke: 'Đặt tên hàm giống nhau ở hai bản để máy biết so hàm nào với hàm nào.' };
    case 'ban-khac-lech-tham-so':
      return { tieuDe: 'Hai bản nhận đầu vào khác nhau', ke: 'Hàm ở hai bản cần cùng số tham số, và chương trình cần cùng tên biến ở đầu.' };
    case 'treo':
      return {
        tieuDe: kq.goi ? `${ma(gon(kq.goi, 60))} làm Python đứng hẳn` : 'Chương trình làm Python đứng hẳn',
        ke: 'Máy đã dừng nó giúp bạn. Thường là một con số quá lớn, hoặc một lời gọi không bao giờ xong.',
      };
  }
}

/** Đầu vào từng hỏng, sau khi người học sửa mã. */
export const noiKiemLai = (cu: { dauVao: string }, on: boolean, ra: KetQuaLuot) =>
  `${ma(cu.dauVao)} ${on ? 'giờ' : 'vẫn'} ${ra.loai === 'ra' && !(ra.trong && ra.in.trim()) ? `ra ${ma(ketQua(ra))}` : ketQua(ra)}`;

/** Mã này có gì để thử không? Dò thô bằng chữ, chỉ để quyết định có mời người học thử hay không. */
export const coGiDeThu = (nguon: string) =>
  /^\s*def\s+\w+\s*\(\s*\w/m.test(nguon) || /\binput\s*\(/.test(nguon) || /^[a-z_]\w*\s*=\s*(-?\d|["'[({])/m.test(nguon);
