import { ExternalLink } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { ScreenSkeleton } from '@/app/ScreenSkeleton';
import { titleOf, type Tool } from '@/app/tools';
import { V2_URL } from '@/app/version-two';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { useIntake } from '@/stores/intake';
import { attachFrame, connectFrame, frameAddress, retryFrame, showTool, useFrameState, useInTool } from './tool-frame';

/** The tools that run from 2.0. The frame stays open while other screens are in front, so going back is instant. */
export function ToolFrame({ tool }: { tool: Tool | undefined }) {
  const navigate = useNavigate();
  const path = tool?.milestone ? tool.path : null;
  const [first, setFirst] = useState(path);
  if (first === null && path !== null) setFirst(path);
  const state = useFrameState();

  useEffect(() => {
    showTool(path, (to) => void navigate(to));
    if (path === null) return;
    useIntake.setState({ taker: useInTool });
    return () => useIntake.setState((s) => (s.taker === useInTool ? { taker: null } : s));
  }, [path, navigate]);

  if (first === null) return null;
  const missing = !V2_URL || state === 'failed';
  return (
    <div className={cn('relative flex min-h-0 flex-1 flex-col', path === null && 'hidden')}>
      {V2_URL && (
        <iframe
          ref={attachFrame}
          title={tool ? titleOf(tool) : 'Tool'}
          src={frameAddress(first)}
          onLoad={connectFrame}
          allow="fullscreen; clipboard-read; clipboard-write"
          className={cn('h-full w-full flex-1 border-0', state !== 'ready' && 'invisible absolute inset-0')}
        />
      )}
      {!missing && state === 'loading' && (
        <div role="status" aria-label="Opening the tool">
          <ScreenSkeleton />
        </div>
      )}
      {missing && (
        <div className="m-auto grid max-w-[480px] justify-items-center gap-3 px-6 py-16 text-center">
          <h2 className="text-[22px] tracking-[-.02em]">This tool did not load</h2>
          <p className="text-muted-foreground">
            {V2_URL
              ? 'You may be offline. Your open images are kept.'
              : 'The v2 folder is not beside this copy of the app, and this tool needs it.'}
          </p>
          {V2_URL && (
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Button variant="default" onClick={retryFrame}>
                Try again
              </Button>
              <Button asChild>
                <a href={frameAddress(path ?? '')}>
                  Open it on its own page <ExternalLink />
                </a>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
