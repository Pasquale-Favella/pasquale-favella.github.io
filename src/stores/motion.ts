import { z } from "zod";
import { atomWithSchemaStorage } from "./storage";

/**
 * Whether the visitor paused the ink animations ("Pause motion"). Remembered between visits; read
 * after mount, since the landing is rendered on the server with motion on.
 */
export const motionPausedAtom = atomWithSchemaStorage("site:motion-paused", z.boolean(), false);
