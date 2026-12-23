"""KHUÔN CÂU HỎI cho đề lần hai của cúp: một khuôn sinh ra nhiều bản khác số, đáp án do CHẠY mã mà có.

Chạy bằng `node scripts/cup/dung.mjs` (Pyodide đúng bản trang dùng), đừng chạy thẳng.

VÌ SAO: trước đây mỗi bài có đúng một câu cho lần hai, và lượt nộp nào cũng hiện đáp án. Người chọn bừa rồi chép lại đáp án
lên được cúp vàng ở cả tám phần sau 2 tới 3 tuần (đo bằng người học giả, 23/12/2026).

Mỗi khuôn khai năm thứ:
  · mã bài;
  · lời dẫn;
  · đoạn mã, chỗ `$ten` được thay bằng giá trị của bản đó;
  · `ten` lấy giá trị ở đâu: (thấp, cao) là số nguyên, danh sách là chọn một, hàm nhận (r, p) thì tự tính;
  · các CÁCH ĐỌC SAI: mỗi cách là một chỗ sửa (cũ, mới) trên đoạn mã. Chạy đoạn đã sửa thì ra phương án sai. Nhờ vậy phương án
    sai nào cũng là kết quả của một lần hiểu nhầm có thật, không phải số bịa;
  · lời giải thích, hiện sau khi chấm.
"""

KHUON = []


def K(ma, dan, nguon, tham_so, sai, giai):
    KHUON.append({'ma': ma, 'dan': dan, 'nguon': nguon.strip('\n').replace('\n\n', '\n'), 'tham_so': tham_so, 'sai': sai, 'giai': giai})


def day(n, thap, cao, buoc=1):
    """n số khác nhau, không xếp thứ tự."""
    return lambda r, p: r.sample(range(thap, cao + 1, buoc), n)


def tron(r, ds):
    return r.sample(ds, len(ds))


def tang(n, thap, cao, buoc=1):
    return lambda r, p: sorted(r.sample(range(thap, cao + 1, buoc), n))


def chon(n, ds):
    return lambda r, p: r.sample(ds, n)


MON = ['Latte', 'Mocha', 'Cacao', 'Trà đào', 'Bạc xỉu', 'Matcha', 'Americano', 'Trà vải', 'Sữa chua', 'Nước cam']
TEN = ['An', 'Bình', 'Chi', 'Dũng', 'Giang', 'Hà', 'Khoa', 'Linh', 'Minh', 'Nga']
QUAY = ['A', 'B', 'C', 'D', 'E', 'F']
NP = 'import numpy as np\n'
PD = 'import pandas as pd\n'
PLT = 'import matplotlib.pyplot as plt\nfig, ax = plt.subplots()\n'

# ───────────────────────────── Python nền tảng ─────────────────────────────

K('PY01', 'Số cốc buổi chiều được sửa trước khi tính tổng.', '''
morning = $a
afternoon = $b
afternoon = $c
print(morning + afternoon)
''', {'a': (5, 20), 'b': (3, 9), 'c': (10, 18)},
  [('afternoon = $c\n', ''), ('print(morning + afternoon)', 'print(morning + $b + afternoon)')],
  'Lần gán sau thay giá trị cũ, nên khi tính tổng afternoon đang giữ số được gán sau cùng.')

K('PY02', 'Mỗi dự án có một môi trường riêng, cài gói vào môi trường nào thì chỉ môi trường đó đổi.', '''
env = {"A": {"numpy": "$a"}, "B": {"numpy": "$b"}}
def install(name, package, version):
    env[name][package] = version
install("A", "numpy", "$c")
install("$t", "pandas", "3.0")
print(len(env["A"]), env["A"]["numpy"], env["B"]["numpy"])
''', {'a': ['1.24', '1.25', '1.26'], 'b': ['2.0', '2.1', '2.2'], 'c': ['2.3', '2.4', '2.5'], 't': ['A', 'B']},
  [('env[name][package] = version', 'env["A"][package] = env["B"][package] = version'), ('install("A", "numpy", "$c")\n', ''), ('len(env["A"])', 'len(env["B"])')],
  'Lệnh cài chỉ ghi vào môi trường đang chọn, nên môi trường kia giữ nguyên phiên bản và danh sách gói của nó.')

K('PY03', 'Trong notebook, ba cell được chạy theo đúng thứ tự dưới đây.', '''
# cell 1
price = $a
# cell 3, bấm chạy trước cell 2
total = price * $n
# cell 2
price = $b
print(total, price)
''', {'a': (10, 19), 'b': (20, 29), 'n': (2, 5)},
  [('print(total', 'print(price * $n'), (', price)', ', $a)')],
  'total được tính lúc price còn giữ giá trị cũ. Đổi price về sau không làm total tính lại.')

K('PY04', 'Chú ý kiểu dữ liệu của từng biến.', '''
quantity = $a
label = str(quantity)
print(label * 2, quantity * 2)
''', {'a': (11, 49)},
  [('label * 2', 'quantity * 2'), ('quantity * 2)', 'label * 2)')],
  'Nhân chuỗi với 2 là viết chuỗi đó hai lần, nhân số với 2 mới là phép nhân.')

K('PY05', 'Có $a món, mỗi hộp chứa $b món.', '''
print($a // $b, $a % $b)
''', {'b': (4, 9), 'a': lambda r, p: p['b'] * r.randint(3, 8) + r.randint(1, p['b'] - 1)},
  [('$a // $b, $a % $b', '$a % $b, $a // $b'), ('$a // $b,', '$a // $b + 1,'), ('$a % $b', '$b - $a % $b')],
  '// cho số hộp đầy, % cho số món còn thừa sau khi xếp đầy các hộp đó.')

K('PY06', 'Đếm cả ký tự xuống dòng.', '''
note = "$a\\n$b"
print(len(note))
''', {'a': chon(1, MON), 'b': chon(1, ['Ít đá', 'Nhiều sữa', 'Mang đi', 'Không đường', 'Uống nóng', 'Thêm kem tươi'])},
  [('$a\\n', '$a'), ('$a\\n', '$a\\\\n'), ('len(note)', 'len(note.replace(" ", ""))')],
  'Trong chuỗi, \\n là MỘT ký tự xuống dòng, và len đếm cả nó lẫn dấu cách.')

K('PY07', 'Lấy một đoạn của mã đơn.', '''
code = $ma
print(code[$i:$j], code[-$k])
''', {'ma': lambda r, p: ''.join(r.sample('ABCDEHKMNPRSTVX', 3)) + ''.join(r.sample('23456789', 4)), 'i': (1, 2), 'j': (4, 5), 'k': (2, 3)},
  [('code[$i:$j]', 'code[$i:$j + 1]'), ('code[$i:$j]', 'code[$i - 1:$j]'), ('code[-$k]', 'code[$k]')],
  'Đoạn cắt lấy từ vị trí đầu và DỪNG TRƯỚC vị trí cuối; chỉ số âm đếm từ cuối chuỗi.')

K('PY08', 'Dọn tên món rồi cắt thành từng phần.', '''
raw = "  $a, $b , $c  "
parts = [x.strip() for x in raw.split(",")]
print(len(parts), parts[$i])
''', {'a': chon(1, MON), 'b': lambda r, p: r.choice([x for x in MON if x != p['a']]), 'c': lambda r, p: r.choice([x for x in MON if x not in (p['a'], p['b'])]), 'i': (0, 2)},
  [('parts[$i]', 'parts[$i - 1]'), ('len(parts)', 'len(raw.split())'), ('len(parts)', 'raw.count(",")')],
  'split(",") cắt ở mỗi dấu phẩy nên hai dấu phẩy cho ba phần; vị trí đếm từ 0.')

K('PY09', 'Mỗi đơn chỉ rơi vào một nhánh.', '''
total = $a
if total >= $lon:
    discount = $x
elif total >= $vua:
    discount = $y
else:
    discount = 0
print(total - discount)
''', {'vua': [80, 100, 120], 'lon': lambda r, p: p['vua'] + 100, 'a': lambda r, p: r.choice([p['lon'], p['vua'], p['lon'] + r.randint(3, 40), p['vua'] + r.randint(3, 40)]), 'x': [25, 30, 35], 'y': [10, 15, 12]},
  [('discount = $x', 'discount = $y'), ('discount = $y', 'discount = $x'), ('discount = $x', 'discount = $x + $y'), ('discount = $y', 'discount = 0'), ('total >= $lon', 'total > $lon')],
  'Python thử từ trên xuống và chỉ chạy nhánh ĐẦU TIÊN đúng; >= nhận cả trường hợp bằng.')

K('PY10', 'Thêm một phần tử rồi lấy phần tử cuối ra.', '''
values = $v
values.append($x)
values.insert(1, $y)
last = values.pop()
print(last, values)
''', {'v': day(3, 1, 9), 'x': (10, 19), 'y': (20, 29)},
  [('last = values.pop()', 'last = values[-1]'), ('values.insert(1, $y)', 'values.insert(0, $y)'), ('values.pop()', 'values.pop(0)')],
  'insert(1, …) đặt vào vị trí thứ hai; pop() vừa trả về phần tử cuối vừa xoá nó khỏi danh sách.')

K('PY11', 'Tuple được tách ra ba tên.', '''
order = ($a, $b, $c)
first, *rest = order
print(first, sum(rest), len(order))
''', {'a': (2, 9), 'b': (10, 19), 'c': (20, 29)},
  [('sum(rest)', 'sum(order)'), ('len(order)', 'len(rest)'), ('sum(rest)', 'rest[0]')],
  'first nhận phần tử đầu, *rest gom các phần tử CÒN LẠI; tuple order không đổi.')

K('PY12', 'Điểm của một người được sửa, một người được thêm.', '''
marks = {"A": $a, "B": $b}
marks["A"] = $c
marks["C"] = marks.get("D", $d)
print(len(marks), sum(marks.values()))
''', {'a': (2, 5), 'b': (6, 9), 'c': (10, 14), 'd': (1, 4)},
  [('marks["A"] = $c', 'marks["A2"] = $c'), ('marks["A"] = $c\n', ''), ('.get("D", $d)', '.get("D", 0)')],
  'Gán vào khoá đã có là thay giá trị, không thêm khoá; get trả giá trị dự phòng khi không có khoá.')

K('PY13', 'So sánh hai nhóm mã khách.', '''
morning = set($s)
evening = set($t)
print(len(morning & evening), len(morning | evening), len(morning - evening))
''', {'s': lambda r, p: r.sample(range(1, 12), r.randint(4, 6)), 't': lambda r, p: r.sample(p['s'], 2) + r.sample([x for x in range(1, 12) if x not in p['s']], r.randint(1, 4))},
  [('len(morning | evening)', 'len(morning) + len(evening)'), ('len(morning - evening)', 'len(evening - morning)'), ('len(morning & evening), len(morning | evening)', 'len(morning | evening), len(morning & evening)')],
  '& là phần chung, | là gộp lại và mỗi mã chỉ tính một lần, - là có ở nhóm trái mà không có ở nhóm phải.')

K('PY14', 'Biến tích luỹ chỉ cộng ở một số vòng.', '''
total = 0
for i in range($a, $b, $c):
    total += i
print(total)
''', {'a': (1, 4), 'c': (2, 3), 'b': lambda r, p: p['a'] + p['c'] * r.randint(3, 5)},
  [('range($a, $b, $c)', 'range($a, $b + 1, $c)'), ('range($a, $b, $c)', 'range($a, $b)'), ('total += i', 'total += 1')],
  'range dừng TRƯỚC số cuối và nhảy theo bước; mỗi vòng cộng chính giá trị i.')

K('PY15', 'Vòng lặp này có cả continue và break.', '''
total = 0
for x in $v:
    if x < 0:
        continue
    if x == 0:
        break
    total += x
print(total)
''', {'v': lambda r, p: [r.randint(2, 9), -r.randint(1, 9), r.randint(2, 9), 0, r.randint(10, 19)]},
  [('continue', 'break'), ('break', 'continue'), ('    if x < 0:\n        continue\n', '')],
  'Số âm chỉ bị bỏ qua ở vòng đó; gặp 0 thì vòng lặp dừng, nên số đứng sau 0 không được cộng.')

K('PY16', 'Hàm có một tham số mặc định.', '''
def total(price, amount=$m):
    return price * amount
print(total($a), total($b, $n))
''', {'m': (2, 4), 'a': (11, 19), 'b': (21, 29), 'n': (5, 7)},
  [('total($a)', 'total($a, 1)'), ('total($b, $n)', 'total($b)'), ('return price * amount', 'price * amount')],
  'Không truyền amount thì hàm dùng giá trị mặc định; có truyền thì dùng số được truyền.')

K('PY17', 'Biến trong hàm và biến ở ngoài cùng tên.', '''
count = $a
def add(n):
    count = $b + n
    return count
result = add($c)
print(count, result)
''', {'a': (1, 9), 'b': (20, 40), 'c': (3, 9)},
  [('print(count, result)', 'print(result, result)'), ('count = $b + n', 'count = $a + n'), ('print(count, result)', 'print(count, count)')],
  'count bên trong hàm là một biến khác, chỉ sống trong hàm; biến count ở ngoài không đổi.')

K('PY18', 'Một dòng trong dữ liệu không phải là số.', '''
total = 0
errors = 0
for text in $v:
    try:
        total += int(text)
    except ValueError:
        errors += 1
print(total, errors)
''', {'v': lambda r, p: r.sample([str(r.randint(3, 19)), str(r.randint(20, 39)), r.choice(['', 'hai', 'x4', '3.5']), str(r.randint(40, 59))], 4)},
  [('errors += 1', 'break'), ('errors += 1', 'errors += 1\n        break'), ('print(total, errors)', 'print(errors, total)')],
  'Dòng hỏng được đếm vào errors rồi vòng lặp chạy tiếp, nên các số đứng sau vẫn được cộng.')

# ───────────────────────────────── NumPy ─────────────────────────────────

K('NP02', 'Xem hai ô của dãy giá.', NP + '''
prices = np.array($v)
print(prices[$i], prices[-$j])
''', {'v': day(5, 11, 49), 'i': (1, 3), 'j': (1, 2)},
  [('prices[$i]', 'prices[$i - 1]'), ('prices[-$j]', 'prices[-$j - 1]'), ('prices[-$j]', 'prices[$j]')],
  'Chỉ số đếm từ 0; chỉ số âm đếm từ cuối, -1 là ô cuối.')

K('NP03', 'Mảng được tạo với kiểu số nguyên.', NP + '''
a = np.array($v)
b = a.astype(int)
print(b, b.sum())
''', {'v': lambda r, p: [r.randint(1, 9) + r.choice([.6, .7, .8, .9]), r.randint(1, 9) + r.choice([.2, .3]), r.randint(1, 9) + r.choice([.6, .9])]},
  [('a.astype(int)', 'np.round(a).astype(int)'), ('b.sum()', 'int(a.sum())')],
  'astype(int) bỏ phần thập phân, không làm tròn; tổng được tính trên các số đã bỏ.')

K('NP04', 'Tính tiền cho từng món.', NP + '''
cups = np.array($c)
price = np.array($g)
print(cups * price + $t)
''', {'c': day(3, 2, 9), 'g': day(3, 11, 25), 't': (1, 5)},
  [('cups * price + $t', '(cups * price).sum() + $t'), ('cups * price + $t', 'cups * (price + $t)'), (' + $t', '')],
  'Phép tính làm trên từng cặp phần tử cùng vị trí, rồi số lẻ được cộng vào MỌI phần tử.')

K('NP05', 'Tạo dãy số cách đều.', NP + '''
print(np.arange($a, $b, $c))
''', {'a': (1, 9), 'c': (2, 5), 'b': lambda r, p: p['a'] + p['c'] * r.randint(3, 4)},
  [('$a, $b, $c', '$a, $b + 1, $c'), ('$a, $b, $c', '$a + $c, $b + 1, $c'), ('$a, $b, $c', '0, $b, $c')],
  'arange lấy số đầu và dừng TRƯỚC số cuối.')

K('NP06', 'Bảng hai chiều có mấy hàng, mỗi hàng mấy số?', NP + '''
a = np.array($v)
print(len(a), len(a[0]), a[1][0])
''', {'v': lambda r, p: (lambda h, c, s: [s[i * c:i * c + c] for i in range(h)])(r.randint(2, 4), r.randint(2, 4), r.sample(range(10, 60), 16))},
  [('len(a), len(a[0])', 'len(a[0]), len(a)'), ('a[1][0]', 'a[0][1]'), ('len(a),', 'a.size,')],
  'Mỗi danh sách con là một hàng: len(a) đếm hàng, len(a[0]) đếm số trong một hàng.')

K('NP07', 'Đọc hình dạng của bảng.', NP + '''
a = np.zeros(($h, $c))
print(a.shape, a.ndim, a.size)
''', {'h': (2, 6), 'c': lambda r, p: r.choice([x for x in range(2, 8) if x != p['h']])},
  [('a.shape, a.ndim, a.size', 'a.T.shape, a.ndim, a.size'), ('a.size', 'len(a)'), ('a.ndim', 'len(a)')],
  'shape là (số hàng, số cột), ndim là số chiều, size là tổng số ô.')

K('NP08', 'Xếp một dãy thành bảng rồi đọc một ô.', NP + '''
a = np.arange($d, $d + 12).reshape($h, -1)
print(a.shape, a[1, 0])
''', {'d': (1, 9), 'h': [2, 3, 4, 6]},
  [('a[1, 0]', 'a[0, 1]'), ('a.shape', 'a.T.shape'), ('a[1, 0]', 'a[1, 0] + 1')],
  'reshape xếp lần lượt hết hàng này sang hàng khác; -1 để NumPy tự tính số cột.')

K('NP09', 'Mỗi hàng là một quán, mỗi cột là một ngày.', NP + '''
a = np.array($v)
print(a[:, $j])
''', {'v': lambda r, p: (lambda s: [s[0:3], s[3:6], s[6:9]])(r.sample(range(10, 60), 9)), 'j': (0, 2)},
  [('a[:, $j]', 'a[$j, :]'), ('a[:, $j]', 'a[:, $j - 1]'), ('a[:, $j]', 'a[$j - 1, :]')],
  'Dấu : ở vị trí hàng nghĩa là lấy mọi hàng, nên a[:, j] là một CỘT.')

K('NP10', 'Tồn kho có lần nhập và lần xuất.', NP + '''
a = np.array($v)
print(a.sum(), a.max())
''', {'v': lambda r, p: [r.randint(8, 19), -r.randint(2, 7), r.randint(20, 30), -r.randint(8, 19)]},
  [('a.sum()', 'np.abs(a).sum()'), ('a.max()', 'np.abs(a).min()'), ('a.max()', 'a[0]')],
  'sum cộng cả số âm, tức là trừ đi; max là phần tử lớn nhất, không phải phần tử đầu.')

K('NP11', 'Mỗi hàng là một quán, mỗi cột là một ngày.', NP + '''
a = np.array($v)
print(a.sum(axis=0))
''', {'v': lambda r, p: [r.sample(range(1, 30), 3), r.sample(range(1, 30), 3)]},
  [('axis=0', 'axis=1'), ('a.sum(axis=0)', 'a.sum()'), ('a.sum(axis=0)', 'a.max(axis=0)')],
  'axis=0 cộng dọc xuống qua các hàng, nên ra một tổng cho MỖI CỘT.')

K('NP12', 'Mỗi hàng là một quán, mỗi cột là một ngày.', NP + '''
a = np.array($v)
print(a.sum(axis=1), a.sum(axis=1).max())
''', {'v': lambda r, p: [r.sample(range(1, 30), 2), r.sample(range(1, 30), 2), r.sample(range(1, 30), 2)]},
  [('print(a.sum(axis=1), a.sum(axis=1).max())', 'print(a.sum(axis=0), a.sum(axis=0).max())'), ('a.sum(axis=1).max()', 'a.max()'), ('a.sum(axis=1).max()', 'a.sum()')],
  'axis=1 cộng ngang trong từng hàng: một tổng cho mỗi quán, rồi max chọn tổng lớn nhất.')

K('NP13', 'Đếm số ngày đạt mức.', NP + '''
sales = np.array($v)
mask = sales >= $m
print(mask.sum(), sales[mask].sum())
''', {'m': [20, 25, 30], 'v': lambda r, p: tron(r, [p['m']] + r.sample(range(8, p['m']), r.randint(1, 3)) + r.sample(range(p['m'] + 1, 49), r.randint(1, 3)))},
  [('>= $m', '> $m'), ('mask.sum()', 'len(mask)'), ('>= $m', '< $m')],
  'So sánh cho một dãy True/False; cộng nó là đếm số True, và >= nhận cả ngày vừa đúng mức.')

K('NP14', 'Chỉ giữ những đơn thoả cả hai điều kiện.', NP + '''
a = np.array($v)
print(a[(a > $t) & (a < $c)])
''', {'t': (5, 9), 'c': (18, 24), 'v': lambda r, p: r.sample([p['t'], p['c']] + r.sample(range(p['t'] + 1, p['c']), 2) + [r.randint(1, 4), r.randint(26, 39)], 6)},
  [('(a > $t) & (a < $c)', '(a >= $t) & (a <= $c)'), (' & (a < $c)', ''), ('(a > $t) & (a < $c)', '(a < $t) | (a > $c)')],
  '& đòi cả hai điều kiện cùng đúng, > và < không lấy hai số ở biên, và thứ tự ban đầu được giữ.')

K('NP15', 'Giới hạn điểm sau khi cộng thưởng.', NP + '''
a = np.array($v)
print(np.clip(a + $t, $x, 10))
''', {'t': (2, 3), 'x': (4, 5), 'v': day(3, 0, 9)},
  [('np.clip(a + $t, $x, 10)', 'a + $t'), ('np.clip(a + $t, $x, 10)', 'np.clip(a, $x, 10)'), ('np.clip(a + $t, $x, 10)', 'np.clip(a, $x, 10) + $t')],
  'Cộng trước rồi mới giới hạn: số dưới mức sàn thành mức sàn, số trên 10 thành 10.')

K('NP16', 'Điểm có trọng số theo tín chỉ.', NP + '''
marks = np.array([$a, $b])
credits = np.array([$x, $y])
print(np.average(marks, weights=credits))
''', {'a': (4, 6), 'b': (8, 10), 'x': (1, 2), 'y': lambda r, p: r.choice([{1: 3, 2: 6}[p['x']], {1: 1, 2: 2}[p['x']] * 4])},
  [('np.average(marks, weights=credits)', 'marks.mean()'), ('weights=credits', 'weights=credits[::-1]'), ('np.average(marks, weights=credits)', '(marks * credits).mean()')],
  'Mỗi điểm nhân với tín chỉ của nó, cộng lại, rồi chia cho TỔNG tín chỉ.')

K('NP17', 'Một ngày chưa có số liệu.', NP + '''
a = np.array([$a, np.nan, $b, $c])
print(np.nanmean(a), np.isnan(a).sum())
''', {'a': (1, 9), 'b': (10, 19), 'c': lambda r, p: 3 * r.randint(10, 24) - p['a'] - p['b']},
  [('np.nanmean(a)', 'np.nansum(a) / 4'), ('np.nanmean(a)', 'a.mean()'), ('np.nanmean(a)', 'np.nansum(a)')],
  'nanmean bỏ ô thiếu ra khỏi cả tổng lẫn số ô, nên chia cho 3 chứ không chia cho 4.')

K('NP18', 'Một dãy hai số cộng vào bảng hai cột.', NP + '''
a = np.array($v)
b = np.array($t)
print((a + b)[1])
''', {'v': lambda r, p: [r.sample(range(1, 9), 2), r.sample(range(10, 19), 2), r.sample(range(20, 29), 2)], 't': day(2, 30, 59)},
  [('(a + b)[1]', '(a + b[::-1])[1]'), ('(a + b)[1]', '(a + b)[0]'), ('(a + b)[1]', 'a[1] + b[1]')],
  'Dãy b được dùng lại cho từng hàng: số đầu cộng vào cột đầu, số sau cộng vào cột sau.')

K('NP19', 'Đoạn cắt có chung ô nhớ với mảng gốc không?', NP + '''
a = np.array($v)
b = a[:2]
c = a[:2].copy()
b[0] = $x
c[1] = $y
print(a)
''', {'v': day(3, 10, 39), 'x': (50, 69), 'y': (70, 99)},
  [('b[0] = $x\n', ''), ('c = a[:2].copy()', 'c = a[:2]'), ('b[0] = $x\nc[1] = $y', 'a[1] = $y')],
  'Đoạn cắt là view: sửa nó là sửa mảng gốc. copy() tạo bản riêng, sửa bản đó không đụng tới a.')

K('NP22', 'Khoảng của số ngẫu nhiên.', NP + '''
rng = np.random.default_rng($s)
x = rng.integers($a, $b, size=5000)
print(x.min(), x.max())
''', {'s': (1, 99), 'a': (1, 9), 'b': lambda r, p: p['a'] + r.randint(4, 9)},
  [('x.max()', 'x.max() + 1'), ('x.min()', 'x.min() + 1'), ('x.min(), x.max()', '0, x.max()')],
  'integers(a, b) lấy từ a tới TRƯỚC b; với 5000 số thì cả hai đầu của khoảng đó đều xuất hiện.')

K('NP23', 'Mỗi hàng là một bài, mỗi cột là một bạn.', NP + '''
marks = np.array([[$a, $b], [np.nan, $c]])
print(np.nanmean(marks, axis=0))
''', {'a': (4, 9), 'b': [4, 6, 8], 'c': [5, 7, 9]},
  [('axis=0', 'axis=1'), ('np.nanmean(marks, axis=0)', 'np.nansum(marks, axis=0) / 2'), ('np.nanmean(marks, axis=0)', 'marks.mean(axis=0)')],
  'axis=0 cho mỗi cột một trung bình; cột có ô thiếu thì chỉ chia cho số điểm đã có.')

# ───────────────────────────────── pandas ─────────────────────────────────

K('PD01', 'Một cột số cốc, mỗi hàng có một nhãn.', PD + '''
cups = pd.Series($v, index=["a", "b", "c", "d"])
print(cups["c"], cups.iloc[1], cups.index[-1])
''', {'v': day(4, 5, 40)},
  [('cups["c"]', 'cups["b"]'), ('cups.iloc[1]', 'cups.iloc[0]'), ('cups.index[-1]', 'cups.iloc[-1]')],
  'cups["c"] tìm theo nhãn, iloc[1] lấy vị trí thứ hai, còn index chứa nhãn chứ không chứa số cốc.')

K('PD02', 'Đọc kích thước của một bảng nhỏ.', PD + '''
df = pd.DataFrame({"mon": $m, "so_coc": $c})
print(df.shape, df["so_coc"].sum())
''', {'n': (3, 5), 'm': lambda r, p: r.sample(MON, p['n']), 'c': lambda r, p: r.sample(range(2, 20), p['n'])},
  [('df.shape', 'df.T.shape'), ('df.shape', 'df.size'), ('df["so_coc"].sum()', 'len(df)')],
  'shape là (số hàng, số cột), không đếm hàng tiêu đề.')

K('PD03', 'loc tìm theo nhãn, iloc tìm theo vị trí.', PD + '''
df = pd.DataFrame({"ten": $t, "don": $d}, index=[3, 1, 2])
print(df.loc[1, "ten"], df.iloc[2, 1])
''', {'t': chon(3, TEN), 'd': day(3, 2, 19)},
  [('df.loc[1, "ten"]', 'df.iloc[0, 0]'), ('df.iloc[2, 1]', 'df.loc[1, "don"]'), ('df.loc[1, "ten"]', 'df.loc[2, "ten"]')],
  'loc[1] là hàng mang nhãn 1, ở đây đứng thứ hai; iloc[2] là hàng thứ ba, bất kể nhãn.')

K('PD04', 'Hai cột xếp khác thứ tự.', PD + '''
thu = pd.Series([$a, $b], index=["A", "B"])
chi = pd.Series([$x, $y], index=["B", "A"])
print((thu - chi).to_dict())
''', {'a': (80, 99), 'b': (60, 79), 'x': (10, 29), 'y': (30, 49)},
  [('(thu - chi).to_dict()', '{"A": $a - $x, "B": $b - $y}'), ('(thu - chi)', '(thu + chi)')],
  'pandas ghép theo NHÃN trước khi tính, không ghép theo vị trí.')

K('PD05', 'Lọc đơn từ mức này trở lên.', PD + '''
df = pd.DataFrame({"don": ["A", "B", "C", "D"], "tien": $v})
big = df[df["tien"] >= $m]
print(big["don"].tolist(), len(big))
''', {'m': [100, 120, 150], 'v': lambda r, p: r.sample([p['m'], p['m'] + r.randint(5, 80), p['m'] - r.randint(5, 60), r.choice([p['m'] + 90, p['m'] - 70])], 4)},
  [('>= $m', '> $m'), ('>= $m', '< $m'), ('len(big)', 'len(df)')],
  'Chỉ giữ hàng mà điều kiện đúng, và >= nhận cả đơn vừa đúng mức.')

K('PD06', 'Thêm cột rồi sửa một ô.', PD + '''
df = pd.DataFrame({"so_coc": [$a, $b], "gia": [$x, $y]})
df["tien"] = df["so_coc"] * df["gia"]
df.loc[0, "so_coc"] = $c
print(df["tien"].tolist())
''', {'a': (2, 5), 'b': (2, 5), 'x': (10, 19), 'y': (20, 29), 'c': (6, 9)},
  [('print(df["tien"].tolist())', 'print((df["so_coc"] * df["gia"]).tolist())'), ('df["so_coc"] * df["gia"]', 'df["so_coc"] + df["gia"]'), ('df.loc[0, "so_coc"]', 'df["so_coc"]')],
  'Cột tien được tính lúc gán; sửa so_coc sau đó không làm nó tính lại.')

K('PD08', 'Hai ngày chưa có số liệu.', PD + '''
nhiet_do = pd.Series($v)
print(nhiet_do.isna().sum(), nhiet_do.count(), nhiet_do.mean())
''', {'v': lambda r, p: (lambda a, b: r.sample([a, b, 3 * r.randint(18, 29) - a - b, None, None], 5))(r.randint(18, 22), r.randint(23, 26))},
  [('nhiet_do.count()', 'len(nhiet_do)'), ('nhiet_do.mean()', 'nhiet_do.fillna(0).mean()'), ('nhiet_do.isna().sum(), nhiet_do.count()', 'nhiet_do.count(), nhiet_do.isna().sum()')],
  'count chỉ đếm ô có giá trị, và mean cũng chỉ chia cho số ô đó.')

K('PD09', 'Cùng một món được gõ nhiều kiểu.', PD + '''
mon = pd.Series($v)
sach = mon.str.strip().str.lower()
print(mon.nunique(), sach.value_counts().to_dict())
''', {'v': lambda r, p: (lambda a, b, c: r.sample([a, a.upper(), ' ' + a, b, b + ' ', c][:r.randint(4, 6)], 4) + [a.lower()] * r.randint(1, 2))(*r.sample(['Latte', 'Mocha', 'Cacao', 'Matcha'], 3))},
  [('.str.strip().str.lower()', '.str.lower()'), ('.str.strip().str.lower()', '.str.strip()'), ('mon.nunique()', 'len(mon)'), ('mon.nunique()', 'sach.nunique()')],
  'Khác chữ hoa hay thừa dấu cách là hai giá trị khác nhau, cho tới khi strip và lower đưa chúng về một dạng.')

K('PD10', 'Đơn bị ghi trùng.', PD + '''
df = pd.DataFrame({"don": $d, "tien": $t})
print(df.duplicated().sum(), df.drop_duplicates()["tien"].sum())
''', {'x': day(3, 10, 40), 'd': lambda r, p: ['A', 'A', 'B', 'C', 'C'], 't': lambda r, p: [p['x'][0], p['x'][0], p['x'][1], p['x'][2], r.choice([p['x'][2], p['x'][2] + 5])]},
  [('df.drop_duplicates()["tien"].sum()', 'df["tien"].sum()'), ('df.duplicated().sum()', 'df.duplicated(keep=False).sum()'), ('df.duplicated().sum(), df.drop_duplicates()', 'df.duplicated("don").sum(), df.drop_duplicates("don")')],
  'Chỉ tính là trùng khi MỌI cột giống nhau, và lần xuất hiện đầu tiên được giữ lại.')

K('PD11', 'Sắp quán theo doanh thu.', PD + '''
df = pd.DataFrame({"quan": ["A", "B", "C", "D"], "thu": $v})
print(df.sort_values("thu", ascending=False)["quan"].tolist()[:3])
print(df["quan"].tolist()[0])
''', {'v': day(4, 10, 99)},
  [('ascending=False', 'ascending=True'), ('df.sort_values("thu", ascending=False)["quan"]', 'df["quan"]')],
  'ascending=False xếp từ lớn tới nhỏ và trả về bảng MỚI; df ban đầu giữ nguyên thứ tự.')

K('PD12', 'Tệp CSV có ô ghi chữ thay cho số.', PD + '''from io import StringIO
text = "don,tien\\n001,$a\\n002,missing\\n003,$b\\n"
df = pd.read_csv(StringIO(text), dtype={"don": str}, na_values=["missing"])
print(df["don"].iloc[2], df["tien"].sum(), df["tien"].count())
''', {'a': (10, 49), 'b': (50, 99)},
  [('df["don"].iloc[2]', 'int(df["don"].iloc[2])'), ('df["tien"].count()', 'len(df)'), ('df["tien"].sum()', 'df["tien"].mean()')],
  'dtype str giữ số 0 ở đầu mã; ô "missing" thành ô thiếu nên không vào tổng và không được đếm.')

K('PD14', 'Cộng tiền theo từng quán.', PD + '''
df = pd.DataFrame({"quan": ["A", "B", "A", "B", "A"], "tien": $v})
print(df.groupby("quan")["tien"].sum().to_dict())
''', {'v': day(5, 5, 40)},
  [('.sum()', '.max()'), ('.sum()', '.last()'), ('.sum()', '.count()')],
  'groupby gom các hàng cùng quán lại rồi mới cộng, nên mỗi quán còn một số.')

K('PD15', 'transform trả về bao nhiêu số?', PD + '''
df = pd.DataFrame({"quan": ["A", "B", "A"], "tien": $v})
print(df.groupby("quan")["tien"].transform("sum").tolist())
''', {'v': day(3, 5, 60)},
  [('.transform("sum")', '.sum()'), ('.transform("sum")', '.transform("max")'), ('.transform("sum")', '.cumsum()')],
  'transform giữ nguyên số hàng: mỗi hàng nhận tổng của nhóm chứa nó.')

K('PD16', 'Nối đơn hàng với bảng khách.', PD + '''
don = pd.DataFrame({"khach": $k, "tien": $t})
khach = pd.DataFrame({"khach": [1, 2, 3], "ten": $n})
j = don.merge(khach, on="khach", how="left")
print(len(j), j["ten"].isna().sum(), j["ten"].iloc[0])
''', {'k': lambda r, p: [r.randint(1, 3)] + r.sample([1, 2, 4, 5], r.randint(2, 4)), 't': lambda r, p: r.sample(range(10, 60), len(p['k'])), 'n': chon(3, TEN)},
  [('how="left"', 'how="inner"'), ('how="left"', 'how="outer"'), ('j["ten"].iloc[0]', 'khach["ten"].iloc[0]')],
  'how="left" giữ mọi đơn; đơn của khách không có trong bảng thì ô tên bị thiếu.')

K('PD17', 'Mã khách bị lặp ở cả hai bảng.', PD + '''
a = pd.DataFrame({"k": $a})
b = pd.DataFrame({"k": $b})
print(len(a), len(a.merge(b, on="k")))
''', {'a': lambda r, p: [1] * r.randint(2, 4) + [2] * r.randint(1, 3), 'b': lambda r, p: [1] * r.randint(2, 4) + [2] * r.randint(1, 2)},
  [('len(a.merge(b, on="k"))', 'len(a)'), ('len(a.merge(b, on="k"))', 'len(a) + len(b)'), ('len(a.merge(b, on="k"))', 'len(a) * len(b)')],
  'Với mỗi mã, mọi hàng bên trái ghép với mọi hàng bên phải: số hàng là tích của hai số lần lặp, rồi cộng các mã lại.')

K('PD18', 'Ghép hai lô mà không đánh lại số hàng.', PD + '''
a = pd.DataFrame({"tien": $a})
b = pd.DataFrame({"tien": $b})
x = pd.concat([a, b])
print(x.index.tolist(), x["tien"].iloc[$i])
''', {'a': lambda r, p: r.sample(range(10, 40), r.randint(2, 3)), 'b': lambda r, p: r.sample(range(41, 70), r.randint(2, 3)), 'i': (1, 3)},
  [('pd.concat([a, b])', 'pd.concat([a, b], ignore_index=True)'), ('x["tien"].iloc[$i]', 'x["tien"].iloc[$i - 1]'), ('pd.concat([a, b])', 'pd.concat([b, a])')],
  'concat giữ nhãn cũ của từng bảng nên nhãn bị lặp; muốn đánh lại thì phải thêm ignore_index=True.')

K('PD20', 'Bảng tổng theo quán và tháng.', PD + '''
df = pd.DataFrame({"quan": ["A", "A", "B"], "thang": [1, 1, 2], "tien": $v})
t = df.pivot_table(index="quan", columns="thang", values="tien", aggfunc="sum", fill_value=0)
print(t.loc["A", 1], t.loc["A", 2], t.loc["B", 2])
''', {'v': day(3, 10, 60)},
  [('aggfunc="sum"', 'aggfunc="max"'), ('t.loc["A", 2]', 't.loc["B", 2]'), ('aggfunc="sum"', 'aggfunc="count"')],
  'Mỗi ô là tổng của các hàng cùng quán và cùng tháng; cặp không có hàng nào thì nhận fill_value.')

K('PD21', 'Tính khoảng giữa hai ngày.', PD + '''
a = pd.to_datetime("$d/$t/2026", format="%d/%m/%Y")
b = a + pd.Timedelta(days=$n)
print(b.strftime("%Y-%m-%d"), (b - a).days)
''', {'d': (10, 12), 't': [2, 3, 4, 5], 'n': (3, 15)},
  [('format="%d/%m/%Y"', 'format="%m/%d/%Y"'), ('(b - a).days', '(b - a).days + 1'), ('a + pd.Timedelta(days=$n)', 'a + pd.Timedelta(days=$n - 1)')],
  'format nói rõ ngày đứng trước tháng; hiệu hai ngày đếm số ngày trôi qua, không đếm cả hai đầu.')

K('PD24', 'Trung bình trượt của hai ngày liền nhau.', PD + '''
s = pd.Series($v)
m = s.rolling(2).mean()
print(m.isna().sum(), m.dropna().tolist())
''', {'v': day(4, 10, 40, 2)},
  [('rolling(2)', 'rolling(3)'), ('s.rolling(2).mean()', 's.rolling(2).sum()'), ('rolling(2)', 'rolling(2, min_periods=1)')],
  'Ngày đầu chưa đủ hai số nên bị trống; từ ngày thứ hai, mỗi số là trung bình của ngày đó và ngày trước.')

# ────────────────────────────── Trực quan hoá ──────────────────────────────

K('VZ02', 'Vẽ hai lần trên cùng một trục.', PLT + '''
ax.plot([1, 2, 3], $a, label="A")
ax.plot([1, 2, 3], $b, label="B")
print(len(fig.axes), len(ax.lines), ax.lines[1].get_ydata().tolist())
''', {'a': day(3, 5, 20), 'b': day(3, 21, 40)},
  [('ax.lines[1]', 'ax.lines[0]'), ('len(fig.axes)', 'len(ax.lines)'), ('len(ax.lines)', 'len(fig.axes)')],
  'Hình có một trục; mỗi lần gọi plot thêm một đường vào trục đó, đường thứ hai ở vị trí 1.')

K('VZ03', 'Dữ liệu của đường vẽ có một ngày bị thiếu.', 'import numpy as np\n' + PLT + '''
line, = ax.plot([1, 2, 3, 4], [$a, np.nan, $b, $c])
y = line.get_ydata()
print(len(y), int(np.isnan(y).sum()), float(np.nanmax(y)))
''', {'a': (5, 15), 'b': (16, 30), 'c': (5, 15)},
  [('len(y)', 'int(np.isfinite(y).sum())'), ('np.nanmax(y)', 'np.nanmin(y)'), ('int(np.isnan(y).sum())', '0')],
  'Điểm thiếu vẫn nằm trong dữ liệu của đường, chỉ là chỗ đó đường bị đứt.')

K('VZ04', 'Đọc chiều cao của các cột.', PLT + '''
bars = ax.bar($m, $v)
heights = [b.get_height() for b in bars]
print(len(heights), max(heights), sum(heights))
''', {'m': chon(3, MON), 'v': day(3, 5, 50)},
  [('max(heights)', 'heights[0]'), ('sum(heights)', 'sum(heights) / 3'), ('max(heights)', 'heights[-1]'), ('max(heights)', 'min(heights)')],
  'Mỗi món là một cột, và chiều cao cột chính là số được truyền vào.')

K('VZ05', 'Đọc lại các điểm đã vẽ.', PLT + '''
points = ax.scatter($x, $y)
xy = points.get_offsets()
print(xy.shape, xy[1].tolist())
''', {'x': day(4, 1, 9), 'y': day(4, 10, 40)},
  [('xy.shape', 'xy.T.shape'), ('xy[1].tolist()', 'xy[1].tolist()[::-1]'), ('xy[1]', 'xy[0]')],
  'Mỗi hàng là một điểm gồm (x, y), nên bốn điểm cho bốn hàng hai cột.')

K('VZ06', 'Đếm số người chờ trong từng khoảng.', PLT + '''
counts, edges, bars = ax.hist($v, bins=[0, 3, 6, 9])
print(counts.astype(int).tolist(), len(edges))
''', {'v': lambda r, p: sorted([3, 6][:r.randint(1, 2)] + [r.randint(0, 8) for _ in range(r.randint(4, 6))])},
  [('print(counts.astype(int).tolist(), len(edges))', 'print(counts.astype(int).tolist()[::-1], len(edges))'), ('len(edges)', 'len(counts)'), ('print(', 'counts, _, _ = ax.hist($v, bins=[0, 3.5, 6.5, 9])\nprint(')],
  'Khoảng nhận đầu trái và không nhận đầu phải, nên 3 thuộc khoảng thứ hai; ba khoảng có bốn mốc.')

K('VZ07', 'Đường giữa hộp nằm ở đâu?', PLT + '''
box = ax.boxplot($v)
print(float(box["medians"][0].get_ydata()[0]))
''', {'v': lambda r, p: r.sample(sorted(r.sample(range(2, 20), 4)) + [r.randint(40, 60)], 5)},
  [('float(box["medians"][0].get_ydata()[0])', 'float(sum($v) / 5)'), ('float(box["medians"][0].get_ydata()[0])', 'float($v[2])'), ('float(box["medians"][0].get_ydata()[0])', 'float(max($v))')],
  'Đường giữa hộp là trung vị: số đứng giữa sau khi XẾP thứ tự, không bị một số quá lớn kéo lệch.')

K('VZ08', 'Bảng màu nhận một ma trận.', 'import numpy as np\n' + PLT + '''
im = ax.imshow(np.array($v))
print(im.get_array().shape, im.get_clim())
''', {'v': lambda r, p: [r.sample(range(1, 40), 3), r.sample(range(1, 40), 3)]},
  [('im.get_array().shape', 'im.get_array().T.shape'), ('im.get_clim()', '(0, im.get_clim()[1])')],
  'Ma trận hai hàng ba cột; khi không khai vmin, vmax thì thang màu chạy từ số nhỏ nhất tới số lớn nhất.')

K('VZ09', 'Đọc lại chữ trên hình.', PLT + '''
ax.plot([1, 2], [$a, $b])
ax.set(xlabel=$x, ylabel=$y)
for level in $m:
    ax.axhline(level)
print(ax.get_ylabel(), len(ax.lines))
''', {'a': (5, 9), 'b': (10, 19), 'm': lambda r, p: r.sample(range(5, 16), r.randint(1, 5)), 'x': ['Ngày', 'Tuần', 'Tháng', 'Quý', 'Ca làm'], 'y': ['Số cốc', 'Doanh thu (nghìn)', 'Số đơn', 'Phút chờ', 'Số khách', 'Tiền nguyên liệu', 'Số bánh', 'Giờ mở cửa', 'Lượt đánh giá']},
  [('ax.get_ylabel()', 'ax.get_xlabel()'), ('len(ax.lines)', 'len(ax.lines) - len($m)'), ('len(ax.lines)', 'len($m)')],
  'ylabel là nhãn trục đứng; mỗi đường mốc axhline cũng là một đường nằm trong ax.lines.')

K('VZ10', 'Mỗi đường một kiểu chấm.', PLT + '''
for name, mark in zip($n, $k):
    ax.plot([1, 2], [1, 2], marker=mark, label=name)
ax.legend()
print([t.get_text() for t in ax.get_legend().get_texts()], ax.lines[-1].get_marker())
''', {'n': chon(3, MON), 'k': chon(3, ['o', 's', '^', 'x', 'D'])},
  [('ax.lines[-1]', 'ax.lines[0]'), ('ax.get_legend().get_texts()]', 'ax.get_legend().get_texts()[::-1]]')],
  'Chú giải xếp theo thứ tự các lần gọi plot, và lines[-1] là đường vẽ sau cùng.')

K('VZ11', 'Trục đứng không bắt đầu từ 0.', PLT + '''
ax.bar(["A", "B"], [$a, $b])
ax.set_ylim($d, $c)
low, high = ax.get_ylim()
print(float($b - $a), float(($b - low) / ($a - low)))
''', {'d': [80, 90], 'a': lambda r, p: p['d'] + r.choice([2, 4, 5]), 'b': lambda r, p: p['d'] + r.choice([8, 10, 12]), 'c': lambda r, p: p['d'] + 20},
  [('($b - low) / ($a - low)', 'round($b / $a, 2)'), ('($b - low) / ($a - low)', '($a - low) / ($b - low)'), ('float($b - $a)', 'float($b - low)')],
  'Mắt so chiều cao phần nhìn thấy, tính từ đáy trục; đáy không phải 0 thì tỉ lệ nhìn thấy lớn hơn tỉ lệ thật.')

K('VZ12', 'Một hình nhiều ô.', '''import matplotlib.pyplot as plt
fig, axes = plt.subplots($h, $c)
axes[$i, $j].plot([1, 2], [3, 4])
print(axes.shape, len(fig.axes), sum(len(a.lines) for a in axes.flat))
''', {'h': (2, 4), 'c': lambda r, p: r.choice([x for x in (2, 3, 4, 5) if x != p['h']]), 'i': (0, 1), 'j': (0, 1)},
  [('axes.shape', 'axes.T.shape'), ('len(fig.axes)', '1'), ('sum(len(a.lines) for a in axes.flat)', 'len(fig.axes)')],
  'subplots(hàng, cột) tạo đủ mọi ô; chỉ ô được gọi plot mới có đường.')

K('VZ13', 'Thanh sai số quanh hai trung bình.', '''
mean = $m
sd = $s
low = [a - b for a, b in zip(mean, sd)]
high = [a + b for a, b in zip(mean, sd)]
print(low, high, max(low) <= min(high))
''', {'m': lambda r, p: [r.randint(10, 14), r.randint(17, 22)], 's': lambda r, p: [r.randint(1, 5), r.randint(1, 5)]},
  [('[a + b for a, b in zip(mean, sd)]', 'mean'), ('max(low) <= min(high)', 'max(low) > min(high)'), ('[a - b for a, b in zip(mean, sd)]', 'mean')],
  'Thanh sai số chạy từ trung bình trừ sai số tới trung bình cộng sai số; hai thanh chồng nhau khi đáy cao nhất không vượt đỉnh thấp nhất.')

K('VZ14', 'Kích thước ảnh khi xuất PNG.', '''import matplotlib.pyplot as plt
from io import BytesIO
from PIL import Image
fig, ax = plt.subplots(figsize=($w, $h))
out = BytesIO()
fig.savefig(out, format="png", dpi=$d)
print(Image.open(out).size)
''', {'w': (5, 8), 'h': (2, 4), 'd': [50, 80, 100, 120]},
  [('Image.open(out).size', 'Image.open(out).size[::-1]'), ('dpi=$d', 'dpi=$d * 2'), ('Image.open(out).size', '($w, $h)')],
  'Số điểm ảnh bằng số inch nhân dpi, chiều rộng đứng trước.')

K('VZ15', 'Gộp dữ liệu trước rồi mới vẽ.', PD + PLT + '''
df = pd.DataFrame({"mon": ["Latte", "Mocha", "Latte"], "tien": $v})
df.groupby("mon")["tien"].sum().plot.bar(ax=ax)
print(len(ax.patches), [int(p.get_height()) for p in ax.patches])
''', {'v': day(3, 10, 60)},
  [('df.groupby("mon")["tien"].sum()', 'df["tien"]'), ('.sum()', '.max()'), ('for p in ax.patches]', 'for p in ax.patches][::-1]')],
  'Sau groupby chỉ còn một số cho mỗi món, nên có hai cột, xếp theo tên món.')

K('VZ24', 'Tỉ lệ khiếu nại phải chia cho đúng tổng.', '''
complaints = {"A": $a, "B": $b}
orders = {"A": $x, "B": $y}
rate = {k: complaints[k] / orders[k] * 100 for k in orders}
print(max(complaints, key=complaints.get), max(rate, key=rate.get), rate["$q"])
''', {'x': [200, 400, 500, 800], 'a': lambda r, p: p['x'] // 100 * r.randint(2, 12), 'y': [100, 300, 600, 1000], 'b': lambda r, p: p['y'] // 100 * r.randint(2, 12), 'q': ['A', 'B']},
  [('max(rate, key=rate.get)', 'max(complaints, key=complaints.get)'), ('rate["$q"]', 'complaints["$q"]'), ('complaints[k] / orders[k] * 100', 'complaints[k] / sum(complaints.values()) * 100')],
  'Nhiều khiếu nại nhất chưa chắc tỉ lệ cao nhất: phải chia số khiếu nại cho số đơn của CHÍNH quán đó.')

K('VZ25', 'Mỗi khung hình hiện thêm một điểm.', PLT + '''
line, = ax.plot([], [])
y = $v
def update(frame):
    line.set_data(range(frame + 1), y[:frame + 1])
for frame in range($n):
    update(frame)
print(list(line.get_ydata()))
''', {'v': day(5, 1, 30), 'n': (2, 4)},
  [('range($n)', 'range($n + 1)'), ('range($n)', 'range($n - 1)'), ('y[:frame + 1]', 'y[frame:]')],
  'range(n) dừng ở khung n - 1, và khung đó hiện n điểm đầu; mỗi lần cập nhật thay toàn bộ dữ liệu của đường.')

K('VZ27', 'Cột chồng: phần sau đứng trên phần trước.', PLT + '''
ax.bar(["Tổng"], [$a])
top = ax.bar(["Tổng"], [$b], bottom=[$a])[0]
print(top.get_y(), top.get_height(), top.get_y() + top.get_height())
''', {'a': (30, 60), 'b': (10, 29)},
  [('print(top.get_y(),', 'print(0,'), (' + top.get_height())', ')'), (' top.get_height(),', ' top.get_y() + top.get_height(),')],
  'bottom là chỗ phần sau bắt đầu, còn chiều cao của nó vẫn là số của riêng nó.')

# ──────────────────────────── Python ứng dụng ────────────────────────────

K('SY01', 'Cộng ngày qua tháng khác.', '''
from datetime import datetime, timedelta
start = datetime.strptime("2024-$t-$d", "%Y-%m-%d")
end = start + timedelta(days=$n)
print(end.strftime("%d/%m"), (end - start).days)
''', {'t': ['02', '04', '06', '08'], 'd': (24, 28), 'n': (6, 12)},
  [('timedelta(days=$n)', 'timedelta(days=$n - 1)'), ('timedelta(days=$n)', 'timedelta(days=$n + 1)'), ('"%d/%m"', '"%m/%d"')],
  'timedelta tự tính số ngày của từng tháng, kể cả tháng 2 năm nhuận 2024 có 29 ngày.')

K('SY02', 'Đếm món bán ra.', '''
from collections import Counter
orders = $v
counts = Counter(orders)
print(counts.most_common(1), counts["$z"], len(counts))
''', {'m': chon(4, ['trà', 'latte', 'mocha', 'cacao', 'matcha']), 'v': lambda r, p: tron(r, [p['m'][0]] * r.randint(3, 4) + [p['m'][1]] * r.randint(1, 2) + p['m'][2:r.randint(2, 4)]), 'z': lambda r, p: r.choice(['nước', p['m'][1]])},
  [('len(counts)', 'len(orders)'), ('counts.most_common(1)', '[(orders[0], 1)]'), ('counts.most_common(1)', 'counts.most_common(1)[0][0]')],
  'most_common(1) là danh sách chứa một cặp (món, số lần); món chưa có thì Counter trả 0, không báo lỗi.')

K('SY03', 'Tìm mọi mã có đúng ba chữ số.', r'''
import re
text = $s
print(re.findall(r"\bS\d{3}\b", text))
''', {'a': (100, 999), 'b': (10, 99), 'c': (1000, 9999), 'd': (100, 999), 's': lambda r, p: ', '.join(r.sample([f"S{p['a']}", f"S{p['b']}", f"S{p['c']}", f"S{p['d']}"], 4))},
  [(r'\d{3}\b', r'\d+\b'), (r'\d{3}\b', r'\d{3}'), ('re.findall(r"\\bS\\d{3}\\b", text)', 're.search(r"\\bS\\d{3}\\b", text).group()')],
  r'\d{3} đòi đúng ba chữ số và \b đòi mã kết thúc ở đó; findall trả về danh sách mọi chỗ khớp.')

K('SY05', 'Hai tên cùng trỏ tới một object.', '''
class Item:
    def __init__(self, price):
        self.price = price
first = Item($a)
second = Item($b)
alias = first
alias.price += $c
print(first.price, second.price, alias is first)
''', {'a': (10, 29), 'b': (30, 49), 'c': (2, 9)},
  [('alias = first', 'alias = Item($a)'), ('alias.price += $c', 'first.price += $c\nsecond.price += $c'), ('alias is first', 'alias is second')],
  'alias = first không tạo object mới; sửa qua alias là sửa chính first, còn second là object khác.')

K('SY06', 'Object tự nói cách hiển thị và cách so sánh.', '''
class Cups:
    def __init__(self, value):
        self.value = value
    def __str__(self):
        return f"{self.value} cốc"
    def __lt__(self, other):
        return self.value < other.value
items = [Cups(x) for x in $v]
print(min(items), items[0] < items[1])
''', {'v': day(3, 2, 30)},
  [('min(items)', 'items[0]'), ('items[0] < items[1]', 'items[1] < items[0]'), ('min(items)', 'min(items).value')],
  '__lt__ cho min biết object nào nhỏ hơn, còn __str__ quyết định print viết ra gì.')

K('SY07', 'Lớp con viết lại một method và gọi lại bản của lớp cha.', '''
class Order:
    def total(self, x):
        return x + $a
class Delivery(Order):
    def total(self, x):
        return super().total(x) * $b
print(Order().total($x), Delivery().total($x))
''', {'a': (2, 9), 'b': (2, 4), 'x': (10, 19)},
  [('super().total(x) * $b', 'x * $b'), ('super().total(x) * $b', 'super().total(x)'), ('super().total(x) * $b', 'x * $b + $a')],
  'super().total(x) chạy bản của lớp cha trước, rồi lớp con mới nhân kết quả đó.')

K('SY08', 'Method được tìm theo thứ tự nào?', '''
class A:
    def name(self): return $a
class B:
    def name(self): return $b
    def price(self): return $x
class C($p):
    def price(self): return super().price() + $y
print(C().name(), C().price())
''', {'a': ['Latte', 'Cacao', 'Trà'], 'b': ['Mocha', 'Matcha', 'Sữa'], 'x': (10, 29), 'y': (2, 9), 'p': lambda r, p: _Tran(r.choice(['A, B', 'B, A']))},
  [('class C($p)', 'class C(*[$p][::-1])'), ('super().price() + $y', 'super().price()')],
  'Python tìm từ trái sang phải trong danh sách lớp cha, gặp ở đâu trước thì dùng ở đó.')

K('SY10', 'Setter từ chối giá trị ngoài khoảng.', '''
class Cup:
    def __init__(self):
        self._size = $a
    @property
    def size(self):
        return self._size
    @size.setter
    def size(self, value):
        if 0 < value <= $m:
            self._size = value
cup = Cup()
for value in $v:
    cup.size = value
print(cup.size)
''', {'a': (1, 3), 'm': [10, 12], 'v': lambda r, p: r.sample([r.randint(4, 6), p['m'], r.randint(7, 9), p['m'] + r.randint(1, 9)], 3) + [r.choice([-2, 0, p['m'] + 3])]},
  [('        if 0 < value <= $m:\n    ', ''), ('0 < value <= $m', 'False'), ('<= $m', '< 7')],
  'Mỗi phép gán đi qua setter; giá trị ngoài khoảng bị bỏ qua nên cup giữ giá trị hợp lệ gần nhất.')

K('SY13', 'Làm tròn XUỐNG một chữ số thập phân.', '''
import math
print(math.floor($a * 10) / 10, round($a, 1), math.floor(-$b))
''', {'a': lambda r, p: r.randint(5, 9) + r.randint(1, 8) / 10 + r.randint(6, 9) / 100, 'b': lambda r, p: r.randint(1, 6) + r.choice([.2, .3, .4])},
  [('math.floor($a * 10) / 10', 'round($a, 1)'), ('math.floor(-$b)', 'int(-$b)'), ('round($a, 1)', 'math.floor($a * 10) / 10')],
  'floor luôn đi về phía số nhỏ hơn, nên với số âm nó ra số có trị tuyệt đối lớn hơn; round lấy số gần nhất.')

K('SY16', 'Con trỏ file nhớ chỗ đã đọc.', '''
from io import StringIO
f = StringIO($s)
first = f.read($n)
rest = f.readline()
print(repr(first), repr(rest))
''', {'s': lambda r, p: ''.join(r.sample('ABCDEGHKLM', 5)) + '\n' + ''.join(r.sample('NPQRSTUV', 3)) + '\n', 'n': (2, 3)},
  [('rest = f.readline()', 'f.seek(0)\nrest = f.readline()'), ('rest = f.readline()', 'f.readline()\nrest = f.readline()'), ('rest = f.readline()', 'rest = f.readline().strip()')],
  'read(n) lấy n ký tự rồi dừng ở đó; readline đọc tiếp TỪ CHỖ ẤY tới hết dòng, kể cả ký tự xuống dòng.')

K('SY21', 'Gửi dữ liệu qua JSON rồi đọc lại.', '''
import json
record = {"id": $i, "cups": ($a, $b)}
back = json.loads(json.dumps(record))
print(back["cups"], back == record)
''', {'i': (1, 99), 'a': (2, 9), 'b': (10, 19)},
  [('back["cups"]', 'record["cups"]'), ('back == record', 'back["id"] == record["id"]'), ('json.loads(json.dumps(record))', 'record')],
  'JSON không có tuple: tuple đi qua JSON thành list, và một list không bằng một tuple.')

K('SY25', 'Khoá của dictionary là một cặp.', '''
recipe = {("latte", "sữa"): $a, ("latte", "cà phê"): $b, ("mocha", "sữa"): $c}
milk = {item: amount for (item, what), amount in recipe.items() if what == $q}
print(milk, sum(milk.values()))
''', {'a': (100, 180), 'b': (10, 20), 'c': (181, 240), 'q': ['sữa', 'cà phê']},
  [('sum(milk.values())', 'sum(recipe.values())'), ('sum(milk.values())', 'len(milk)'), ('item: amount for (item, what)', 'what: amount for (item, what)')],
  'Mỗi khoá được tách thành (món, nguyên liệu); chỉ giữ những dòng đúng nguyên liệu đang hỏi.')

# ─────────────────────────────── Hệ điều hành ───────────────────────────────

VIEC = {'a': (5, 9), 'b': (1, 4), 'c': (2, 6)}

K('CT01', 'Hai tiến trình, mỗi tiến trình một bản dữ liệu riêng.', '''
import copy
parent = {"count": $a}
child = copy.deepcopy(parent)   # tiến trình con nhận một bản sao
child["count"] += $b
parent["count"] += $c
print(parent["count"], child["count"])
''', {'a': (1, 9), 'b': (10, 19), 'c': (20, 29)},
  [('copy.deepcopy(parent)', 'parent'), ('parent["count"], child["count"]', 'child["count"], parent["count"]')],
  'Tiến trình không dùng chung biến: mỗi bên sửa bản của mình, bên kia không thấy.')

K('CT03', 'Hàng đợi sẵn sàng: vào trước ra trước.', '''
from collections import deque
ready = deque($v)
running = ready.popleft()
ready.append($m)
ready.append(running)
print(ready.popleft(), list(ready))
''', {'v': lambda r, p: r.sample(['P1', 'P2', 'P3', 'P4', 'P5'], 3), 'm': ['P6', 'P7', 'P8']},
  [('ready.append(running)', 'ready.appendleft(running)'), ('running = ready.popleft()', 'running = ready.pop()'), ('ready.append(running)\n', '')],
  'Tiến trình đang chạy bị ngắt thì quay lại CUỐI hàng đợi, và đầu hàng được chạy tiếp.')

K('CT04', 'Ba việc đến cùng lúc, chạy theo thứ tự đến (FCFS).', '''
jobs = [("A", $a), ("B", $b), ("C", $c)]
clock = 0
wait = []
for name, burst in jobs:
    wait.append(clock)
    clock += burst
print(wait, sum(wait))
''', VIEC,
  [('in jobs:', 'in sorted(jobs, key=lambda j: j[1]):'), ('    wait.append(clock)\n    clock += burst', '    clock += burst\n    wait.append(clock)'), ('sum(wait)', 'clock')],
  'Mỗi việc chờ đúng bằng tổng thời gian của các việc đứng TRƯỚC nó; việc đầu không phải chờ.')

K('CT05', 'Ba việc đến cùng lúc, việc ngắn chạy trước (SJF).', '''
jobs = {"A": $a, "B": $b, "C": $c}
order = sorted(jobs, key=jobs.get)
clock = 0
total_wait = 0
for name in order:
    total_wait += clock
    clock += jobs[name]
print(order, total_wait)
''', VIEC,
  [('sorted(jobs, key=jobs.get)', 'list(jobs)'), ('sorted(jobs, key=jobs.get)', 'sorted(jobs, key=jobs.get, reverse=True)'), ('print(order, total_wait)', 'print(order, clock)')],
  'Xếp từ ngắn tới dài thì các việc sau chờ ít hơn, nên tổng thời gian chờ là nhỏ nhất.')

K('CT06', 'Round Robin với quantum bằng $q.', '''
from collections import deque
ready = deque([("$x", $a), ("$y", $b)])
trace = []
while ready:
    name, left = ready.popleft()
    used = min($q, left)
    trace.append((name, used))
    if left > used:
        ready.append((name, left - used))
print(trace)
''', {'n': chon(2, QUAY), 'x': lambda r, p: p['n'][0], 'y': lambda r, p: p['n'][1], 'q': (2, 3), 'a': (4, 7), 'b': (3, 6)},
  [('used = min($q, left)', 'used = left'), ('ready.append((name, left - used))', 'ready.appendleft((name, left - used))'), ('min($q, left)', 'min($q + 1, left)')],
  'Mỗi lượt chạy nhiều nhất một quantum; chưa xong thì về cuối hàng, còn ít hơn quantum thì chạy nốt phần còn lại.')

K('CT07', 'Mã thoát 0 nghĩa là thành công.', '''
results = [("build", $a), ("test", $b), ("deploy", $c)]
done = []
for name, code in results:
    if code != 0:
        break
    done.append(name)
print(done, code)
''', {'a': lambda r, p: r.choice([0, 0, r.randint(1, 9)]), 'b': lambda r, p: r.choice([0, r.randint(1, 99)]), 'c': (0, 99)},
  [('code != 0', 'code == 0'), ('break', 'continue'), ('    if code != 0:\n        break\n', ''), ('print(done, code)', 'print([n for n, c in results], code)')],
  'Lệnh nào trả mã khác 0 là hỏng: chuỗi dừng ở đó và mã thoát ấy được giữ lại.')

K('CT08', 'Hai lệnh nối bằng pipe: đầu ra của lệnh trước là đầu vào của lệnh sau.', '''
lines = $v
stage1 = [x for x in lines if "a" in x]     # như grep a
stage2 = sorted(stage1)                      # như sort
print(stage2[:$n], len(stage1))
''', {'v': lambda r, p: r.sample(['latte', 'mocha', 'cacao', 'espresso', 'trà', 'matcha', 'soda', 'nước'], 5), 'n': (1, 2)},
  [('sorted(stage1)', 'sorted(lines)'), ('len(stage1)', 'len(lines)'), ('sorted(stage1)', 'stage1')],
  'Lệnh sau chỉ thấy những dòng lệnh trước đã giữ lại, không thấy dữ liệu ban đầu.')

K('CT09', 'Các thread trong một tiến trình dùng chung biến.', '''
shared = {"cups": $a}
def reader(local):
    local = local + $b          # biến riêng của thread
def writer(data):
    data["cups"] += $c          # object dùng chung
reader(shared["cups"])
writer(shared)
print(shared["cups"])
''', {'a': (1, 9), 'b': (10, 19), 'c': (20, 39)},
  [('writer(shared)\n', ''), ('reader(shared["cups"])', 'shared["cups"] += $b'), ('writer(shared)\n', 'shared["cups"] = $c\n')],
  'Biến riêng của một thread không ai khác thấy; object dùng chung thì ai sửa cũng thành thay đổi chung.')

K('CT10', 'start cho thread chạy, join chờ thread xong.', '''
log = []
def work(name):
    log.append(name)
log.append("main")
for name in $v:
    work(name)                  # start rồi join ngay
log.append("end")
print(log[$i], len(log))
''', {'v': lambda r, p: r.sample(['T1', 'T2', 'T3', 'T4', 'T5'], r.randint(2, 4)), 'i': (1, 2)},
  [('log[$i]', 'log[$i - 1]'), ('len(log)', 'len(log) - 2'), ('log[$i]', 'log[-1]')],
  'join ngay sau start thì các thread chạy lần lượt, và "end" chỉ được ghi khi tất cả đã xong.')

K('CT12', 'Hai thread cùng đọc trước khi bên nào kịp ghi.', '''
count = $a
read_1 = count
read_2 = count
count = read_1 + $b
count = read_2 + $c
print(count)
''', {'a': (10, 50), 'b': (1, 9), 'c': (11, 19)},
  [('read_2 + $c', 'read_2 + $b + $c'), ('count = read_2 + $c\n', ''), ('read_2 + $c', 'read_2')],
  'Thread sau cộng vào số cũ nó đã đọc nên phần của thread trước bị mất. Lock buộc đọc và ghi phải đi liền nhau.')

K('CT13', 'Queue nhận ở một đầu, lấy ở đầu kia.', '''
from queue import Queue
q = Queue()
for x in $v:
    q.put(x)
first = q.get()
q.put(first * 10)
print(first, q.qsize(), q.get())
''', {'v': lambda r, p: r.sample(range(1, 30), r.randint(3, 5))},
  [('from queue import Queue', 'from queue import LifoQueue as Queue'), ('q.qsize()', 'q.qsize() - 1'), ('first * 10)', 'first)'), ('q.qsize()', 'q.qsize() + 1')],
  'Queue trả phần tử vào trước; lấy ra một, thêm vào một thì số phần tử không đổi.')

K('CT15', 'Dấu > ghi đè, dấu >> nối thêm.', '''
files = {"log.txt": $a}
def redirect(name, text, append):
    files[name] = files.get(name, []) + text if append else text
redirect("log.txt", $b, append=$p)
redirect("log.txt", $c, append=True)
print(files["log.txt"])
''', {'a': chon(2, ['a', 'b', 'c', 'd', 'e']), 'b': lambda r, p: [r.choice('mnpq')], 'c': lambda r, p: [r.choice('xyz')], 'p': [True, False]},
  [('append=$p', 'append=not $p'), ('append=True', 'append=False')],
  'Ghi đè (>) bỏ hết nội dung cũ, nối thêm (>>) giữ nội dung cũ rồi viết vào sau.')

# ────────────────────────────────── Tkinter ──────────────────────────────────
# Pyodide không có Tk nên các khuôn này chạy bằng `tk_gia.py` lúc dựng; `kiem-tk-that.py` chạy lại tất cả bằng Tkinter thật.

TK = 'import tkinter as tk\nroot = tk.Tk()\nroot.withdraw()\n'

K('GU01', 'Hai ô nhập đang có sẵn chữ.', TK + '''
cups = tk.Entry(root)
price = tk.Entry(root)
cups.insert(0, "$a")
price.insert(0, "$b")
print(cups.get() + price.get(), int(cups.get()) * int(price.get()))
''', {'a': (2, 9), 'b': (12, 45)},
  [('cups.get() + price.get()', 'int(cups.get()) + int(price.get())'), ('int(cups.get()) * int(price.get())', 'int(cups.get()) + int(price.get())'),
   ('cups.get() + price.get()', 'int(cups.get()) * int(price.get())')],
  'get() luôn trả về chuỗi, nên + là nối hai chuỗi. Muốn tính toán thì phải đổi sang số trước.')

K('GU02', 'Mở ba cửa sổ phụ rồi đóng một cửa sổ.', TK + '''
windows = []
for name in $m:
    window = tk.Toplevel(root)
    window.title(name)
    windows.append(window)
windows[$i].destroy()
print([w.title() for w in root.winfo_children()])
''', {'m': chon(3, MON), 'i': (0, 2)},
  [('windows[$i].destroy()\n', ''), ('windows[$i]', 'windows[$i - 1]'), ('windows[$i].destroy()', '[w.destroy() for w in windows if w is not windows[$i]]')],
  'destroy() chỉ đóng đúng cửa sổ được gọi. Cửa sổ chính và các cửa sổ phụ khác vẫn còn.')

K('GU03', 'Khung panel nằm trong cửa sổ chính, và một nhãn được đổi chữ.', TK + '''
panel = tk.Frame(root)
first = tk.Label(panel, text="$a")
second = tk.Label(root, text="$b")
for i in range($n):
    tk.Label(panel, text=i)
first.configure(text="$c")
print(first.cget("text"), len(panel.winfo_children()), len(root.winfo_children()))
''', {'a': MON, 'b': MON, 'c': MON, 'n': (1, 5)},
  [('first.configure(text="$c")\n', ''), ('tk.Label(root', 'tk.Label(panel'), ('range($n)', 'range($n - 1)'), ('first.configure(text="$c")', 'tk.Label(panel, text="$c")')],
  'configure() sửa chính nhãn đã có, không tạo nhãn mới. Nhãn thuộc về widget được truyền vào đầu tiên khi tạo.')

K('GU04', 'Nút được bấm nhiều lần, rồi bị khoá, rồi bấm thêm một lần.', TK + '''
count = tk.IntVar(root, value=$a)
def add():
    count.set(count.get() + $b)
button = tk.Button(root, text="Thêm", command=add)
for _ in range($n):
    button.invoke()
button.configure(state="disabled")
button.invoke()
print(count.get())
''', {'a': (1, 9), 'b': (3, 9), 'n': (2, 4)},
  [('button.configure(state="disabled")\n', ''), ('command=add', 'command=add()'), ('value=$a', 'value=0')],
  'command nhận tên hàm, mỗi lần bấm hàm chạy một lần. Nút đã khoá (disabled) thì bấm không chạy gì nữa.')

K('GU05', 'Chèn chữ hai lần vào ô nhập, rồi bấm hai ô đánh dấu.', TK + '''
name = tk.Entry(root)
name.insert(0, "$a")
name.insert(0, "$b ")
news = tk.BooleanVar(root, value=$x)
alerts = tk.BooleanVar(root, value=$y)
tk.Checkbutton(root, variable=news).invoke()
box = tk.Checkbutton(root, variable=alerts)
box.invoke()
box.invoke()
print(name.get(), news.get(), alerts.get())
''', {'a': TEN, 'b': ['Bạn', 'Khách', 'Anh', 'Chị'], 'x': [True, False], 'y': [True, False]},
  [('name.insert(0, "$b ")', 'name.insert(tk.END, " $b")'), ('tk.Checkbutton(root, variable=news).invoke()', 'news.set($x)'), ('box.invoke()\nbox.invoke()', 'box.invoke()'),
   ('name.insert(0, "$b ")\n', '')],
  'insert(0, ...) chèn vào đầu ô và giữ chữ cũ. Mỗi lần bấm, ô đánh dấu đổi trạng thái, nên bấm hai lần là về như cũ.')

K('GU06', 'Ba nút chọn cỡ ly dùng chung một biến.', TK + '''
size = tk.StringVar(root, value="S")
price = {"S": $a, "M": $b, "L": $c}
buttons = {k: tk.Radiobutton(root, text=k, variable=size, value=k) for k in price}
buttons["$p"].invoke()
buttons["$q"].invoke()
print(size.get(), price[size.get()] * $n)
''', {'a': (20, 29), 'b': (30, 39), 'c': (40, 49), 'p': ['M', 'L'], 'q': lambda r, p: r.choice([x for x in 'SML' if x != p['p']]), 'n': (2, 4)},
  [('buttons["$q"].invoke()\n', ''), ('price[size.get()]', '(price["$p"] + price["$q"])'), ('price[size.get()]', 'price["S"]')],
  'Các nút chung một biến chỉ giữ một lựa chọn: lần bấm sau thay lần bấm trước.')

K('GU07', 'Danh sách có vài món, xoá một món rồi chọn một món.', TK + '''
box = tk.Listbox(root)
box.insert(tk.END, *$m)
box.delete($i)
box.selection_set($j)
print([box.get(k) for k in box.curselection()], box.size())
''', {'m': lambda r, p: r.sample(MON, r.randint(3, 6)), 'i': (0, 1), 'j': (1, 2)},
  [('box.delete($i)\n', ''), ('box.selection_set($j)', 'box.selection_set($j - 1)'), ('box.size()', 'len($m)')],
  'Vị trí trong Listbox đếm từ 0. Xoá một mục thì các mục phía sau dồn lên, nên vị trí của chúng đổi.')

K('GU08', 'Xếp bốn nhãn, rồi gỡ một nhãn ra và xếp lại.', TK + '''
labels = {}
for name in $m:
    labels[name] = tk.Label(root, text=name)
    labels[name].pack()
labels["$x"].pack_forget()
labels["$x"].pack()
print([w.cget("text") for w in root.pack_slaves()])
''', {'m': chon(4, QUAY), 'x': lambda r, p: r.choice(p['m'][:3])},
  [('labels["$x"].pack_forget()\n', ''), ('labels["$x"].pack()\n', ''), ('root.pack_slaves()]', 'root.pack_slaves()][::-1]')],
  'pack xếp theo thứ tự gọi. Gỡ ra rồi xếp lại thì nhãn đó đứng cuối.')

K('GU09', 'Khung chứa rộng $w pixel. Mép trái của nút bằng relx nhân chiều rộng khung, cộng thêm x.', TK + '''
button = tk.Button(root, text="Lưu")
button.place(relx=$r, x=$a)
button.place(x=$b)
info = button.place_info()
print(round($w * float(info["relx"])) + int(info["x"]))
''', {'w': [200, 300, 400, 500], 'r': [0.1, 0.2, 0.4, 0.5], 'a': (5, 14), 'b': (15, 30)},
  [('button.place(x=$b)\n', ''), ('button.place(x=$b)', 'button.place(relx=0, x=$b)'), ('button.place(x=$b)', 'button.place(x=$a + $b)')],
  'Gọi place lần nữa chỉ đổi những gì nó nêu: x được thay bằng giá trị mới, relx vẫn giữ như cũ.')

K('GU10', 'Xếp $n nhãn thành lưới $c cột, rồi đặt nút ở hàng dưới cùng.', TK + '''
for i in range($n):
    label = tk.Label(root, text=i)
    label.grid(row=i // $c, column=i % $c)
print(label.grid_info()["row"], label.grid_info()["column"])
columns, rows = root.grid_size()
button = tk.Button(root, text="Gửi")
button.grid(row=rows, column=0, columnspan=$c)
print(root.grid_size())
''', {'n': (5, 14), 'c': (2, 4)},
  [('range($n)', 'range($n + 1)'), ('row=i // $c, column=i % $c', 'row=i % $c, column=i // $c'), ('row=rows', 'row=rows - 1'), ('range($n)', 'range($n - 1)')],
  'Hàng và cột đếm từ 0. grid_size() trả về số cột trước, số hàng sau, và nút mới thêm một hàng.')

# Các mốc cách nhau nửa giây: cách 50 mili giây thì máy bận một chút là Tk thật chạy cả việc tới giờ SAU lúc dừng (CI, 23/12/2026).
K('GU11', 'Bốn việc được hẹn giờ, đơn vị mili giây. Tới giờ dừng thì vòng sự kiện kết thúc.', TK + '''
log = []
for name, ms in zip($m, $t):
    root.after(ms, log.append, name)
root.after($q, root.quit)
root.mainloop()
print(" ".join(log))
''', {'m': chon(4, QUAY), 't': day(4, 500, 3500, 1000), 'q': [2000, 3000]},
  [('root.after($q', 'root.after(4500'), ('root.after(ms, ', 'root.after(0, '), ('root.after(ms, ', 'root.after(4000 - ms, ')],
  'after chỉ hẹn giờ, việc nào tới giờ trước thì chạy trước. Sau khi vòng sự kiện dừng, việc hẹn muộn hơn không chạy.')

K('GU12', 'Lưu đơn ra chuỗi, rồi quầy bấm thêm một lần nữa.', 'import json\n' + TK + '''
orders = {"$x": $a, "$y": $b}
amount = tk.Entry(root)
amount.insert(0, "$c")
def add():
    orders["$x"] += int(amount.get())
button = tk.Button(root, text="Thêm", command=add)
button.invoke()
saved = json.dumps(orders)
button.invoke()
loaded = json.loads(saved)
print(loaded["$x"], orders["$x"], sum(loaded.values()))
''', {'x': ['Latte', 'Mocha', 'Cacao'], 'y': ['Matcha', 'Americano'], 'a': (2, 9), 'b': (3, 9), 'c': (2, 5)},
  [('loaded = json.loads(saved)', 'loaded = orders'), ('command=add)\nbutton.invoke()\n', 'command=add)\n'), ('sum(loaded.values())', 'sum(orders.values())')],
  'Chuỗi đã lưu giữ đơn đúng tại lúc lưu. Lần bấm sau chỉ đổi dữ liệu đang chạy, không đổi bản đã lưu.')

# ───────────────────────────── Ôn tập và mở rộng ─────────────────────────────

K('EX01', 'Đọc một cột số từ văn bản CSV.', NP + '''from io import StringIO
text = "id,luong\\n1,$a\\n2,$b\\n3,$c\\n"
x = np.loadtxt(StringIO(text), delimiter=",", skiprows=$s, usecols=(1,))
print(x.tolist(), x.shape)
''', {'a': (4, 9), 'b': (10, 19), 'c': (20, 29), 's': (1, 2)},
  [('usecols=(1,)', 'usecols=(0,)'), ('skiprows=$s', 'skiprows=3 - $s'), ('x.shape', '(x.size, 1)')],
  'skiprows bỏ dòng tiêu đề (và thêm một dòng nữa nếu là 2); usecols=(1,) lấy cột thứ hai, ra mảng MỘT chiều kiểu float.')

K('EX02', 'Mảng có tên cột.', NP + '''
table = np.array($v, dtype=[("mon", "U8"), ("luong", float)])
best = table[table["luong"].argmax()]
print(best["mon"], table["luong"].sum(), table.shape)
''', {'v': lambda r, p: [(m, x) for m, x in zip(r.sample(['Latte', 'Mocha', 'Cacao', 'Matcha'], 3), r.sample(range(4, 30), 3))]},
  [('argmax()', 'argmin()'), ('table.shape', '(3, 2)'), ('best["mon"]', 'table["mon"][0]')],
  'Mỗi phần tử là cả một hàng nên bảng ba hàng có shape (3,), dù mỗi hàng có hai trường.')

K('EX04', 'Mỗi lần fork, mọi tiến trình đang có đều sinh thêm một.', '''
processes = 1
for step in range($n):
    children = processes
    processes += children
print(processes, processes - 1)
''', {'n': (2, 10)},
  [('processes += children', 'processes += 1'), ('processes - 1', 'processes'), ('range($n)', 'range($n - 1)')],
  'Số tiến trình gấp đôi sau mỗi lần fork; trừ tiến trình ban đầu đi thì ra số tiến trình được sinh thêm.')

K('EX05', 'Đếm số tên đang trỏ tới một object.', '''
import sys
a = [$x]
base = sys.getrefcount(a)
names = [a] * $n
extra = sys.getrefcount(a) - base
names.pop()
print(extra, sys.getrefcount(a) - base)
''', {'x': (1, 9), 'n': (2, 14)},
  [('names.pop()\n', ''), ('extra = sys.getrefcount(a) - base', 'extra = 1'), ('names.pop()', 'names.clear()')],
  'Mỗi chỗ chứa object làm bộ đếm tăng một; lấy một chỗ ra thì bộ đếm giảm một.')

K('EX06', 'Chụp dữ liệu trước khi lưu ở nền.', '''
import copy
data = {"cups": $v}
snapshot = copy.deepcopy(data)
view = data
data["cups"].append($x)
print(len(snapshot["cups"]), len(view["cups"]), sum(snapshot["cups"]))
''', {'v': lambda r, p: r.sample(range(1, 20), r.randint(2, 4)), 'x': (30, 60)},
  [('copy.deepcopy(data)', 'data'), ('view = data', 'view = copy.deepcopy(data)'), ('sum(snapshot["cups"])', 'sum(view["cups"])')],
  'deepcopy tạo bản riêng nên thay đổi sau đó không lọt vào; view = data chỉ là thêm một tên cho cùng object.')

K('EX07', 'Số nguyên Python dài bao nhiêu bit?', '''
n = 2 ** $k
print(n.bit_length(), (n - 1).bit_length(), len(str(2 ** $j)))
''', {'k': (20, 90), 'j': (4, 13)},
  [('n.bit_length(), (n - 1).bit_length()', '(n - 1).bit_length(), (n - 1).bit_length()'), ('n.bit_length(), (n - 1).bit_length()', 'n.bit_length(), n.bit_length()'), ('len(str(2 ** $j))', '2 ** $j')],
  '2 mũ k viết ở hệ nhị phân là số 1 và k số 0, nên dài k + 1 bit; bớt đi 1 thì còn k bit.')

K('EX08', 'Chuẩn bị lưới trước khi vẽ.', NP + '''
X, Y = np.mgrid[0:$a, 0:$b]
print(X.shape, X[1, 0], Y[1, 0], int(Y.max()))
''', {'a': (2, 6), 'b': lambda r, p: r.choice([x for x in range(3, 9) if x != p['a']])},
  [('X.shape', 'X.T.shape'), ('X[1, 0], Y[1, 0]', 'Y[1, 0], X[1, 0]'), ('int(Y.max())', '$b')],
  'X đổi theo hàng, Y đổi theo cột, và 0:b dừng trước b.')

K('RD01', 'Chú thích đặt theo dữ liệu hay theo vùng vẽ?', PLT + '''
ax.plot([1, 2, 3], $v)
peak = max($v)
note = ax.annotate("Đỉnh", xy=($v.index(peak) + 1, peak), xytext=(0.05, 0.95), textcoords="axes fraction")
print(note.xy, note.get_position())
''', {'v': day(3, 5, 40)},
  [('note.xy, note.get_position()', 'note.get_position(), note.xy'), ('$v.index(peak) + 1', '$v.index(peak)'), ('max($v)', 'min($v)')],
  'xy là điểm được chỉ tới, tính theo dữ liệu; xytext là chỗ đặt chữ, ở đây tính theo phần của vùng vẽ.')

K('RD02', 'Ghép hai lô cùng số hàng.', NP + '''
a = np.array($a)
b = np.array($b)
c = np.concatenate([a, b], axis=$k)
print(c.shape, c[1].tolist())
''', {'a': lambda r, p: [r.sample(range(1, 10), 2), r.sample(range(10, 20), 2)], 'b': lambda r, p: [r.sample(range(20, 30), 2), r.sample(range(30, 40), 2)], 'k': (0, 1)},
  [('axis=$k', 'axis=1 - $k'), ('c[1].tolist()', 'c[0].tolist()'), ('c.shape', 'a.shape')],
  'axis=0 nối thêm hàng xuống dưới, axis=1 nối thêm cột sang phải.')

K('RD03', 'Xếp số mà vẫn giữ đúng tên.', NP + '''
name = np.array($t)
sales = np.array($v)
order = np.argsort(sales)
print(name[order][-1], order[0], sales[0])
''', {'t': chon(3, ['An', 'Chi', 'Giang', 'Khoa', 'Linh', 'Minh']), 'v': day(3, 10, 99)},
  [('np.argsort(sales)', 'np.argsort(-sales)'), ('sales[0]', 'np.sort(sales)[0]'), ('name[order][-1]', 'name[-1]')],
  'argsort trả về VỊ TRÍ của các số từ nhỏ tới lớn và không đổi mảng gốc; dùng vị trí đó cho mảng tên thì tên đi theo số.')

K('RD04', 'Nhân bảng số cốc với giá.', NP + '''
cups = np.array($c)
price = np.array($g)
print((cups @ price).tolist())
''', {'c': lambda r, p: [r.sample(range(1, 7), 2), r.sample(range(1, 7), 2)], 'g': day(2, 10, 25)},
  [('(cups @ price)', '(cups * price)'), ('cups @ price', 'cups.T @ price'), ('cups @ price', 'cups.sum(axis=1) * price')],
  'Mỗi hàng nhân từng số cốc với giá tương ứng rồi CỘNG lại, nên mỗi quán ra một số.')

K('RD05', 'Lấy mẫu không hoàn lại.', NP + '''
rng = np.random.default_rng($s)
orders = np.array($v)
sample = rng.choice(orders, size=len(orders), replace=False)
print(sorted(sample.tolist()), len(set(sample.tolist())))
''', {'s': (1, 99), 'v': lambda r, p: r.sample(range(10, 60), r.randint(3, 6))},
  [('replace=False', 'replace=True'), ('len(set(sample.tolist()))', 'len(orders) - 1')],
  'Không hoàn lại thì mỗi đơn được lấy nhiều nhất một lần; lấy đủ số lượng tức là lấy hết, chỉ đổi thứ tự.')


# ──────────────────────────── Sinh bản từ khuôn ────────────────────────────

class _Tran(str):
    """Chuỗi chèn TRẦN vào mã, không kèm dấu nháy."""


def _bo(r, tham_so):
    p = {}
    for ten, nguon in tham_so.items():
        if callable(nguon):
            v = nguon(r, p)
        elif isinstance(nguon, tuple):
            v = r.randint(*nguon)
        else:
            v = r.choice(nguon)
        # `chon(1, …)` cho một phần tử: dùng thẳng phần tử đó.
        p[ten] = v[0] if isinstance(v, list) and len(v) == 1 and nguon.__qualname__.startswith('chon') else v
    return p


def _the(chu, p, ma):
    """Thay `$ten`. Trong mã, chuỗi được viết kèm dấu nháy, trừ khi `$ten` nằm sẵn trong một chuỗi nháy kép."""
    import re

    def thay(m):
        v = p[m.group(1)]
        dau_dong = chu.rfind('\n', 0, m.start()) + 1
        trong_chuoi = chu.count('"', dau_dong, m.start()) % 2 == 1
        return repr(v) if ma and isinstance(v, str) and not isinstance(v, _Tran) and not trong_chuoi else str(v)
    return re.sub(r'\$([a-z]+)', thay, chu)


def _chay(nguon):
    import contextlib
    import io
    ra = io.StringIO()
    with contextlib.redirect_stdout(ra):
        exec(compile(nguon, 'cau.py', 'exec'), {'__name__': 'cau'})
    return ra.getvalue().rstrip('\n')


def _de_doan(dung, sai):
    """Xác suất chọn trúng của người KHÔNG đọc mã, chỉ so các phương án với nhau rồi chọn cái giống những cái khác nhất.

    Phương án sai sinh từ một chỗ sửa thường chỉ khác đáp án ở một chỗ, nên để tự nhiên thì mẹo này trúng 64% (đo 23/12/2026).
    """
    ds = [x.split() for x in [dung, *sai]]
    diem = [sum(k < len(b) and a == b[k] for j, b in enumerate(ds) if j != i for k, a in enumerate(d)) for i, d in enumerate(ds)]
    return (diem[0] == max(diem)) / diem.count(max(diem))


def _nho_mau(dung, sai, da_ra):
    """Xác suất chọn trúng của người KHÔNG đọc mã nhưng nhớ đáp án của các bản trước: chọn phương án giống chúng nhất.

    Đáp án có phần chữ không đổi qua các bản ("... 1 2") mà phương án sai không mang phần đó thì mẹo này trúng tới 100%.
    """
    diem = [sum(a == b for cu in da_ra for a, b in zip(x.split(), cu.split())) for x in [dung, *sai]]
    return (diem[0] == max(diem)) / diem.count(max(diem))


def _phuong_an_sai(khuon, p, dung):
    """Kết quả của từng lần hiểu nhầm, và của hai lần hiểu nhầm cùng lúc."""
    from itertools import combinations
    ra = []
    for cu, moi in khuon['sai']:
        if khuon['nguon'].count(cu) != 1:
            raise ValueError(f'{khuon["ma"]}: chỗ sửa {cu!r} khớp {khuon["nguon"].count(cu)} lần')
        try:
            ra.append(_chay(_the(khuon['nguon'].replace(cu, moi), p, True)))
        except Exception as loi:
            raise ValueError(f'{khuon["ma"]}: cách đọc sai {moi!r} không chạy được: {loi!r}') from loi
    for (c1, m1), (c2, m2) in combinations(khuon['sai'], 2):
        nguon = khuon['nguon'].replace(c1, m1)
        if nguon.count(c2) == 1:
            try:
                ra.append(_chay(_the(nguon.replace(c2, m2), p, True)))
            except Exception:   # hai chỗ sửa đụng nhau thì bỏ, đã còn các cách đọc sai đơn
                pass
    return [x for x in dict.fromkeys(ra) if x and x != dung]


def sinh(khuon, so_ban):
    """`so_ban` bản khác nhau của một khuôn. Ném lỗi khi khuôn không sinh đủ, để khuôn hỏng không lọt ra trong im lặng."""
    import random
    from itertools import combinations
    r = random.Random(khuon['ma'])
    ban, da_ra, da_de = [], set(), set()
    ly_do = {}
    for _ in range(600):
        if len(ban) == so_ban:
            return ban
        p = _bo(r, khuon['tham_so'])
        ma = _the(khuon['nguon'], p, True)
        if ma in da_de:
            continue
        da_de.add(ma)
        dung = _chay(ma)
        # Bản nào cũng phải có đáp án KHÁC các bản trước: nhớ chữ của đáp án cũ thì không trả lời được bản mới.
        if not dung or dung in da_ra:
            ly_do['trùng đáp án'] = ly_do.get('trùng đáp án', 0) + 1
            continue
        sai = _phuong_an_sai(khuon, p, dung)
        bo = [b for n in (3, 2) for b in combinations(sai, n) if _de_doan(dung, b) <= 0.34 and _nho_mau(dung, b, da_ra) <= 0.5]
        if not bo:
            ly_do['thiếu phương án sai hoặc dễ đoán'] = ly_do.get('thiếu phương án sai hoặc dễ đoán', 0) + 1
            continue
        nhieu = max(len(b) for b in bo)
        cac = [dung, *r.choice([b for b in bo if len(b) == nhieu])]
        r.shuffle(cac)
        da_ra.add(dung)
        ban.append({'question': _the(khuon['dan'], p, False) + ' Đoạn mã này in ra gì?\n\n' + ma, 'options': cac, 'correct': cac.index(dung),
                    'explanation': khuon['giai']})
    raise ValueError(f'{khuon["ma"]}: chỉ sinh được {len(ban)}/{so_ban} bản, {ly_do}')
