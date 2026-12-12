import {
  HCO_GITHUB_URL,
  HCO_TOOL_CATEGORIES,
  HCO_TOOL_COUNT,
  HCO_TOOLS,
  type HcoToolCategory,
} from '@/lib/hco-tools';
import { HCO_SOCIALS } from '@/lib/hco-socials';
import { siteConfig } from '@/lib/site-config';
import { ToolError, type ToolDefinition, type ToolResultItem } from './types';

/**
 * `hco_resources` — Hackers Colony's own tool catalog and official channels.
 *
 * This is a local tool: it reads the same bundled list that renders /tools, so
 * the assistant can never recommend a repo that the page does not show. It
 * makes no network call and does not consume the live-search budget.
 */

const MAX_QUERY = 120;
const MAX_RESULTS = 8;

/**
 * Words that describe the catalog rather than a specific tool. Dropping them
 * means a query like "Hackers Colony GitHub tools" still returns the popular
 * list instead of zero rows.
 */
const STOPWORDS = new Set([
  'github', 'git', 'tool', 'tools', 'repo', 'repos', 'repository', 'repositories',
  'project', 'projects', 'hacker', 'hackers', 'colony', 'hco', 'hackerscolony',
  'open', 'source', 'opensource', 'free', 'list', 'catalog', 'catalogue', 'built',
  'made', 'best', 'top', 'useful', 'popular', 'show', 'give', 'tell', 'about',
  'the', 'a', 'an', 'of', 'for', 'and', 'or', 'to', 'in', 'on', 'with', 'all',
  'some', 'any', 'please', 'me', 'my', 'ke', 'ka', 'ki', 'ko', 'hai', 'hain',
  'batao', 'bata', 'do', 'karo', 'kro', 'chahiye', 'recommend', 'suggest',
]);

/** Light synonym expansion so Hinglish/short forms still match a tool. */
const SYNONYMS: Record<string, string[]> = {
  insta: ['instagram'],
  fb: ['facebook'],
  yt: ['youtube'],
  wifi: ['wi-fi', 'wifi'],
  phish: ['phish', 'phishing'],
  phising: ['phishing'],
  passwords: ['password'],
  pass: ['password'],
  cracking: ['crack', 'cracking'],
  osnit: ['osint'],
  recon: ['recon', 'osint'],
  info: ['information', 'info'],
  number: ['number', 'phone'],
  phone: ['phone', 'number'],
  ai: ['ai', 'artificial intelligence'],
  termux: ['termux', 'android'],
  linux: ['linux', 'kali'],
};

/** One-character tokens are channel handles (X), never tool keywords. */
const IGNORED_TOKENS = new Set(['x']);

/**
 * Substring match, except for very short words: "ai" must match the word
 * "AI", not every description containing "email" or "training".
 */
function containsWord(haystack: string, word: string): boolean {
  if (word.length > 2) return haystack.includes(word);
  return new RegExp(`(^|[^a-z0-9])${word}([^a-z0-9]|$)`).test(haystack);
}

/** Channels the user asks about when the question is social, not a tool. */
const CHANNEL_TOKENS = new Set([
  'youtube', 'yt', 'instagram', 'insta', 'facebook', 'fb', 'twitter', 'x',
  'discord', 'telegram', 'whatsapp', 'email', 'mail', 'contact', 'follow',
  'channel', 'channels', 'social', 'community', 'join', 'subscribe',
]);

function readText(value: unknown, max = MAX_QUERY): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

function normalizeCategory(value: unknown): HcoToolCategory | null {
  const raw = readText(value).toLowerCase();
  if (!raw) return null;
  return (
    HCO_TOOL_CATEGORIES.find((category) => category.toLowerCase() === raw) ?? null
  );
}

/** Candidate rows sorted by stars, then name, for a stable answer. */
function byPopularity(a: { stars: number; name: string }, b: { stars: number; name: string }) {
  return b.stars - a.stars || a.name.localeCompare(b.name);
}

export const hcoResourcesTool: ToolDefinition = {
  name: 'hco_resources',
  description:
    "Look up Hackers Colony's own open-source GitHub tools and official social channels. " +
    'Use this when the user asks about Hackers Colony tools, projects, repositories, or how to ' +
    'follow/contact the community. Returns curated descriptions, categories, GitHub links and ' +
    'the official channel list. Prefer it over a web search for anything about Hackers Colony.',
  parameters: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description:
          'Optional keywords, e.g. "osint", "termux", "instagram" or "youtube". Empty returns the most popular tools.',
      },
      category: {
        type: 'string',
        enum: [...HCO_TOOL_CATEGORIES],
        description: 'Optional exact category filter.',
      },
    },
    additionalProperties: false,
  },
  kind: 'local',
  available: () => true,

  run(input) {
    if (input !== undefined && (input === null || typeof input !== 'object')) {
      throw new ToolError('invalid_input', 'hco_resources expects a JSON object.');
    }

    const record = (input ?? {}) as Record<string, unknown>;
    const query = readText(record.query);
    const category = normalizeCategory(record.category);

    const allTokens = query
      .toLowerCase()
      .split(/[^a-z0-9\u00c0-\u024f-]+/)
      .map((token) => token.replace(/^-+|-+$/g, ''))
      .filter(Boolean);
    const tokens = allTokens.filter(
      (token) => !STOPWORDS.has(token) && !IGNORED_TOKENS.has(token)
    );
    const channelAsk = allTokens.some((token) => CHANNEL_TOKENS.has(token));

    const base = category
      ? HCO_TOOLS.filter((tool) => tool.category === category)
      : HCO_TOOLS;

    // A token names a catalog topic only when it appears in a category, a tool
    // name or a language. Descriptions are how ranking finds *related* tools,
    // but a generic word that merely sits in one description ("links") must
    // not turn "youtube channel links" into a request for that tool.
    const isCatalogTopic = (token: string): boolean => {
      const words = SYNONYMS[token] ?? [token];
      return HCO_TOOLS.some((tool) => {
        const taxonomy = `${tool.name} ${tool.category} ${tool.language ?? ''}`
          .toLowerCase()
          .replace(/[_/]+/g, ' ');
        return words.some((word) => containsWord(taxonomy, word));
      });
    };
    const topicTokens = tokens.filter(isCatalogTopic);

    // On a channel question only topic tokens are searched: "youtube osint"
    // still finds the OSINT tools, while "youtube channel" finds none.
    const searchTokens = channelAsk ? topicTokens : tokens;

    // Each token becomes a group (the token plus its synonyms). A tool scores
    // one point per group it matches anywhere in its searchable text; requiring
    // every token would fail for broad questions like "termux osint tools".
    const groups = searchTokens.map((token) => SYNONYMS[token] ?? [token]);

    const ranked =
      groups.length === 0
        ? base
        : base
            .map((tool) => {
              const haystack =
                `${tool.name} ${tool.description} ${tool.category} ${tool.language ?? ''}`
                  .toLowerCase()
                  .replace(/[_/]+/g, ' ');
              const score = groups.reduce(
                (total, group) => total + (group.some((word) => containsWord(haystack, word)) ? 1 : 0),
                0
              );
              return { tool, score };
            })
            .filter((entry) => entry.score > 0)
            .sort((a, b) => b.score - a.score || byPopularity(a.tool, b.tool))
            .map((entry) => entry.tool);

    // If the question was about channels and no word pointed at a catalog
    // topic, there is no tool to list — the answer comes from the channel
    // block below. The topic test is derived from the catalog itself, so no
    // keyword list has to be maintained.
    const channelOnly = channelAsk && (topicTokens.length === 0 || ranked.length === 0);
    const fallback = groups.length > 0 && ranked.length === 0 && !channelAsk;
    const list = channelOnly ? [] : ranked.length > 0 ? ranked : base;
    const top = [...list].sort(byPopularity).slice(0, MAX_RESULTS);

    const results: ToolResultItem[] = top.map((tool) => ({
      title: tool.name,
      url: tool.url,
      snippet: `${tool.description} Category: ${tool.category}${
        tool.language ? `; language: ${tool.language}` : ''
      }${tool.stars > 0 ? `; ${tool.stars} GitHub stars` : ''}.`,
    }));

    const categorySummary = HCO_TOOL_CATEGORIES.map(
      (name) => `${name} (${HCO_TOOLS.filter((tool) => tool.category === name).length})`
    ).join(', ');

    const summary = channelOnly
      ? 'The user asked about Hackers Colony channels or the community. Answer from the official channel list above; do not list tools unless they also asked for tools.'
      : fallback
        ? `No tool matched "${query}" exactly, so the most popular tools are shown instead. Say that briefly and suggest a category from the list above.`
        : `Showing ${top.length} of ${list.length} matching tool(s).`;

    const context = [
      `Full catalog page: ${siteConfig.url}/tools`,
      `GitHub profile: ${HCO_GITHUB_URL}`,
      `Total tools: ${HCO_TOOL_COUNT}. Categories: ${categorySummary}.`,
      `Official Hackers Colony channels: ${HCO_SOCIALS.map(
        (social) => `${social.label} ${social.url}`
      ).join(' | ')}`,
      summary,
      'Recommend only the 2-4 most relevant tools with their GitHub links and point to the catalog page for the rest. Remind the user that offensive tools are for authorized testing only.',
    ].join('\n');

    return Promise.resolve({
      tool: 'hco_resources',
      provider: 'hco',
      query: query || category || 'popular tools',
      context,
      results,
    });
  },
};
