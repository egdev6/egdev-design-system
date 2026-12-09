import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GITHUB_REPO, isReleaseTag } from '../packages/cli/src/github-release.mjs';
import { readRelease } from '../packages/cli/src/release.mjs';
import { RELEASE_MANIFEST_FILE, releaseMembers, tarballName } from './lib/pack-packages.mjs';
import { packArguments, runChecked, withPackDirectory } from './lib/release-command.mjs';

const defaultRoot = fileURLToPath(new URL('../', import.meta.url));
const usage = 'Usage: pnpm release:publish-gh --tag <tag> [--dry-run]\n';

function parseOptions(args) {
  let tag;
  let dryRun = false;
  for (let index = 0; index < args.length; index++) {
    if (args[index] === '--dry-run' && !dryRun) {
      dryRun = true;
    } else if (args[index] === '--tag' && tag === undefined) {
      index++;
      tag = args[index];
      if (!tag || !isReleaseTag(tag)) {
        return null;
      }
    } else {
      return null;
    }
  }
  return tag ? { tag, dryRun } : null;
}

function uploadArguments(tag, directory, files) {
  const assets = [RELEASE_MANIFEST_FILE, ...files].map((file) => join(directory, file));
  return ['release', 'create', '--repo', GITHUB_REPO, '--verify-tag', '--generate-notes', '--', tag, ...assets];
}

export function runCli(
  args,
  {
    root = defaultRoot,
    spawn = spawnSync,
    stdout = (text) => process.stdout.write(text),
    stderr = (text) => process.stderr.write(text)
  } = {}
) {
  if (args.length === 1 && args[0] === '--help') {
    stdout(usage);
    return 0;
  }
  const options = parseOptions(args);
  if (!options) {
    stderr(usage);
    return 2;
  }
  const { tag, dryRun } = options;
  try {
    if (dryRun) {
      const files = releaseMembers(root).map(({ name, version }) => tarballName(name, version));
      stdout('Dry run: no packing or publishing.\n');
      stdout(`  pnpm ${packArguments('<temp>').join(' ')}\n`);
      stdout(`  gh ${uploadArguments(tag, '<temp>', files).join(' ')}\n`);
      return 0;
    }
    const io = { root, stdout, stderr };
    withPackDirectory((directory) => {
      runChecked(spawn, 'pnpm', packArguments(directory), io);
      const release = readRelease(directory);
      if (release.dirty) {
        throw new Error('Cannot publish a dirty release: run from a clean checkout of the tag.');
      }
      const files = release.packages.map(({ file }) => file);
      runChecked(spawn, 'gh', uploadArguments(tag, directory, files), io);
    });
    return 0;
  } catch (error) {
    stderr(`${error.message}\n`);
    return 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = runCli(process.argv.slice(2));
}
