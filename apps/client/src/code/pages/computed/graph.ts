import { once } from 'lodash';
import { type ClientServices, clientServices } from 'src/code/services';

import { createGroupAccessKeyrings } from './group-access-keyrings';
import { createGroupContentKeyrings } from './group-content-keyrings';
import { createGroupInternalKeyrings } from './group-internal-keyrings';
import { createGroupInvitationNames } from './group-invitation-names';
import { createGroupMemberNames } from './group-member-names';
import { createGroupNames } from './group-names';
import { createGroupPrivateKeyrings } from './group-private-keyrings';
import { createGroupRequestNames } from './group-request-names';
import { createPageAbsoluteTitles } from './page-absolute-titles';
import { createPageGroupIds } from './page-group-id';
import { createPageKeyrings } from './page-keyrings';
import { createPageRelativeTitles } from './page-relative-titles';

/**
 * Every derived, decrypted view of shared data, wired to what it reads from.
 * Each one is built from `services` and the ones before it, so a test builds
 * the same graph over a fake.
 */
export function createComputedGraph(services: ClientServices) {
  const groupAccessKeyrings = createGroupAccessKeyrings(services);
  const groupContentKeyrings = createGroupContentKeyrings(services, {
    groupAccessKeyrings,
  });
  const groupInternalKeyrings = createGroupInternalKeyrings(services);
  const groupPrivateKeyrings = createGroupPrivateKeyrings(services, {
    groupInternalKeyrings,
  });
  const groupInvitationNames = createGroupInvitationNames(services, {
    groupPrivateKeyrings,
  });
  const groupMemberNames = createGroupMemberNames(services, {
    groupPrivateKeyrings,
  });
  const groupNames = createGroupNames(services, { groupAccessKeyrings });
  const groupRequestNames = createGroupRequestNames(services, {
    groupPrivateKeyrings,
  });
  const pageGroupIds = createPageGroupIds(services);
  const pageKeyrings = createPageKeyrings(services, { groupContentKeyrings });
  const pageAbsoluteTitles = createPageAbsoluteTitles(services, {
    pageGroupIds,
    pageKeyrings,
  });
  const pageRelativeTitles = createPageRelativeTitles(services, {
    pageGroupIds,
    pageKeyrings,
  });

  return {
    groupAccessKeyrings,
    groupContentKeyrings,
    groupInternalKeyrings,
    groupPrivateKeyrings,
    groupInvitationNames,
    groupMemberNames,
    groupNames,
    groupRequestNames,
    pageGroupIds,
    pageKeyrings,
    pageAbsoluteTitles,
    pageRelativeTitles,
  };
}

const graph = once(() => createComputedGraph(clientServices()));

export const groupAccessKeyrings = () => graph().groupAccessKeyrings;
export const groupContentKeyrings = () => graph().groupContentKeyrings;
export const groupInternalKeyrings = () => graph().groupInternalKeyrings;
export const groupInvitationNames = () => graph().groupInvitationNames;
export const groupMemberNames = () => graph().groupMemberNames;
export const groupNames = () => graph().groupNames;
export const groupPrivateKeyrings = () => graph().groupPrivateKeyrings;
export const groupRequestNames = () => graph().groupRequestNames;
export const pageAbsoluteTitles = () => graph().pageAbsoluteTitles;
export const pageGroupIds = () => graph().pageGroupIds;
export const pageKeyrings = () => graph().pageKeyrings;
export const pageRelativeTitles = () => graph().pageRelativeTitles;
