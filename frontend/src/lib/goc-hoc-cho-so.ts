export function choSoCoTran<T>(
  lay: Promise<T>,
  tranMs: number,
  duPhong: T,
  dung: (giaTri: T, muon: boolean) => void,
): () => void {
  let huy = false;
  let daDung = false;
  const hen = setTimeout(() => {
    if (huy || daDung) return;
    daDung = true;
    dung(duPhong, false);
  }, tranMs);
  lay.then(
    (v) => {
      if (huy) return;
      clearTimeout(hen);
      const muon = daDung;
      daDung = true;
      dung(v, muon);
    },
    () => {
    },
  );
  return () => {
    huy = true;
    clearTimeout(hen);
  };
}
