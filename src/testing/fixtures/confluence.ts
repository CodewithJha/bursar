/** Fictional award letter in Confluence storage format. */
export const AWARD_LETTER_STORAGE = [
  '<h1>Reading Together 2026</h1>',
  '<p>Riverside Foundation awards <strong>&pound;50,000</strong> &amp; support.</p>',
  '<ul><li>Train 40 coaches</li><li>Reach 300 pupils&nbsp;by Dec</li></ul>',
  '<ac:structured-macro ac:name="info"><ac:rich-text-body><p>Report due 2026-06-30</p></ac:rich-text-body></ac:structured-macro>',
  '<p><![CDATA[a < b]]> &#65;&#x42;</p>',
].join('');

export const confluencePage = (value: string): { title: string; body: unknown } => ({
  title: 'Award letter',
  body: { storage: { value } },
});
