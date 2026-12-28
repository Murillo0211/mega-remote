import {readFileSync} from 'node:fs';
import {presets} from '../guides.mjs';
const raw=readFileSync(new URL('../../tracker/guides.js',import.meta.url),'utf8');
export const library=presets(JSON.parse(raw.split('const GUIDES = ')[1].trim().slice(0,-1)));
