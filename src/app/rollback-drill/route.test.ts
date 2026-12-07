import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /rollback-drill (V8 drill)", () => {
  it("answers 500 so the uptime check can notice it", async () => {
    const response = GET();
    expect(response.status).toBe(500);
    expect(await response.text()).toMatch(/ROLLBACK DRILL/);
  });
});
