import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { many, short } from '@/lib/text';

/** Shown when a visitor wants to work before there is an account. Whatever they chose waits in this page and is not opened. */
export function AskAccount({ files, onClose }: { files: File[] | null; onClose(): void }) {
  const one = files?.length === 1;
  return (
    <Dialog
      open={!!files}
      onOpenChange={onClose}
      width="narrow"
      title={
        files?.length ? `Create a free account to open ${one ? 'it' : 'them'}` : 'Create a free account to do that'
      }
      footer={
        <>
          <Button asChild>
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild variant="default">
            <Link to="/register">Create free account</Link>
          </Button>
        </>
      }
    >
      {files?.length ? (
        <p>
          <b className="font-semibold">{one ? short(files[0].name) : many(files.length, 'file')}</b>{' '}
          {one ? 'has' : 'have'} not been opened or sent anywhere. {one ? 'It waits' : 'They wait'} in this tab and{' '}
          {one ? 'opens' : 'open'} in your workspace once you are signed in.
        </p>
      ) : (
        <p>Trying our sample is open to everyone. Saving and working on your own pictures needs an account.</p>
      )}
    </Dialog>
  );
}
