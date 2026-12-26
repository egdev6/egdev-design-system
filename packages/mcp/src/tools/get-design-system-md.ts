import { renderSystemMd, type Surface } from '@egdev/system';
import type { Artifact } from '../artifact.js';

export function getDesignSystemMd(data: Artifact, surface?: Surface): string {
  return renderSystemMd(data, surface);
}
