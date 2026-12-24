import payload from './runabout-09-surface.json' with {type:'json'};
import {studyBuilder} from './runabout-exterior.js';

export * from './runabout.js';
export const runabout=studyBuilder(payload);
