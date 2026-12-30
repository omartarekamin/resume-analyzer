import { eq, inArray } from 'drizzle-orm';
import { db } from './client.js';
import { analysisResults, submissions } from './schema.js';

export async function deleteUserRows(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: submissions.id })
      .from(submissions)
      .where(eq(submissions.userId, userId));
    const submissionIds = rows.map((row) => row.id);
    if (submissionIds.length === 0) {
      return;
    }

    await tx.delete(analysisResults).where(inArray(analysisResults.submissionId, submissionIds));
    await tx.delete(submissions).where(eq(submissions.userId, userId));
  });
}
