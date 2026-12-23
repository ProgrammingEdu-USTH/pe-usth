/**
 * Luật gõ Python trong một ô `<textarea>`: thụt dòng khi xuống dòng, và Backspace xoá cả bậc thụt.
 *
 * Vì sao cần: ô soạn mã của bài học là `<textarea>` trần, và bàn phím điện thoại không có phím Tab. Trước bản này,
 * viết thân của một `if` trên điện thoại là gõ bốn dấu cách bằng tay ở từng dòng, thiếu một dấu là IndentationError.
 *
 * Tệp này thuần, không import gì, để `node --test` chạy thẳng được.
 */

export const INDENT = '    ';

/** Lệnh rời khỏi khối: dòng sau nó gần như luôn lùi ra một bậc. */
const LEAVES_BLOCK = /^(return|pass|break|continue|raise)\b/;

function currentLine(before: string): string {
  return before.slice(before.lastIndexOf('\n') + 1);
}

/** Phần thụt đầu dòng cho dòng mới, tính từ mọi thứ đứng TRƯỚC con trỏ. */
export function indentAfter(before: string): string {
  const line = currentLine(before);
  const indent = /^ */.exec(line)![0];
  const code = line.trim();
  // Bỏ chú thích cuối dòng rồi mới hỏi "có kết bằng dấu hai chấm không": `if x:  # chẵn` vẫn mở khối. Dấu # nằm
  // trong chuỗi thì đoán sai, và cái giá chỉ là một lần Backspace.
  if (/:\s*(#.*)?$/.test(code) && !code.startsWith('#')) return indent + INDENT;
  if (LEAVES_BLOCK.test(code)) return indent.slice(INDENT.length);
  return indent;
}

/** Backspace nên xoá mấy ký tự: đứng ngay sau phần thụt thì xoá về bậc trước, còn lại xoá một. */
export function backspaceSize(before: string): number {
  const line = currentLine(before);
  if (!/^ +$/.test(line)) return 1;
  return line.length % INDENT.length || INDENT.length;
}
