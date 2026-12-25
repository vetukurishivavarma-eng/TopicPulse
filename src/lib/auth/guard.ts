import { ApiError } from "../errors";
import { getSessionUser } from "./session";
import type { PublicUser } from "../types";

export async function requireUser(): Promise<PublicUser> {
  const user = await getSessionUser();
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Please sign in to continue.");
  return user;
}
