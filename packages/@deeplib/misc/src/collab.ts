export enum CollabMessageType {
  DOC,
  AWARENESS,
}

export enum CollabServerDocMessageType {
  ALL_UPDATES_UNMERGED,
  SINGLE_UPDATE,
  SINGLE_UPDATE_ACK,
  /** Some of the stored updates: the client asks for those after them */
  UPDATES_PART,
}

export enum CollabClientDocMessageType {
  ALL_UPDATES_UNMERGED_RESPONSE,
  SINGLE_UPDATE,
  NEXT_UPDATES,
}
