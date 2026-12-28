/**
 * The one person who approves spaces. Everyone else, including other platform administrators, has to ask.
 * SPACE_APPROVER_EMAIL changes it without a code change.
 */
const DEFAULT_APPROVER = "guttorsbueno@gmail.com";

export function spaceApproverEmail(): string {
  return (process.env.SPACE_APPROVER_EMAIL?.trim() || DEFAULT_APPROVER).toLowerCase();
}

export function isSpaceApprover(email: string | null | undefined): boolean {
  return Boolean(email) && email!.trim().toLowerCase() === spaceApproverEmail();
}
