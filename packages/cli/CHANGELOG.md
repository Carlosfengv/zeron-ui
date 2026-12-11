# Changelog

## 0.2.0-beta.21

- Release paired with the published Registry update adding `Counter` and `NotificationBell` components, `Tabs` numeric counter convergence, `CitedContent` / `Cited Answer`, `SankeyChart`, and `WorkspaceTabs`.
- Sync CLI release metadata and documentation with `main`.

## 0.2.0-beta.20

- Detect installed React, React DOM, and Tailwind CSS versions before writing files. Support compatible workspace, catalog, and alias dependency specifications.
- Install from a verified Registry snapshot. Check for local file conflicts and out-of-project paths, preserve previously installed files on repeat installs, and track JavaScript output.
- Initialize the Zeron theme and utilities, align default Next.js `src` aliases, and adapt recognized Next.js starter colors to semantic theme tokens.
- Restore encoded Registry images and fonts to their original bytes and include them in installation receipts.
- Improve framework detection and migration completion checks in `swap scan` and `swap check`.

## 0.2.0-beta.18 release preparation

- Check installed React and React DOM versions before Registry installation instead of guessing from manifest ranges. Support catalog/workspace/alias specifications when the installed runtime is compatible, and reject missing, mismatched, or incompatible runtimes before writing files.
- Includes the installation protections merged after beta.17: immutable recursive Registry snapshots, existing-file conflict detection, repeated-install preservation, path/symlink guards, JavaScript output tracking, and installed Tailwind compatibility checks.
- Registry assets rebuilt with the accompanying data-grid, data-table, temporal picker, Stepper, SortableCollection, and MCP-detail fixes.
