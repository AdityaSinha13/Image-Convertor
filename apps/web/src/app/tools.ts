import {
  Blocks,
  Box,
  Boxes,
  ChartNoAxesColumn,
  Crop,
  Database,
  Droplet,
  Eraser,
  FileStack,
  Images,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LibraryBig,
  LockKeyhole,
  MonitorSmartphone,
  MousePointerClick,
  Package,
  Palette,
  RefreshCw,
  Save,
  Scaling,
  Settings as SettingsIcon,
  Shrink,
  SlidersHorizontal,
  Sparkles,
  Store,
  SunMedium,
  SwatchBook,
  Tag,
  UserRound,
  Workflow,
  Wrench,
  ZoomIn,
  type LucideIcon,
} from 'lucide-react';

export interface Tool {
  id: string;
  /** Short name for the menu. */
  name: string;
  /** Name at the top of the screen, when it differs. */
  title?: string;
  /** Address after /app/. */
  path: string;
  icon: LucideIcon;
  about: string;
  /** What people type when they look for it. */
  words: string;
  /** Single-key shortcut. */
  key?: string;
  /** Runs on the version 2.0 engine inside the app until this milestone rewrites it. Missing means it is written for 3. */
  milestone?: number;
}

export interface Workspace {
  name: string;
  icon: LucideIcon;
  /** Address after /app/ that opens the workspace's main tool. */
  path: string;
  tools: Tool[];
}

export const DASHBOARD: Tool = {
  id: 'dashboard',
  name: 'Dashboard',
  path: '',
  icon: LayoutDashboard,
  about: 'Your images and every tool',
  words: 'home start overview',
  key: '1',
};

export const WORKSPACES: Workspace[] = [
  {
    name: 'Image Studio',
    icon: Images,
    path: 'image-studio',
    tools: [
      {
        id: 'convert',
        name: 'Converter',
        title: 'Image Converter',
        path: 'image-studio/convert',
        icon: RefreshCw,
        about: 'Change format, one or hundreds at a time',
        words: 'convert change format png jpg jpeg webp avif tiff gif bmp heic svg photo image picture',
        key: '2',
      },
      {
        id: 'edit',
        name: 'Photo editor',
        title: 'Photo Editor',
        path: 'image-studio/edit',
        icon: Crop,
        about: 'Crop, straighten, adjust, filter and frame',
        words:
          'edit crop rotate flip straighten perspective adjust brightness contrast filter text watermark frame photo image',
        key: '3',
        milestone: 8,
      },
      {
        id: 'compress',
        name: 'Compressor',
        title: 'Image Compressor',
        path: 'image-studio/compress',
        icon: Shrink,
        about: 'Make files smaller and compare the result',
        words: 'compress reduce shrink smaller file size kb optimise optimize image photo',
        milestone: 8,
      },
      {
        id: 'resize',
        name: 'Resizer',
        title: 'Image Resizer',
        path: 'image-studio/resize',
        icon: Scaling,
        about: 'Exact sizes, limits and platform sizes',
        words: 'resize scale dimensions pixels instagram amazon whatsapp image photo',
        milestone: 8,
      },
      {
        id: 'background',
        name: 'Plain background',
        title: 'Background Tools',
        path: 'image-studio/background',
        icon: Eraser,
        about: 'Erase a plain backdrop by colour or brush',
        words: 'background erase remove plain white transparent brush image',
        milestone: 8,
      },
      {
        id: 'colour',
        name: 'Colour picker',
        title: 'Colour Picker',
        path: 'image-studio/colour',
        icon: Droplet,
        about: 'Read colours and palettes from an image',
        words: 'color picker palette hex rgb eyedropper image',
        milestone: 8,
      },
      {
        id: 'metadata',
        name: 'Metadata',
        title: 'Metadata Tools',
        path: 'image-studio/metadata',
        icon: Tag,
        about: 'See and remove camera and location details',
        words: 'exif gps location camera privacy clean strip image',
        milestone: 8,
      },
      {
        id: 'utilities',
        name: 'Utilities',
        path: 'image-studio/utilities',
        icon: Wrench,
        about: 'Merge, split, favicons, duplicates, print size and more',
        words: 'merge split favicon duplicate compare print screenshot',
        key: '0',
        milestone: 8,
      },
    ],
  },
  {
    name: 'Creative Studio',
    icon: Palette,
    path: 'creative',
    tools: [
      {
        id: 'design',
        name: 'Design',
        title: 'Design Studio',
        path: 'creative/design',
        icon: Layers,
        about: 'Layers, text, shapes, blending and guides',
        words: 'design layers canvas poster banner text shapes graphic',
        key: '4',
        milestone: 9,
      },
      {
        id: 'templates',
        name: 'Templates',
        path: 'creative/templates',
        icon: LayoutGrid,
        about: 'Editable layouts for shops and social',
        words: 'template layout banner story post sale',
        milestone: 9,
      },
      {
        id: 'ecommerce',
        name: 'Ecommerce',
        title: 'Ecommerce Studio',
        path: 'creative/ecommerce',
        icon: Store,
        about: 'One layout, every product, in one run',
        words: 'ecommerce product amazon flipkart listing batch catalogue photo',
        milestone: 9,
      },
      {
        id: 'colourlab',
        name: 'Colour lab',
        title: 'Colour Lab',
        path: 'creative/colour-lab',
        icon: SwatchBook,
        about: 'Harmony, gradients, contrast and brand palettes',
        words: 'color harmony gradient contrast brand palette',
        milestone: 9,
      },
    ],
  },
  {
    name: 'AI Lab',
    icon: Sparkles,
    path: 'ai',
    tools: [
      {
        id: 'ai-cut',
        name: 'Background removal',
        title: 'AI Background Removal',
        path: 'ai/background',
        icon: Sparkles,
        about: 'A neural network finds the subject',
        words: 'ai remove background cutout cut out transparent subject image photo',
        key: '5',
        milestone: 10,
      },
      {
        id: 'ai-select',
        name: 'Object selection',
        title: 'AI Object Selection',
        path: 'ai/select',
        icon: MousePointerClick,
        about: 'Click an object to cut it out',
        words: 'ai select object click mask segment',
        milestone: 10,
      },
      {
        id: 'ai-upscale',
        name: 'Upscaling',
        title: 'AI Upscaling',
        path: 'ai/upscale',
        icon: ZoomIn,
        about: 'Enlarge 2 or 4 times with added detail',
        words: 'ai upscale enlarge bigger resolution super image photo',
        milestone: 10,
      },
      {
        id: 'ai-enhance',
        name: 'Enhance',
        title: 'AI Enhance',
        path: 'ai/enhance',
        icon: SunMedium,
        about: 'Reduce noise and compression marks',
        words: 'ai enhance improve denoise noise sharpen quality image photo',
        milestone: 10,
      },
    ],
  },
  {
    name: '3D Studio',
    icon: Box,
    path: '3d',
    tools: [
      {
        id: '3d',
        name: 'Scene editor',
        title: '3D Studio',
        path: '3d',
        icon: Boxes,
        about: 'Shapes, materials, light, water, particles, animation',
        words: '3d scene model render material light animation water particles bloom',
        key: '6',
        milestone: 11,
      },
      {
        id: 'mockups',
        name: 'Product mockups',
        title: 'Product Mockups',
        path: '3d/mockups',
        icon: Package,
        about: 'Put your product picture in a lit 3D scene',
        words: '3d product mockup bottle box jar packaging render',
        milestone: 11,
      },
    ],
  },
  {
    name: 'Automation Lab',
    icon: Workflow,
    path: 'automation',
    tools: [
      {
        id: 'workflows',
        name: 'Workflows',
        path: 'automation/workflows',
        icon: Workflow,
        about: 'Chain steps and run them on many images',
        words: 'automation workflow batch steps recipe',
        key: '7',
        milestone: 12,
      },
      {
        id: 'workspace',
        name: 'Batch workspace',
        path: 'automation/workspace',
        icon: FileStack,
        about: 'Sort, select and export everything you have open',
        words: 'batch workspace files sort select export images',
        key: '8',
        milestone: 12,
      },
      {
        id: 'presets',
        name: 'Export presets',
        path: 'automation/presets',
        icon: Save,
        about: 'Sizes and formats you use again and again',
        words: 'export preset amazon instagram whatsapp print',
      },
    ],
  },
  {
    name: 'Projects & Assets',
    icon: Blocks,
    path: 'projects',
    tools: [
      {
        id: 'projects',
        name: 'Projects',
        path: 'projects',
        icon: Blocks,
        about: 'Saved designs and 3D scenes',
        words: 'project saved open history version import',
        key: '9',
        milestone: 7,
      },
      {
        id: 'assets',
        name: 'Assets',
        path: 'projects/assets',
        icon: Images,
        about: 'Files you keep, with folders, tags and search',
        words: 'assets files logos keep tags folders favourites duplicates models',
        milestone: 6,
      },
      {
        id: 'library',
        name: 'Library',
        path: 'projects/library',
        icon: LibraryBig,
        about: 'Your palettes, materials, templates and workflows',
        words: 'library assets palettes materials saved',
        milestone: 9,
      },
      {
        id: 'storage',
        name: 'Storage',
        path: 'projects/storage',
        icon: Database,
        about: 'Backups, space used and clean-up',
        words: 'storage backup restore export space quota clean disk database offline',
        milestone: 7,
      },
    ],
  },
];

export const PERFORMANCE: Tool = {
  id: 'performance',
  name: 'Performance',
  path: 'performance',
  icon: ChartNoAxesColumn,
  about: 'What is running and how long it takes',
  words: 'performance speed tasks queue memory workers gpu cpu monitor faster',
  milestone: 13,
};
export const SETTINGS: Tool = {
  id: 'settings',
  name: 'Settings',
  path: 'settings',
  icon: SettingsIcon,
  about: 'Theme, defaults and shortcuts',
  words: 'settings preferences options theme',
  key: ',',
};

/** The pages about the person. They are in the profile menu and not among the tools. */
export const ACCOUNT_PAGES: Tool[] = [
  {
    id: 'account-profile',
    name: 'Profile',
    path: 'account/profile',
    icon: UserRound,
    about: 'Your name and picture',
    words: 'account profile name avatar picture photo email',
  },
  {
    id: 'account-security',
    name: 'Security',
    path: 'account/security',
    icon: LockKeyhole,
    about: 'Change your password',
    words: 'account security password change',
  },
  {
    id: 'account-sessions',
    name: 'Devices',
    path: 'account/sessions',
    icon: MonitorSmartphone,
    about: 'Where you are signed in',
    words: 'account sessions devices sign out logout everywhere',
  },
  {
    id: 'account-preferences',
    name: 'Preferences',
    path: 'account/preferences',
    icon: SlidersHorizontal,
    about: 'Theme and what you use PixelVolt for',
    words: 'account preferences theme interests',
  },
];

export const STUDIO_TOOLS: Tool[] = WORKSPACES.flatMap((w) => w.tools);
export const ALL_TOOLS: Tool[] = [DASHBOARD, ...STUDIO_TOOLS, PERFORMANCE, SETTINGS];

export const appPath = (path: string): string => (path ? `/app/${path}` : '/app');
export const titleOf = (t: Tool): string => t.title ?? t.name;
export const workspaceOf = (t: Tool): Workspace | undefined => WORKSPACES.find((w) => w.tools.includes(t));

/** The tool an address belongs to. */
export function toolAt(pathname: string): Tool | undefined {
  const path = pathname.replace(/^\/app\/?/, '').replace(/\/+$/, '');
  return [...ALL_TOOLS, ...ACCOUNT_PAGES].find((t) => t.path === path);
}
