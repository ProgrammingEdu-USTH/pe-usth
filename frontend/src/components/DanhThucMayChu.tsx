'use client';

import { useEffect } from 'react';

import { apiOrigin } from '@/lib/api';
import { taoBoDanhThuc } from '@/lib/danh-thuc-may-chu';

export default function DanhThucMayChu() {
  useEffect(() => {
    taoBoDanhThuc({ origin: apiOrigin() })();
  }, []);
  return null;
}
