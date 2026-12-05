import { linkTypeSchema, obligationKindSchema } from '../../../../src/contracts';

export const OBLIGATION_KIND_LIST = obligationKindSchema.options;
export const LINK_TYPE_LIST = linkTypeSchema.options;
export const DEFAULT_KIND: (typeof OBLIGATION_KIND_LIST)[number] = 'deliverable';
export const DEFAULT_LINK_TYPE: (typeof LINK_TYPE_LIST)[number] = 'issue';
