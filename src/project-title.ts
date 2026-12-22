import type { Project } from './types';

/** The longest custom project name the native command accepts (storage::MAX_PROJECT_DISPLAY_NAME). */
export const MAX_PROJECT_DISPLAY_NAME = 80;

/** A project's user-facing title: its custom display name when set, else the folder name. */
export function projectTitle(project: Pick<Project, 'name' | 'displayName'> | null | undefined): string {
  return project ? project.displayName ?? project.name : '';
}

/** Trims a typed project name; empty clears it. Matches the native command's validation. */
export function normalizeProjectDisplayName(raw: string): string | null {
  const name = raw.trim();
  if (!name) return null;
  if (/[\u0000-\u001f\u007f-\u009f]/.test(name)) throw new Error('A project name cannot contain control characters.');
  if ([...name].length > MAX_PROJECT_DISPLAY_NAME) throw new Error(`A project name can be at most ${MAX_PROJECT_DISPLAY_NAME} characters.`);
  return name;
}

/** Derives a safe default alias from either a POSIX or Windows path. */
export function defaultFolderAlias(path: string): string {
  const trimmed = path.trim();
  const isWin = /^[A-Za-z]:[\\/]/.test(trimmed) || /^\\\\/.test(trimmed);
  const parts = (isWin ? trimmed.replace(/^\\\\\?\\/, '').split('\\') : trimmed.split('/')).filter(Boolean);
  let last = parts.at(-1) ?? trimmed;
  if (/^[A-Za-z]:$/.test(last)) last = last[0].toLowerCase();
  const clean = last.replace(/[\u0000-\u001f\u007f-\u009f\s/\\@"'“”()[\]{},;]/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 48);
  return clean || 'folder';
}

export interface ProjectRootInfo { key: string; alias: string; path: string; isPrimary: boolean; }

/** Returns `[primary, ...additionalFolders]` with unique display/mention aliases matching the Rust backend. */
export function projectRoots(project: Pick<Project, 'path' | 'additionalFolders'> | null | undefined): ProjectRootInfo[] {
  if (!project) return [];
  const taken = new Set<string>();
  const unique = (desired: string): string => {
    const base = desired.trim() || 'folder';
    if (!taken.has(base.toLowerCase())) { taken.add(base.toLowerCase()); return base; }
    let i = 2;
    while (taken.has(`${base}-${i}`.toLowerCase())) i++;
    const next = `${base}-${i}`;
    taken.add(next.toLowerCase());
    return next;
  };
  const out: ProjectRootInfo[] = [{
    key: project.path,
    alias: unique(defaultFolderAlias(project.path)),
    path: project.path,
    isPrimary: true,
  }];
  for (const extra of project.additionalFolders ?? []) {
    const desired = extra.alias?.trim() || defaultFolderAlias(extra.path);
    out.push({ key: extra.path, alias: unique(desired), path: extra.path, isPrimary: false });
  }
  return out;
}
