"use client";

/**
 * The empty <style> that carries the page's CSP nonce for the Maps
 * JavaScript API (SEC-10, src/lib/security-headers.ts). Google copies the
 * nonce of the first `style[nonce]` on the page onto every <style> it
 * inserts, and it does that when the map first loads -- often long after the
 * page did.
 *
 * Why a Client Component that keeps its FIRST nonce (BUG-28): the proxy
 * makes a fresh nonce for every request, and that includes the RSC requests
 * behind router.refresh() and every Server Action that revalidates (signing
 * in, joining, leaving). Each of those re-renders the root layout with a new
 * nonce, and a plain <style nonce={nonce}> took it. But the browser enforces
 * the Content-Security-Policy of the document it first loaded, never of
 * later RSC responses, so the carrier now held a nonce that policy does not
 * allow. Google copied it and the browser refused every Maps style: the info
 * window drew as bare text over the map, with no card, no close button, and
 * the off-screen attribution text showing.
 *
 * useState's initial value is the nonce this document was served with (the
 * server HTML and the hydrating client agree on it), and later props are
 * ignored on purpose.
 */

import { useState } from "react";

export default function CspNonceStyle({ nonce }: { nonce: string }) {
  const [documentNonce] = useState(nonce);
  return <style nonce={documentNonce} />;
}
