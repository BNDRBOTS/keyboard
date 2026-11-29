import { index, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";

export const messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    sessionId: varchar("session_id", { length: 64 }).notNull(),
    role: varchar("role", { length: 16 }).notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("messages_session_idx").on(t.sessionId, t.createdAt)],
);

export type MessageRow = typeof messages.$inferSelect;
