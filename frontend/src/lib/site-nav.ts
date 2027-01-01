export type NavItem = {
  href: string;
  label: string;
  match: string;
};

export function navItems(ideEnabled: boolean): NavItem[] {
  const items: NavItem[] = [
    { href: '/', label: 'Khoá học', match: '/' },
  ];
  if (ideEnabled) {
    items.push({ href: '/ide', label: 'Bàn thí nghiệm', match: '/ide' });
  }
  items.push({ href: '/login', label: 'Đăng nhập', match: '/login' });
  return items;
}

export function isCurrent(item: NavItem, pathname: string): boolean {
  if (item.match === '/') return pathname === '/';
  return pathname === item.match || pathname.startsWith(`${item.match}/`);
}
