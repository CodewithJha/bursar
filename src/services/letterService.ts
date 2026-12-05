import type { ConfluencePage, ConfluencePort, Logger } from './ports';

export type LetterService = { getAwardLetter(pageId: string): Promise<ConfluencePage> };

export function createLetterService({
  confluence,
  logger,
}: {
  confluence: ConfluencePort;
  logger: Logger;
}): LetterService {
  return {
    async getAwardLetter(pageId) {
      const page = await confluence.getPageText(pageId);
      logger.info('letter.read', { pageId, truncated: page.truncated });
      return page;
    },
  };
}
