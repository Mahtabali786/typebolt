/**
 * A hint, kept in this browser, that the visitor was signed in last time. The header uses it
 * to draw the right buttons in the first paint, before the session check answers: a script
 * in <head> marks <html data-signed-in> from it, and CSS shows one set or the other.
 */
export const SIGNED_IN_HINT_KEY = "typinglab:signed-in";

/** Runs in <head> before the first paint. */
export const sessionHintScript = `(function(){try{if(localStorage.getItem("${SIGNED_IN_HINT_KEY}")==="1")document.documentElement.dataset.signedIn=""}catch(_){}})();`;

/** Whether this browser was signed in last time (false when unknown). */
export function wasSignedIn(): boolean {
  try {
    return localStorage.getItem(SIGNED_IN_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

/** Records what the session check found, for the next first paint. */
export function rememberSignedIn(signedIn: boolean): void {
  try {
    if (signedIn) localStorage.setItem(SIGNED_IN_HINT_KEY, "1");
    else localStorage.removeItem(SIGNED_IN_HINT_KEY);
  } catch {
    // Storage blocked: the header still settles once the session check answers.
  }
  if (signedIn) document.documentElement.dataset.signedIn = "";
  else delete document.documentElement.dataset.signedIn;
}
