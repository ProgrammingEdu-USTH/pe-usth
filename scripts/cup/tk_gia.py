"""BẢN THAY THẾ RẤT NHỎ của `tkinter`, chỉ để `dung.mjs` chạy được các khuôn GU01–GU12 trong Pyodide (Pyodide không có Tk).

Chỉ có đúng những thứ các khuôn đó dùng; gọi thứ khác là lỗi ngay, không đoán. Vì đây là bản tự viết nên nó có thể hiểu sai Tk:
`kiem-tk-that.py` chạy lại mọi câu và mọi cách đọc sai bằng Tkinter THẬT rồi so từng chữ (CI chạy).
"""
import heapq

END, LEFT, TOP, BOTTOM = 'end', 'left', 'top', 'bottom'


class Variable:
    kieu = str

    def __init__(self, master=None, value=None):
        self._v = self.kieu() if value is None else value

    def get(self):
        return self.kieu(self._v)

    def set(self, value):
        self._v = value


class StringVar(Variable):
    pass


class IntVar(Variable):
    kieu = int


class BooleanVar(Variable):
    kieu = bool


class _Widget:
    def __init__(self, master=None, **tuy_chon):
        self.master, self.opt, self.con = master, tuy_chon, []
        self.xep, self.dat, self.luoi = [], {}, None
        if master is not None:
            master.con.append(self)

    def winfo_children(self):
        return list(self.con)

    def configure(self, **k):
        self.opt.update(k)

    def cget(self, ten):
        return self.opt[ten]

    def destroy(self):
        self.pack_forget()
        if self.master is not None:
            self.master.con.remove(self)

    # pack: gọi lại trên widget đang được xếp thì giữ nguyên chỗ
    def pack(self, side=TOP):
        if self not in self.master.xep:
            self.master.xep.append(self)

    def pack_forget(self):
        if self.master is not None and self in self.master.xep:
            self.master.xep.remove(self)

    def pack_slaves(self):
        return list(self.xep)

    # place: lần gọi sau chỉ đổi những gì nó nêu
    def place(self, **k):
        self.dat.update({a: str(b) for a, b in k.items()})

    def place_info(self):
        return {'x': '0', 'relx': '0', **self.dat}

    def grid(self, row, column, columnspan=1):
        self.luoi = {'row': row, 'column': column, 'columnspan': columnspan}

    def grid_info(self):
        return dict(self.luoi)

    def grid_size(self):
        o = [w.luoi for w in self.con if w.luoi]
        return max(g['column'] + g['columnspan'] for g in o), max(g['row'] for g in o) + 1


class _CuaSo(_Widget):
    def withdraw(self):
        pass

    def title(self, ten=None):
        if ten is None:
            return self.opt['title']
        self.opt['title'] = ten


class Tk(_CuaSo):
    def __init__(self):
        super().__init__()
        self.hen, self.chay, self.so = [], False, 0

    def after(self, ms, ham, *doi_so):
        self.so += 1
        heapq.heappush(self.hen, (ms, self.so, ham, doi_so))

    def quit(self):
        self.chay = False

    def mainloop(self):
        self.chay = True
        while self.chay:
            _, _, ham, doi_so = heapq.heappop(self.hen)
            ham(*doi_so)


class Toplevel(_CuaSo):
    pass


class Frame(_Widget):
    pass


class Label(_Widget):
    pass


class Button(_Widget):
    def invoke(self):
        if self.opt.get('state') != 'disabled' and self.opt.get('command'):
            self._bam()
            self.opt['command']()
        elif self.opt.get('state') != 'disabled':
            self._bam()

    def _bam(self):
        pass


class Checkbutton(Button):
    def _bam(self):
        self.opt['variable'].set(not self.opt['variable'].get())


class Radiobutton(Button):
    def _bam(self):
        self.opt['variable'].set(self.opt['value'])


class Entry(_Widget):
    chu = ''

    def insert(self, vi_tri, them):
        i = len(self.chu) if vi_tri == END else vi_tri
        self.chu = self.chu[:i] + them + self.chu[i:]

    def delete(self, dau, cuoi):
        self.chu = self.chu[:dau] + ('' if cuoi == END else self.chu[cuoi:])

    def get(self):
        return self.chu


class Listbox(_Widget):
    def __init__(self, master, **k):
        super().__init__(master, **k)
        self.muc, self.chon = [], []

    def insert(self, vi_tri, *muc):
        i = len(self.muc) if vi_tri == END else vi_tri
        self.muc[i:i] = muc

    def delete(self, i):
        del self.muc[i]

    def get(self, i):
        return self.muc[i]

    def size(self):
        return len(self.muc)

    def selection_set(self, i):
        self.chon = sorted({*self.chon, i})

    def curselection(self):
        return tuple(self.chon)
