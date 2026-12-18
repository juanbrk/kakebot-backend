import { Family } from "../shared/types/family.types";
import { KakebotUser } from "../shared/types/user.types";

/** Input of `createUserWithFamilyOfOne`. */
export interface CreateUserWithFamilyParams {
  telegramUserId: string;
  displayName: string;
}

/** A user together with the family it belongs to. */
export interface UserWithFamily {
  user: KakebotUser;
  family: Family;
}

/** Result of `createUserWithFamilyOfOne`: `created` is false when the Telegram ID already had a user. */
export interface CreateUserWithFamilyResult extends UserWithFamily {
  created: boolean;
}
