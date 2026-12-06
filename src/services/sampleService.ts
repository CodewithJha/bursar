import { MS_PER_DAY, NO_REPORT_DUE, SCHEMA_VERSION } from '../config/constants';
import { ENTITIES } from '../config/keys';
import { SAMPLE_GRANTS, sampleId } from '../config/sampleGrants';
import type { Grant, Obligation, SampleLoadResult } from '../contracts';
import type { ClockPort, Logger, StoragePort } from './ports';
import { todayOf } from './shared';
import type { StatusService } from './statusService';

type Deps = { storage: StoragePort; clock: ClockPort; logger: Logger; status: StatusService };

export type SampleService = {
  /** Stores the sample grants that are missing; safe to call repeatedly. */
  loadSampleGrants(): Promise<SampleLoadResult>;
};

export function createSampleService({ storage, clock, logger, status }: Deps): SampleService {
  const today = todayOf(clock);
  const shift = (days: number): string =>
    new Date(Date.parse(`${today}T00:00:00Z`) + days * MS_PER_DAY)
      .toISOString()
      .slice(0, today.length);

  return {
    async loadSampleGrants() {
      const now = clock.now().toISOString();
      let created = 0;
      for (const [g, sample] of SAMPLE_GRANTS.entries()) {
        const grantId = sampleId(g + 1);
        if (await storage.get(ENTITIES.grant, grantId)) continue;
        const obligations: Obligation[] = sample.obligations.map((o, i) => ({
          obligationId: sampleId(g + 1, i + 1),
          grantId,
          kind: o.kind,
          dueDate: shift(o.dueInDays),
          createdAt: now,
          schemaVersion: SCHEMA_VERSION,
          payload: {
            title: o.title,
            ...(o.target === undefined ? {} : { target: o.target }),
            ...(o.unit === undefined ? {} : { unit: o.unit }),
          },
        }));
        const nextReportDue =
          obligations
            .filter((o) => o.kind === 'report' && o.dueDate !== undefined && o.dueDate >= today)
            .map((o) => o.dueDate ?? NO_REPORT_DUE)
            .sort()[0] ?? NO_REPORT_DUE;
        const grant: Grant = {
          grantId,
          status: sample.status,
          nextReportDue,
          schemaVersion: SCHEMA_VERSION,
          payload: {
            funder: sample.funder,
            title: sample.title,
            amountMinor: sample.amountMinor,
            currency: sample.currency,
            periodStart: shift(sample.startInDays),
            periodEnd: shift(sample.endInDays),
            createdAt: now,
            updatedAt: now,
          },
        };
        // The grant goes last: its presence means the obligations were stored, so a retry repairs a partial load.
        for (const obligation of obligations) await storage.put(ENTITIES.obligation, obligation);
        await storage.put(ENTITIES.grant, grant);
        await status.getGrantStatus(grantId);
        created += 1;
      }
      logger.info('sample.loaded', { created });
      return { created };
    },
  };
}
