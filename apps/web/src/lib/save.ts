import { zip, type NamedBlob } from '@pixelvolt/image-engine';
import { notify } from '@/stores/notes';
import { useSettings } from '@/stores/settings';
import { many, short, uniqueNames } from './text';

/* Inside Claude's viewer a page cannot start a download by itself, so it asks the viewer to save the file. */
interface HostSaver {
  save(file: { filename: string; data: Blob }): Promise<unknown>;
}
const host = (globalThis as { claude?: { use?(name: 'downloads'): Promise<HostSaver> } }).claude;
const HOST_TYPES = /\.(gif|png|jpe?g|webp|tiff?|txt|json|svg|zip|csv)$/i;

function download(name: string, blob: Blob): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

async function saveThroughHost(name: string, blob: Blob): Promise<boolean> {
  try {
    const saver = await host!.use!('downloads');
    if (HOST_TYPES.test(name)) await saver.save({ filename: name, data: blob });
    else await saver.save({ filename: name.replace(/\.[^.]+$/, '') + '.zip', data: await zip([{ name, blob }]) });
    return true;
  } catch (e) {
    const code = (e as { code?: string } | null)?.code;
    if (code === 'declined') notify('Download cancelled. Your images are still here.');
    else if (code === 'rate_limited')
      notify('Another download is still open. Finish it, then try again.', { bad: true });
    else notify('That could not be saved in this view. Try the downloaded version of the app.', { bad: true });
    return false;
  }
}

export async function saveFile(name: string, blob: Blob, quiet = false): Promise<boolean> {
  if (host?.use) {
    if (!(await saveThroughHost(name, blob))) return false;
    if (!quiet) notify(`Saved ${short(name)}`);
  } else download(name, blob);
  return true;
}

/** One file is saved as it is. Several become one ZIP, or separate files if the person prefers. */
export async function saveFiles(list: NamedBlob[], label: string, progress?: (part: number) => void): Promise<boolean> {
  if (!list.length) return false;
  const files = uniqueNames(list);
  if (files.length === 1) return saveFile(files[0].name, files[0].blob);
  if (useSettings.getState().saveAs === 'files') {
    for (const f of files) {
      if (!(await saveFile(f.name, f.blob, true))) return false;
      await new Promise((ok) => setTimeout(ok, 250));
    }
    notify(`${many(files.length, 'file')} saved`);
    return true;
  }
  return saveFile(`${label}-${files.length}-images.zip`, await zip(files, progress));
}
