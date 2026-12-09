// GitHub is a transport for the same tarball set as a local folder (issue #755).
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ReleaseError, readRelease } from './release.mjs';

export const GITHUB_REPO = 'egdev6/egdev-design-system';

/** @param {string} tag */
const hasTagArgument = (tag) => tag !== '' && !tag.startsWith('-');

/** The owner-side publisher's literal `--tag` argument check. @param {string} tag */
export const isReleaseTag = (tag) => hasTagArgument(tag) && !/\s/.test(tag);

/**
 * Validate the name under refs/tags using Git ref rules, without spawning git.
 * @param {string} tag
 */
export function isGitReleaseTag(tag) {
  if (!hasTagArgument(tag) || tag === '@' || tag.endsWith('.') || tag.includes('..') || tag.includes('@{')) {
    return false;
  }
  if (tag.split('/').some((part) => part === '' || part.startsWith('.') || part.endsWith('.lock'))) {
    return false;
  }
  for (const character of tag) {
    const code = character.charCodeAt(0);
    if (code <= 0x20 || code === 0x7f || '~^:?*[\\'.includes(character)) {
      return false;
    }
  }
  return true;
}

/** @typedef {(tag: string, directory: string) => void | Promise<void>} Downloader */

/** @type {Downloader} */
export const downloadRelease = (tag, directory) => {
  const patterns = ['--pattern', 'release.json', '--pattern', 'egdev-*.tgz'];
  const args = ['release', 'download', '--repo', GITHUB_REPO, '--dir', directory, ...patterns, '--', tag];
  const result = spawnSync('gh', args, { encoding: 'utf8', timeout: 120_000 });
  if (result.error && 'code' in result.error && result.error.code === 'ENOENT') {
    throw new Error('GitHub CLI (gh) was not found; install it or pass --from <dir>.');
  }
  if (result.error || result.status !== 0) {
    const reason = result.error?.message ?? (result.stderr?.trim() || result.signal || `exit ${result.status}`);
    throw new Error(`gh release download failed: ${reason}`);
  }
};

/**
 * Don't hand a downloaded set to the caller until every listed tarball is present and verified,
 * and every downloaded tarball was listed. The temp path is private; messages name the source.
 * @param {{ tag: string, directory: string, from: string, downloader: Downloader }} input
 */
export async function readGitHubRelease({ tag, directory, from, downloader }) {
  try {
    await downloader(tag, directory);
  } catch (error) {
    throw new ReleaseError(`Cannot download ${from}: ${error instanceof Error ? error.message : String(error)}`);
  }
  const release = readRelease(directory, from);
  const files = new Set(release.packages.map(({ file }) => file));
  const unlisted = readdirSync(directory)
    .sort()
    .find((file) => file.endsWith('.tgz') && !files.has(file));
  if (unlisted) {
    throw new ReleaseError(`Release file not listed: ${join(from, unlisted)} (not in ${join(from, 'release.json')}).`);
  }
  return release;
}
