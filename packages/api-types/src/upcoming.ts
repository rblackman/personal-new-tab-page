import type { z } from "zod";
import { fixtureSchema } from "./fixture";

export const upcomingSchema = fixtureSchema;

type Upcoming = z.infer<typeof upcomingSchema>;

export type { Upcoming as default };
