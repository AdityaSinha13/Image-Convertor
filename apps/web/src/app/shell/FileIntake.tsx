import { ACCEPT } from '@pixelvolt/image-engine';
import { useEffect, useRef, type ChangeEvent } from 'react';
import { filesFromDrop, receive, setInputs, useIntake } from '@/stores/intake';
import { notify } from '@/stores/notes';

const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');

/** The hidden pickers, and files that are dropped or pasted anywhere in the window. */
export function FileIntake() {
  const file = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInputs({ file: file.current, folder: folder.current });
    let depth = 0;
    const over = (on: boolean) => useIntake.setState({ over: on });
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      over(true);
    };
    const leave = (e: DragEvent) => {
      if (hasFiles(e) && --depth <= 0) {
        depth = 0;
        over(false);
      }
    };
    const move = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      over(false);
      filesFromDrop(e.dataTransfer!).then(
        (files) => receive(files),
        () => notify('That folder could not be read. Try choosing it instead.', { bad: true }),
      );
    };
    const paste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])];
      if (!files.length) return;
      e.preventDefault();
      receive(files);
    };
    addEventListener('dragenter', enter);
    addEventListener('dragleave', leave);
    addEventListener('dragover', move);
    addEventListener('drop', drop);
    addEventListener('paste', paste);
    return () => {
      removeEventListener('dragenter', enter);
      removeEventListener('dragleave', leave);
      removeEventListener('dragover', move);
      removeEventListener('drop', drop);
      removeEventListener('paste', paste);
      over(false);
    };
  }, []);

  const chosen = (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    receive(files, true);
  };
  return (
    <>
      <input
        ref={file}
        type="file"
        data-testid="file"
        aria-label="Images"
        multiple
        hidden
        accept={ACCEPT}
        onChange={chosen}
      />
      <input
        ref={folder}
        type="file"
        data-testid="folder"
        aria-label="Folder of images"
        multiple
        hidden
        onChange={chosen}
        {...{ webkitdirectory: '' }}
      />
    </>
  );
}
