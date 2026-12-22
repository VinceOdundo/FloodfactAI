import "server-only";
import { matchScore, MATCH_THRESHOLD } from "@/lib/core/match";
import type { LiveCheck } from "@/lib/core/verdicts";
import { audit, one, rows, transaction } from "@/lib/db";
import { enqueue } from "@/lib/jobs";

/** Publishes the approved revision. The database refuses if anything is missing. */
export async function publish(checkId: string, staff: { id: string; email: string }, correctionNote: string | null) {
  await transaction(async (db) => {
    await db.query("select rekodi.publish_check($1, $2, $3)", [checkId, staff.id, correctionNote]);
    const live = (await one<LiveCheck>("select * from rekodi.live_checks where check_id = $1", [checkId], db))!;
    // Other open questions that this check also answers.
    const open = await rows<{ id: string; text: string }>("select id, text from rekodi.claims where status in ('new', 'checking')", [], db);
    const answered = open.filter((c) => matchScore(c.text, live) >= MATCH_THRESHOLD).map((c) => c.id);
    await db.query(
      `update rekodi.claims set status = 'checked', check_id = $1
       where id = any($2) or id = (select claim_id from rekodi.checks where id = $1)`, [checkId, answered]);
    await enqueue("updates", { checkId }, db);
    await audit(staff.email, correctionNote ? "correct" : "publish", checkId, { revision: live.revision, correctionNote }, db);
  });
}
