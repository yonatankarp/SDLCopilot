/** What other features call on tests first (see index.ts). Typed here so callers get it without importing the feature. */
export interface TestsFirstApi {
  /** Starts the test step after the plan is approved. False: skipped (with a note), so the build starts as usual. */
  start: (ticketId: string, note: string, byYou: boolean) => boolean;
  /** Starts the test step for one item of an item-by-item build. False: skipped (with a note), so the item's build starts as usual. */
  startItem: (ticketId: string, n: number, note: string, byYou: boolean) => boolean;
  /** One item's part of the record (its tests with before and after, or its skip note); null when it has none. */
  itemRecord: (items: import("../../core/store.ts").Item[], n: number) => string | null;
  /** The test files the test step committed: the build may not change them (relative to the worktree). */
  protectedFiles: (ticketId: string) => string[];
  /** The distinct commands to run again after the checks pass. Empty before the tests are committed. */
  commands: (ticketId: string, item?: number) => string[];
  /** The Tests first section for verification.md, or null when the step never ran. */
  record: (items: import("../../core/store.ts").Item[]) => string | null;
}

declare module "../../core/feature.ts" {
  interface FeatureApis { testsfirst: TestsFirstApi }
}
