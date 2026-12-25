import { NavLink, Outlet } from 'react-router';
import { ACCOUNT_PAGES, appPath } from '@/app/tools';
import { cn } from '@/lib/cn';
import { useAccount } from '@/stores/account';

export function AccountPages() {
  if (!useAccount((s) => s.user))
    return <p className="py-16 text-center text-muted-foreground">This copy of PixelVolt has no accounts.</p>;
  return (
    <div className="grid w-full max-w-[720px] gap-5">
      <nav aria-label="Account pages" className="-mx-1 flex gap-1 overflow-x-auto px-1 py-1">
        {ACCOUNT_PAGES.map((p) => (
          <NavLink
            key={p.id}
            to={appPath(p.path)}
            className={({ isActive }) =>
              cn(
                'flex min-h-11 shrink-0 items-center gap-2 rounded-md px-3.5 text-[15px] font-medium text-muted-foreground hover:text-foreground',
                isActive && 'bg-accent text-accent-foreground hover:text-accent-foreground',
              )
            }
          >
            <p.icon className="size-[18px] stroke-[1.7]" /> {p.name}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
