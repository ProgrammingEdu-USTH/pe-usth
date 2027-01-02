export const MONACO_THIEN_VAN_NGAY = 'thien-van-ngay';
export const MONACO_THIEN_VAN_DEM = 'thien-van-dem';

export type MauMonaco = {
  nen: string;
  dongDangDung: string;
  vungChon: string;
  chu: string;
  tuKhoa: string;
  chuoi: string;
  so: string;
  chuThich: string;
  soDong: string;
  conTro: string;
};

export const MAU_NGAY: MauMonaco = {
  nen: '#FBF5E3',
  dongDangDung: '#F3EAD0',
  vungChon: '#E3D2AC',
  chu: '#241B10',
  tuKhoa: '#9B2C3A',
  chuoi: '#046A4E',
  so: '#1F4FA8',
  chuThich: '#6B5B36',
  soDong: '#6B5B36',
  conTro: '#8A6D1E',
};

export const MAU_DEM: MauMonaco = {
  nen: '#2A2416',
  dongDangDung: '#332B1B',
  vungChon: '#4A3B20',
  chu: '#E8EEF7',
  tuKhoa: '#FF8798',
  chuoi: '#4FD0A0',
  so: '#9DBCFF',
  chuThich: '#A8B5CA',
  soDong: '#A8B5CA',
  conTro: '#C9A646',
};

const bo = (hex: string) => hex.replace('#', '');

export function dungTheme(m: MauMonaco, toi: boolean) {
  return {
    base: toi ? ('vs-dark' as const) : ('vs' as const),
    inherit: true,
    rules: [
      { token: '', foreground: bo(m.chu) },
      { token: 'keyword', foreground: bo(m.tuKhoa) },
      { token: 'string', foreground: bo(m.chuoi) },
      { token: 'number', foreground: bo(m.so) },
      { token: 'comment', foreground: bo(m.chuThich), fontStyle: 'italic' },
    ],
    colors: {
      'editor.background': m.nen,
      'editor.foreground': m.chu,
      'editor.lineHighlightBackground': m.dongDangDung,
      'editor.selectionBackground': m.vungChon,
      'editorLineNumber.foreground': m.soDong,
      'editorLineNumber.activeForeground': m.chu,
      'editorCursor.foreground': m.conTro,
      'editorGutter.background': m.nen,
    },
  };
}

export function dinhNghiaThemeThienVan(monaco: {
  editor: { defineTheme: (ten: string, theme: ReturnType<typeof dungTheme>) => void };
}) {
  monaco.editor.defineTheme(MONACO_THIEN_VAN_NGAY, dungTheme(MAU_NGAY, false));
  monaco.editor.defineTheme(MONACO_THIEN_VAN_DEM, dungTheme(MAU_DEM, true));
}
