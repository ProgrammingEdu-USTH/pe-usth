import pandas as pd

TEN_FILE = 'coffee-sales-cc0.csv'


def doc_bang():
    ban = pd.read_csv(TEN_FILE)
    gio = pd.to_datetime(ban['datetime'])
    ban['gio'] = gio.dt.hour
    ban['thang'] = gio.dt.strftime('%Y-%m')
    return ban


def doanh_thu_theo_mon(ban):
    tong = ban.groupby('coffee_name')['money'].sum()
    return {mon: round(float(v), 2) for mon, v in tong.items()}


def gio_cao_diem(ban, mon):
    dem = ban.loc[ban['coffee_name'] == mon, 'gio'].value_counts()
    dinh = int(dem.max())
    return {'gio': sorted(int(g) for g in dem[dem == dinh].index), 'so_luot': dinh}


def doanh_thu_theo_thang(ban):
    tong = ban.groupby('thang')['money'].sum()
    return {thang: round(float(v), 2) for thang, v in tong.items()}


def ti_le_the(ban, thang=None):
    if thang is not None:
        ban = ban[ban['thang'] == thang]
    the = ban.loc[ban['cash_type'] == 'card', 'money'].sum()
    return round(float(the / ban['money'].sum()), 4)


def bao_cao():
    ban = doc_bang()
    theo_mon = doanh_thu_theo_mon(ban)
    theo_thang = doanh_thu_theo_thang(ban)
    tong = round(float(ban['money'].sum()), 2)
    dem_gio = ban['gio'].value_counts()
    return {
        'tong': tong,
        'mon_cao_nhat': max(theo_mon, key=theo_mon.get),
        'thang_cao_nhat': max(theo_thang, key=theo_thang.get),
        'gio_cao_diem': sorted(int(g) for g in dem_gio[dem_gio == dem_gio.max()].index),
        'ti_le_the': ti_le_the(ban),
        'khop': abs(sum(theo_mon.values()) - tong) <= 0.05 and abs(sum(theo_thang.values()) - tong) <= 0.05,
    }
