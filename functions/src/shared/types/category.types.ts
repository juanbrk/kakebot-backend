import { FamilyOwnedFields } from "./family.types";
import { FirestoreTimestamp } from "./timestamp.types";

export type CategoryType = "income" | "expense" | "both";

/** A document of the `categories` collection. */
export interface Category extends FamilyOwnedFields {
  id: string;
  name: string;
  type: CategoryType;
  icon?: string;
  color?: string;
  subcategories?: string[];
  isFixed?: boolean;
}

/** A document of the `subcategory_mappings` collection: a normalized description mapped to its category. */
export interface SubcategoryMapping extends FamilyOwnedFields {
  id?: string;
  normalizedDesc: string;
  displayName: string;
  categoryId: string;
  telegramUserId: string;
  createdAt: FirestoreTimestamp;
}
