import type { SupabaseClient } from "@supabase/supabase-js";

// Number of consecutive "tweet missing" responses required before a clip is
// auto-rejected as deleted. The provider returns missing on real deletions
// but also on transient API blips (empty data on 200 OK, rate-limit edge
// cases, briefly-protected accounts).
export const MISSING_THRESHOLD = 3;

// Whether a "tweet missing" lookup should reject the clip.
//
// Ghostwriting campaigns (campaigns.allow_external_authors) are NEVER
// auto-rejected for a missing tweet: the post lives on someone else's
// account, so the clipper can't delete it and a missing lookup says nothing
// about their work. Those clips keep tracking on their last known
// impressions and finalize/pay out normally.
export function shouldRejectMissingTweet(opts: {
  ghostwritten: boolean;
  missingCount: number;
}): boolean {
  if (opts.ghostwritten) return false;
  return opts.missingCount >= MISSING_THRESHOLD;
}

// IDs of campaigns that accept posts from other accounts (ghostwriting).
export async function getGhostwritingCampaignIds(
  admin: SupabaseClient,
): Promise<Set<string>> {
  const { data, error } = await admin
    .from("campaigns")
    .select("id")
    .eq("allow_external_authors", true);
  if (error) throw new Error(`ghostwriting campaign lookup failed: ${error.message}`);
  return new Set((data ?? []).map((c: { id: string }) => c.id));
}
