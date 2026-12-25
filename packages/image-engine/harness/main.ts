/* A bare page with the engine on it, for tools/parity.mjs. It is not part of the app. */
import * as engine from '../src/index';

Object.assign(window, { engine });
