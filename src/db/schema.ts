import { integer, jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email'),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aiWorkspaceItems = pgTable('ai_workspace_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  toolType: text('tool_type').notNull(),
  title: text('title').notNull(),
  inputSummary: text('input_summary').notNull(),
  outputJson: jsonb('output_json').$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const semanticLibrary = pgTable('semantic_library', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  category: text('category').notNull().default('note'),
  embeddingJson: text('embedding_json').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export type SqlUser = typeof users.$inferSelect;
export type AiWorkspaceItem = typeof aiWorkspaceItems.$inferSelect;
export type SemanticLibraryItem = typeof semanticLibrary.$inferSelect;
