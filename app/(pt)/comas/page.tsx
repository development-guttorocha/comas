import { permanentRedirect } from "next/navigation";

/** The landing moved to `/`. */
export default function ComasLandingMoved() {
  permanentRedirect("/");
}
