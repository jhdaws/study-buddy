/**
 * Deliberately broken for the Sprint 5 rollback drill (V8, #154).
 *
 * Always answers HTTP 500. It is not linked from the UI, and neither the
 * smoke tests nor the e2e journeys hit it, so staging stays green and the
 * release can reach production. Detection is the uptime check pointed at
 * this URL (`docs/ops/monitoring.md`), then Instant Rollback.
 *
 * Remove this route in the fix-forward release after the drill.
 */

export const dynamic = "force-dynamic";

export function GET() {
  return new Response(
    "ROLLBACK DRILL (V8, #154): deliberate failure. Roll back to the previous production deployment per docs/ops/RUNBOOK.md.",
    {
      status: 500,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
      },
    },
  );
}
