import { runaboutOBJ } from './src/runabout.mjs';
import { writeFileSync } from 'node:fs';
import { wavefront } from './src/model.mjs';
import { plate } from './src/plate.mjs';

writeFileSync(new URL('models/jaws.obj', import.meta.url), wavefront());
writeFileSync(new URL('models/jaws.svg', import.meta.url), plate());
writeFileSync(new URL('models/runabout-sections.obj', import.meta.url), runaboutOBJ());
