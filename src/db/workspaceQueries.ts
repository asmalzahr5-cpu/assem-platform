import { and, desc, eq } from 'drizzle-orm';
import { sqlDb } from './index.ts';
import {
  aiWorkspaceItems,
  semanticLibrary,
  users,
  type AiWorkspaceItem,
  type SemanticLibraryItem,
  type SqlUser,
} from './schema.ts';

export async function getOrCreateSqlUser(input: {
  uid: string;
  email: string | null;
  displayName: string | null;
}): Promise<SqlUser> {
  try {
    const existing = await sqlDb
      .select()
      .from(users)
      .where(eq(users.uid, input.uid))
      .limit(1);
    if (existing.length > 0) {
      return existing[0];
    }

    const [created] = await sqlDb
      .insert(users)
      .values({
        uid: input.uid,
        email: input.email,
        displayName: input.displayName,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: input.email,
          displayName: input.displayName,
        },
      })
      .returning();

    return created;
  } catch (error) {
    console.error('SQL getOrCreateSqlUser failed:', error);
    throw new Error('تعذر مزامنة ملف المستخدم مع قاعدة البيانات.', { cause: error });
  }
}

export async function listWorkspaceItems(
  userId: number,
  toolType?: string
): Promise<AiWorkspaceItem[]> {
  try {
    if (toolType) {
      return await sqlDb
        .select()
        .from(aiWorkspaceItems)
        .where(
          and(
            eq(aiWorkspaceItems.userId, userId),
            eq(aiWorkspaceItems.toolType, toolType)
          )
        )
        .orderBy(desc(aiWorkspaceItems.createdAt))
        .limit(50);
    }
    return await sqlDb
      .select()
      .from(aiWorkspaceItems)
      .where(eq(aiWorkspaceItems.userId, userId))
      .orderBy(desc(aiWorkspaceItems.createdAt))
      .limit(50);
  } catch (error) {
    console.error('SQL listWorkspaceItems failed:', error);
    throw new Error('تعذر قراءة السجلات المحفوظة.', { cause: error });
  }
}

export async function createWorkspaceItem(input: {
  userId: number;
  toolType: string;
  title: string;
  inputSummary: string;
  outputJson: Record<string, unknown>;
}): Promise<AiWorkspaceItem> {
  try {
    const [inserted] = await sqlDb
      .insert(aiWorkspaceItems)
      .values({
        userId: input.userId,
        toolType: input.toolType,
        title: input.title.slice(0, 180),
        inputSummary: input.inputSummary.slice(0, 800),
        outputJson: input.outputJson,
      })
      .returning();
    return inserted;
  } catch (error) {
    console.error('SQL createWorkspaceItem failed:', error);
    throw new Error('تعذر حفظ النتيجة في قاعدة البيانات.', { cause: error });
  }
}

export async function deleteWorkspaceItem(
  id: number,
  userId: number
): Promise<boolean> {
  try {
    const deleted = await sqlDb
      .delete(aiWorkspaceItems)
      .where(and(eq(aiWorkspaceItems.id, id), eq(aiWorkspaceItems.userId, userId)))
      .returning({ id: aiWorkspaceItems.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('SQL deleteWorkspaceItem failed:', error);
    throw new Error('تعذر حذف السجل من قاعدة البيانات.', { cause: error });
  }
}

export async function listSemanticItems(
  userId: number
): Promise<SemanticLibraryItem[]> {
  try {
    return await sqlDb
      .select()
      .from(semanticLibrary)
      .where(eq(semanticLibrary.userId, userId))
      .orderBy(desc(semanticLibrary.createdAt))
      .limit(100);
  } catch (error) {
    console.error('SQL listSemanticItems failed:', error);
    throw new Error('تعذر جلب المكتبة الدلالية.', { cause: error });
  }
}

export async function createSemanticItem(input: {
  userId: number;
  title: string;
  content: string;
  category: string;
  embedding: number[];
}): Promise<SemanticLibraryItem> {
  try {
    const [inserted] = await sqlDb
      .insert(semanticLibrary)
      .values({
        userId: input.userId,
        title: input.title.slice(0, 180),
        content: input.content.slice(0, 4000),
        category: input.category.slice(0, 60),
        embeddingJson: JSON.stringify(input.embedding),
      })
      .returning();
    return inserted;
  } catch (error) {
    console.error('SQL createSemanticItem failed:', error);
    throw new Error('تعذر حفظ العنصر في المكتبة الدلالية.', { cause: error });
  }
}

export async function deleteSemanticItem(
  id: number,
  userId: number
): Promise<boolean> {
  try {
    const deleted = await sqlDb
      .delete(semanticLibrary)
      .where(and(eq(semanticLibrary.id, id), eq(semanticLibrary.userId, userId)))
      .returning({ id: semanticLibrary.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('SQL deleteSemanticItem failed:', error);
    throw new Error('تعذر حذف العنصر من المكتبة الدلالية.', { cause: error });
  }
}
