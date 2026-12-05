import { EVIDENCE_KINDS, ISO_SECOND_LENGTH, SCHEMA_VERSION } from '../config/constants';
import type { Config } from '../config/env';
import { userError } from '../config/errors';
import { ENTITIES, ERROR_CODES } from '../config/keys';
import { REPORT_TEXT } from '../config/messages';
import type {
  BuildReportPackRequest,
  Grant,
  PublishReportRequest,
  PublishResult,
  ReportRun,
  ReportPack,
} from '../contracts';
import type { WorkItem } from '../domain/types';
import { extractCitations, validateCitations } from '../domain/citations';
import { buildEvidencePack, type EvidencePack } from '../domain/evidence';
import type { ClockPort, IdPort, JiraPort, Logger, PublisherPort, StoragePort } from './ports';
import { loadLinks, loadObligations, requireGrant, todayOf } from './shared';
import { createWorkLoader } from './workLoader';

type Deps = {
  storage: StoragePort;
  jira: JiraPort;
  publisher: PublisherPort;
  clock: ClockPort;
  ids: IdPort;
  logger: Logger;
  config: Pick<Config, 'jiraMaxPages'>;
};

export type ReportService = {
  /** Deterministic: every figure and key a report may use comes from this pack. */
  buildPack(request: BuildReportPackRequest): Promise<ReportPack>;
  /** Rejects an unknown or missing citation with the offending sentences; publishes nothing then. */
  publish(request: PublishReportRequest): Promise<PublishResult>;
};

/** Fallback narrative for callers that send none: one cited line per obligation with completed work. */
export function defaultNarrative(pack: EvidencePack): string {
  const lines = pack.items
    .filter((item) => item.completed.length > 0)
    .map((item) =>
      REPORT_TEXT.completedLine(
        item.title,
        item.completed.length,
        item.completed.map(({ key }) => key),
      ),
    );
  return lines.length > 0 ? lines.join('\n') : REPORT_TEXT.nothingCompleted;
}

export function createReportService({
  storage,
  jira,
  publisher,
  clock,
  ids,
  logger,
  config,
}: Deps): ReportService {
  async function assemble(
    grant: Grant,
    periodStart: string,
    periodEnd: string,
  ): Promise<ReportPack> {
    const obligations = (await loadObligations(storage, grant.grantId)).filter((o) =>
      EVIDENCE_KINDS.some((kind) => kind === o.kind),
    );
    const loader = createWorkLoader(jira, config.jiraMaxPages, todayOf(clock));
    const work: Record<string, WorkItem[]> = {};
    for (const obligation of obligations) {
      work[obligation.obligationId] = await loader.load(
        await loadLinks(storage, obligation.obligationId),
      );
    }
    return {
      pack: buildEvidencePack(obligations, work, { start: periodStart, end: periodEnd }),
      truncated: loader.isTruncated(),
      unavailableLinks: loader.unavailableCount(),
    };
  }

  return {
    async buildPack({ grantId, periodStart, periodEnd }) {
      return assemble(await requireGrant(storage, grantId), periodStart, periodEnd);
    },

    async publish({ grantId, periodStart, periodEnd, narrativeMarkdown }) {
      const grant = await requireGrant(storage, grantId);
      const parentPageId = grant.payload.sourcePageId;
      if (!parentPageId)
        throw userError(ERROR_CODES.validationFailed, { fields: ['sourcePageId'] });
      const { pack, truncated, unavailableLinks } = await assemble(grant, periodStart, periodEnd);
      if (pack.items.length === 0)
        throw userError(ERROR_CODES.validationFailed, { fields: ['grantId'] });

      const narrative = narrativeMarkdown ?? defaultNarrative(pack);
      const check = validateCitations(narrative, pack);
      if (!check.valid) {
        logger.warn('report.rejected', { grantId, sentences: check.rejected.length });
        return { status: 'rejected', rejected: check.rejected };
      }
      const stamp = clock.now().toISOString().slice(0, ISO_SECOND_LENGTH).replace('T', ' ');
      const record = async (page?: { id: string; url: string }): Promise<ReportRun> => {
        const reportRun: ReportRun = {
          reportRunId: ids.newId(),
          grantId,
          createdAt: clock.now().toISOString(),
          schemaVersion: SCHEMA_VERSION,
          payload: {
            periodStart,
            periodEnd,
            status: page ? 'published' : 'failed',
            ...(page ? { confluencePageId: page.id, confluenceUrl: page.url } : {}),
            citationCount: extractCitations(narrative).length,
            gapsCount: pack.gaps.length,
          },
        };
        await storage.put(ENTITIES.reportRun, reportRun);
        return reportRun;
      };
      let page: { id: string; url: string };
      try {
        page = await publisher.createReportPage({
          parentPageId,
          title: REPORT_TEXT.title(grant.payload.title, periodStart, periodEnd, stamp),
          narrative,
          pack,
          incomplete: truncated || unavailableLinks > 0,
        });
      } catch (error) {
        await record();
        throw error;
      }
      logger.info('report.published', { grantId, pageId: page.id });
      return { status: 'published', reportRun: await record(page) };
    },
  };
}
