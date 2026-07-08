import { STAGE } from "./constants";

/**
 * Central access rules for the review workflow. Kept pure (no DB calls) so
 * every page/action derives the same answer from the same few facts —
 * see chats/chat1.md for the access model this encodes:
 *   - nobody sees anyone else's results except HR
 *   - release happens in two stages: HR -> manager, then HR -> employee
 *   - a manager only ever sees their own direct reports
 *   - peer review identities are never revealed below HR
 */

export type ViewerRole = "STAFF" | "HR";

export function canViewResults(opts: {
  viewerRole: ViewerRole;
  isSelf: boolean;
  isDirectManager: boolean;
  stage: number;
  isComplete: boolean;
}): boolean {
  if (!opts.isComplete) return false;
  if (opts.viewerRole === "HR") return true;
  if (opts.isSelf) return opts.stage >= STAGE.RELEASED;
  if (opts.isDirectManager) return opts.stage >= STAGE.WITH_MANAGEMENT;
  return false;
}

export function canRequestReflection(opts: {
  isDirectManager: boolean;
  isComplete: boolean;
  stage: number;
  alreadyRequested: boolean;
}): boolean {
  return opts.isDirectManager && opts.isComplete && opts.stage >= STAGE.WITH_MANAGEMENT && !opts.alreadyRequested;
}

export function canAccessHRReport(viewerRole: ViewerRole): boolean {
  return viewerRole === "HR";
}

export function canChangeReleaseStage(viewerRole: ViewerRole): boolean {
  return viewerRole === "HR";
}

export function canRevealPeerIdentities(viewerRole: ViewerRole): boolean {
  return viewerRole === "HR";
}

export function isProfileComplete(opts: { hasSelf: boolean; peerCount: number; hasManagement: boolean }): boolean {
  return opts.hasSelf && opts.peerCount >= 1 && opts.hasManagement;
}
