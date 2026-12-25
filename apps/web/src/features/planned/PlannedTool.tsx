import { ExternalLink } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { appPath, titleOf, toolAt } from '@/app/tools';
import { Button } from '@/components/ui/button';

const OLD = import.meta.env.VITE_V2_URL as string | undefined;

/** A tool that has not moved to version 3 yet. It says so, and pretends nothing. */
export function PlannedTool() {
  const tool = toolAt(useLocation().pathname);
  if (!tool) return null;
  return (
    <div className="m-auto grid max-w-[520px] justify-items-center gap-3 py-16 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-accent text-accent-foreground">
        <tool.icon className="size-7 stroke-[1.6]" />
      </span>
      <h2 className="mt-3 text-[22px] tracking-[-.02em]">{titleOf(tool)} is not in version 3 yet</h2>
      <p className="text-muted-foreground">
        {tool.about}. It works in PixelVolt 2.0 today, and moves here in milestone {tool.milestone}.
      </p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {OLD && (
          <Button asChild variant="default">
            <a href={`${OLD.replace(/\/+$/, '')}/#${appPath(tool.path)}`}>
              Open it in 2.0 <ExternalLink />
            </a>
          </Button>
        )}
        <Button asChild variant={OLD ? 'outline' : 'default'}>
          <Link to="/app/image-studio/convert">Open the Converter</Link>
        </Button>
        <Button asChild>
          <Link to="/app">All tools</Link>
        </Button>
      </div>
    </div>
  );
}
