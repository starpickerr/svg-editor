import star from '../../plugins/tree-star/TreeStarPlugin.js';
import box from '../../plugins/shape-box/BoxPlugin.js';
import stats from '../../plugins/stats/StatsPlugin.js';
import dir from '../../plugins/dir/DirPlugin.js';
import type { Assembly } from './Assembly.js';

export class CodePlugins {
  static activate(assembly: Assembly): void {
    assembly.add(stats, new URL('../../plugins/stats/package.json', import.meta.url));
    assembly.add(dir, new URL('../../plugins/dir/package.json', import.meta.url));
    assembly.add(box, new URL('../../plugins/shape-box/package.json', import.meta.url));
    assembly.add(star, new URL('../../plugins/tree-star/package.json', import.meta.url));
  }
}
