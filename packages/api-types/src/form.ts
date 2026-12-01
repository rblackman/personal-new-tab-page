import { z } from "zod";

export const formSchema = z.enum(["W", "D", "L"]);

type Form = z.infer<typeof formSchema>;

export type { Form as default };
