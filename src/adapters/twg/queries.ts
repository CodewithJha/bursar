/**
 * Curated Teamwork Graph queries, one connection each. Only fields confirmed by schema
 * introspection are selected (docs/ARCHITECTURE.md, "Teamwork Graph queries"); the platform
 * rejects raw Cypher and caps `first` at 25.
 */
const PAGE_INFO = 'pageInfo { hasNextPage endCursor }';

export const TWG_QUERIES = {
  linkedPages: {
    field: 'confluencePageLinkedConfluencePages',
    document: `query LinkedPages($id: ID!, $first: Int!, $after: String) {
  confluencePageLinkedConfluencePages(id: $id, first: $first, after: $after) {
    edges { node { ... on ConfluencePage { id title webUrl } } }
    ${PAGE_INFO}
  }
}`,
  },
  contributors: {
    field: 'confluencePageContributors',
    document: `query Contributors($id: ID!, $first: Int!, $after: String) {
  confluencePageContributors(id: $id, first: $first, after: $after) {
    edges { node { ... on AtlassianUser { id name } } }
    ${PAGE_INFO}
  }
}`,
  },
  spaceWorkItems: {
    field: 'jiraSpaceWorkItems',
    document: `query SpaceWorkItems($spaceAri: ID!, $first: Int!, $after: String) {
  jiraSpaceWorkItems(spaceAri: $spaceAri, first: $first, after: $after) {
    edges { node { ... on JiraWorkItem { id key summary webUrl } } }
    ${PAGE_INFO}
  }
}`,
  },
} as const;
