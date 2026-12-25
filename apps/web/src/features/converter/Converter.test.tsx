import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { engine, files, resetEngine } from '../../../tests/engine';
import { TooltipProvider } from '@/components/ui/tooltip';
import { receive } from '@/stores/intake';
import { useLibrary } from '@/stores/library';
import { queues } from '@/stores/queues';
import { setSettings, useSettings } from '@/stores/settings';
import { Converter } from './Converter';

vi.mock('@pixelvolt/image-engine', async (original) => ({
  ...(await original<typeof import('@pixelvolt/image-engine')>()),
  inspect: (...a: [string, File]) => engine.inspect(...a),
  processImage: (...a: Parameters<typeof engine.processImage>) => engine.processImage(...a),
}));

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TooltipProvider>
        <Converter />
      </TooltipProvider>
    </QueryClientProvider>,
  );
const drop = (...names: string[]) => act(() => receive(files(...names)));
const lastOptions = () => engine.processImage.mock.calls.at(-1)![1];

beforeEach(() => {
  resetEngine();
  useLibrary.setState({ items: {}, order: [] });
  queues.convert.store.setState(queues.convert.store.getInitialState(), true);
  setSettings({ auto: true });
});

it('converts what is dropped and shows the result', async () => {
  show();
  expect(screen.getByRole('heading', { name: 'Drop images to convert' })).toBeInTheDocument();
  drop('a.jpg', 'b.jpg');
  expect(await screen.findByText('2 images ready')).toBeInTheDocument();
  const rows = screen.getAllByRole('listitem');
  expect(rows).toHaveLength(2);
  expect(within(rows[0]).getByText('Converted')).toBeInTheDocument();
  expect(within(rows[0]).getByLabelText('Output name for a.jpg')).toHaveValue('a');
  expect(screen.getByRole('button', { name: 'Download all as ZIP' })).toBeEnabled();
});

it('waits for the button when automatic conversion is off', async () => {
  setSettings({ auto: false });
  show();
  drop('a.jpg');
  const go = await screen.findByRole('button', { name: 'Convert 1 image' });
  expect(engine.processImage).not.toHaveBeenCalled();
  await userEvent.click(go);
  expect(await screen.findByText('1 image ready')).toBeInTheDocument();
});

it('changes the options that belong to each format', async () => {
  const user = userEvent.setup();
  show();
  expect(screen.queryByRole('slider', { name: 'Quality' })).toBeNull();
  await user.click(screen.getByRole('radio', { name: 'JPG' }));
  expect(screen.getByRole('slider', { name: 'Quality' })).toHaveAttribute('aria-valuenow', '82');
  expect(screen.queryByRole('switch', { name: /Fill see-through areas/ })).toBeNull();
  expect(screen.getByLabelText('Fill colour')).toHaveValue('#ffffff');
  await user.click(screen.getByRole('radio', { name: 'WebP' }));
  await user.click(screen.getByRole('switch', { name: /Fill see-through areas/ }));
  const box = screen.getByLabelText('Fill colour');
  await user.clear(box);
  await user.type(box, 'f80{Enter}');
  drop('a.png');
  await screen.findByText('1 image ready');
  expect(lastOptions()).toMatchObject({ format: 'webp', bg: '#ff8800', quality: 82 });
});

it('sends the size options to the engine', async () => {
  const user = userEvent.setup();
  show();
  await user.click(screen.getByText('Size and names'));
  await user.click(screen.getByRole('combobox', { name: 'Dimensions' }));
  await user.click(screen.getByRole('option', { name: 'Fit a width and height' }));
  const w = screen.getByLabelText('Width (px)');
  await user.clear(w);
  await user.type(w, '640');
  await user.tab();
  await user.click(screen.getByRole('switch', { name: /Keep proportions/ }));
  await user.type(screen.getByLabelText('Maximum file size (KB)'), '200{Enter}');
  drop('a.jpg');
  await screen.findByText('1 image ready');
  expect(lastOptions()).toMatchObject({ mode: 'box', w: 640, h: 1080, fit: 'pad', maxKB: 200, shrink: true });
});

it('applies a preset, and offers to convert again', async () => {
  const user = userEvent.setup();
  show();
  drop('a.jpg');
  await screen.findByText('1 image ready');
  await user.click(screen.getByRole('combobox', { name: 'Preset' }));
  await user.click(screen.getByRole('option', { name: 'Instagram' }));
  expect(screen.getByText('Options changed')).toBeInTheDocument();
  expect(screen.getByText('One image was made with earlier options.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Convert again' }));
  await waitFor(() => expect(lastOptions()).toMatchObject({ format: 'jpg', quality: 88, w: 1080, h: 1350 }));
});

it('saves the options as a preset, and asks for a name', async () => {
  const user = userEvent.setup();
  show();
  await user.click(screen.getByRole('radio', { name: 'AVIF' }));
  await user.click(screen.getByRole('button', { name: 'Save these options as a preset' }));
  const dialog = screen.getByRole('dialog', { name: 'New preset' });
  await user.click(within(dialog).getByRole('button', { name: 'Save preset' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Give the preset a name first.');
  await user.type(within(dialog).getByLabelText('Name'), 'Tiny');
  await user.click(within(dialog).getByRole('button', { name: 'Save preset' }));
  expect(useSettings.getState().presets.at(-1)).toMatchObject({ name: 'Tiny', format: 'avif' });
  expect(screen.getByRole('combobox', { name: 'Preset' })).toHaveTextContent('Tiny');
});

it('renames a file in the list', async () => {
  const user = userEvent.setup();
  show();
  drop('a.jpg');
  await screen.findByText('1 image ready');
  const box = screen.getByLabelText('Output name for a.jpg');
  await user.clear(box);
  await user.type(box, 'front: view{Enter}');
  expect(screen.getByLabelText('Output name for a.jpg')).toHaveValue('front_ view');
});

it('shows why a file failed, and does not offer to try it again', async () => {
  show();
  drop('bad.jpg');
  expect(await screen.findByText('This JPG could not be opened.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Take off list' })).toBeInTheDocument();
});
