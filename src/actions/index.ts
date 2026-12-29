import { db } from "@db/index";
import { messagesTable, type Message } from "@db/schema";
import { z } from "astro/zod";
import { ActionError, defineAction } from "astro:actions";
import { sql } from "drizzle-orm";
import { MAX_DOODLE_LENGTH, parseDoodle } from "@lib/doodle";
import { notifyWebhook } from "./webhook";

export const server = {
  sendMessage: defineAction({
    accept: "form",
    input: z.object({
      name: z.string().min(1).max(100),
      link: z
        .url({ protocol: /^https?$/ })
        .max(500)
        .optional(),
      source: z.string().max(50).optional(),
      message: z.string().min(1).max(5000),
      doodle: z
        .string()
        .max(MAX_DOODLE_LENGTH)
        .transform((text, context) => {
          const doodle = parseDoodle(text);
          if (doodle) return doodle;
          context.addIssue({ code: "custom", message: "Invalid doodle" });
          return z.NEVER;
        })
        .optional(),
      potofhoney: z
        .string()
        .optional()
        .refine((val) => !val),
    }),
    handler: async (input) => {
      try {
        const { potofhoney, doodle, ...messageData } = input;
        await db.insert(messagesTable).values({
          ...messageData,
          doodle: doodle && JSON.stringify(doodle),
        });

        try {
          await notifyWebhook(messageData as Message, doodle);
        } catch (webhookError) {
          console.warn("Webhook notification failed:", webhookError);
        }

        return { success: true };
      } catch (error) {
        if (error instanceof ActionError) {
          throw error;
        }

        console.error("Failed to insert message:", error);
        throw new ActionError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to save message. Please try again.",
        });
      }
    },
  }),

  getMessages: defineAction({
    handler: async () => {
      const messages = await db
        .select()
        .from(messagesTable)
        .where(sql`${messagesTable.approved} = 1`);

      return messages;
    },
  }),
};
