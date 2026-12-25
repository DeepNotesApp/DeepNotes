/** What is asked about a group that is about to be made. */
export interface NewGroup {
  name: string;
  /** The user's display name in it */
  memberName: string;
  isPublic: boolean;
  isPasswordProtected: boolean;
  password: string;
}

export const newGroup = (): NewGroup => ({
  name: '',
  memberName: '',
  isPublic: false,
  isPasswordProtected: false,
  password: '',
});

/** As the calls that make a group take it. */
export const groupCreation = (group: NewGroup) => ({
  groupName: group.name,
  groupMemberName: group.memberName,
  groupIsPublic: group.isPublic,
  groupPassword: group.isPasswordProtected ? group.password : undefined,
});
