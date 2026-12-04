import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import CspNonceStyle from "./CspNonceStyle";

afterEach(cleanup);

const carrier = () => document.querySelector<HTMLStyleElement>("style[nonce]");

describe("<CspNonceStyle> (BUG-28)", () => {
  it("carries the nonce the document was served with", () => {
    render(<CspNonceStyle nonce="first-request-nonce" />);
    expect(carrier()?.nonce).toBe("first-request-nonce");
  });

  it("keeps that nonce when a refresh re-renders the layout with a new request's", () => {
    // router.refresh() and revalidating Server Actions re-render the root
    // layout with the nonce of their own request, which the document's CSP
    // does not allow. Taking it made Google's styles fail to load.
    const { rerender } = render(<CspNonceStyle nonce="first-request-nonce" />);
    rerender(<CspNonceStyle nonce="refresh-request-nonce" />);

    expect(document.querySelectorAll("style[nonce]")).toHaveLength(1);
    expect(carrier()?.nonce).toBe("first-request-nonce");
  });

  it("is empty, so it adds no styles of its own", () => {
    render(<CspNonceStyle nonce="first-request-nonce" />);
    expect(carrier()?.textContent).toBe("");
  });
});
