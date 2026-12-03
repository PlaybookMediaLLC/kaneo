import { isOwnerRole } from "@/lib/is-owner-role";

type OwnershipMember = {
  id: string;
  role: string;
  userId: string;
};

export function getOwnershipCandidates<T extends OwnershipMember>(
  members: T[],
  currentUserId: string | undefined,
) {
  return {
    currentOwner: members.find((member) => isOwnerRole(member.role)),
    eligibleNewOwners: members.filter(
      (member) => !isOwnerRole(member.role) && member.userId !== currentUserId,
    ),
  };
}
