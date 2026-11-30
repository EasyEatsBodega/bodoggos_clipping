-- Restore ghostwritten clips that the poll/finalize crons auto-rejected as
-- "tweet_deleted".
--
-- Ghostwriting campaigns (campaigns.allow_external_authors) post to someone
-- else's account, so the clipper can't delete the tweet and a missing lookup
-- from the X provider says nothing about their work. The crons no longer
-- reject these (lib/ghostwriting.ts); this puts back the ones already hit.
--
-- Restored clips go back to 'tracking' with the missing counter cleared:
--   * still inside their window  -> poll-clips keeps tracking them
--   * window already over        -> the next finalize-clips run (01:00 UTC)
--     completes them on fresh or last known impressions and computes the
--     payout (weekly base, sponsored bonus and CPM all ride the snapshots
--     that were taken at submit time).
--
-- Weekly base guard: the weekly base rides on the first counting clip of
-- each ET week. If this clip carried it and, after it was rejected, a later
-- clip that week picked the base up instead, keep the base on that later
-- clip and strip it from the restored one (its sponsored bonus stays).

with restorable as (
  select c.id, c.clipper_id, c.campaign_id, c.submitted_at,
         k.weekly_base_pay_usd is not null as weekly_base
  from public.clips c
  join public.campaigns k on k.id = c.campaign_id
  where c.status = 'rejected'
    and c.rejected_reason = 'tweet_deleted'
    and k.allow_external_authors
),
base_taken_elsewhere as (
  select r.id
  from restorable r
  where r.weekly_base
    and exists (
    select 1
    from public.clips o
    where o.clipper_id = r.clipper_id
      and o.campaign_id = r.campaign_id
      and o.id <> r.id
      and o.status <> 'rejected'
      and o.flat_fee_snapshot - coalesce(o.sponsored_bonus_snapshot, 0) > 0
      and date_trunc('week', o.submitted_at at time zone 'America/New_York')
        = date_trunc('week', r.submitted_at at time zone 'America/New_York')
  )
)
update public.clips c
set status             = 'tracking',
    rejected_reason    = null,
    missing_poll_count = 0,
    flat_fee_snapshot  = case
      when c.id in (select id from base_taken_elsewhere)
        then coalesce(c.sponsored_bonus_snapshot, 0)
      else c.flat_fee_snapshot
    end
where c.id in (select id from restorable);
