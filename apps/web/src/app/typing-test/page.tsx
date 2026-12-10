import { permanentRedirect } from "next/navigation";

/** The typing test is the home page now: the old address keeps working. */
export default function TypingTestRedirect() {
  permanentRedirect("/");
}
