import * as admin from "firebase-admin";
import { SaveBulkExpensesParams, SaveExpenseParams } from "../types/expense.types";
import { getDb } from "./db";

/**
 * Saves an expense record to Firestore.
 *
 * @return {string | null} The categoryId if a mapping exists, otherwise null
 */
export async function saveExpense({
  telegramUserId,
  familyId,
  createdByUserId,
  description,
  amount,
  date,
}: SaveExpenseParams): Promise<string | null> {
  const normalizedDesc = description.toLowerCase().trim();

  const existingMapping = await getDb()
    .collection("subcategory_mappings")
    .where("normalizedDesc", "==", normalizedDesc)
    .where("telegramUserId", "==", telegramUserId)
    .limit(1)
    .get();

  const categoryId = existingMapping.empty ?
    null :
    existingMapping.docs[0].data().categoryId;

  await getDb().collection("expenses").add({
    telegramUserId,
    familyId,
    createdByUserId,
    description,
    normalizedDesc,
    amount,
    categoryId,
    date: date ?? admin.firestore.Timestamp.now(),
    createdAt: admin.firestore.Timestamp.now(),
  });

  return categoryId;
}

/**
 * Saves several expenses of one user in a single batch.
 *
 * @param {SaveBulkExpensesParams} params - Owner, actor and the expenses to save
 * @return {Promise<void>}
 */
export async function saveBulkExpenses({
  telegramUserId,
  familyId,
  createdByUserId,
  expenses,
}: SaveBulkExpensesParams): Promise<void> {
  const mappingsSnapshot = await getDb()
    .collection("subcategory_mappings")
    .where("telegramUserId", "==", telegramUserId)
    .get();

  const categoryByDesc = new Map<string, string>();
  for (const doc of mappingsSnapshot.docs) {
    const mapping = doc.data();
    categoryByDesc.set(mapping.normalizedDesc, mapping.categoryId);
  }

  const batch = getDb().batch();
  const expensesRef = getDb().collection("expenses");
  const now = admin.firestore.Timestamp.now();

  for (const entry of expenses) {
    const normalizedDesc = entry.description.toLowerCase().trim();
    const categoryId = categoryByDesc.get(normalizedDesc) || null;

    batch.set(expensesRef.doc(), {
      telegramUserId,
      familyId,
      createdByUserId,
      description: entry.description,
      normalizedDesc,
      amount: entry.amount,
      categoryId,
      date: now,
      createdAt: now,
    });
  }

  await batch.commit();
}
