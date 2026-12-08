import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  firstName,
  followUpTemplateName,
  formatPainRegions,
  getFollowUpCopy,
  normalizeFollowUpLanguage,
  type FollowUpLanguage,
  type FollowUpWeek,
} from '../../supabase/functions/_shared/transactional-email-templates/followUpContent';

const weeks: FollowUpWeek[] = [1, 2, 4, 6];
const languages: FollowUpLanguage[] = ['pt', 'en', 'es'];

describe('self-assessment follow-up content', () => {
  it('keeps the four clinical touchpoints and their original intervals', () => {
    expect(weeks.map(followUpTemplateName)).toEqual([
      'self-assessment-follow-up-week-1',
      'self-assessment-follow-up-week-2',
      'self-assessment-follow-up-week-4',
      'self-assessment-follow-up-week-6',
    ]);
    expect(() => followUpTemplateName(3)).toThrow('Invalid');
  });

  it.each(weeks)('provides complete fixed copy in pt, en and es for week %s', (week) => {
    for (const language of languages) {
      const content = getFollowUpCopy(week, language);
      expect(content.subject).toContain('Aliv.iA');
      expect(content.heading.length).toBeGreaterThan(15);
      expect(content.body.length).toBeGreaterThan(80);
      expect(content.highlight.length).toBeGreaterThan(60);
      expect(content.cta.length).toBeGreaterThan(5);
      expect(content.context).toContain(language === 'pt' ? 'não substitui' : language === 'es' ? 'no sustituye' : 'does not replace');
    }
  });

  it('uses the approved patient stop rule without inventing a new safety threshold', () => {
    const serverRule = getFollowUpCopy(1, 'pt').highlight;
    const clientSource = readFileSync('src/constants/patientPlanTexts.ts', 'utf8');
    expect(clientSource).toContain(serverRule);
    expect(getFollowUpCopy(1, 'en').highlight).toContain('more than 2 points');
    expect(getFollowUpCopy(1, 'es').highlight).toContain('más de 2 puntos');
  });

  it('does not promise recovery, discharge or automatic progression', () => {
    for (const week of weeks) {
      const content = getFollowUpCopy(week, 'pt');
      const allText = Object.values(content).join(' ').toLowerCase();
      expect(allText).not.toContain('você está recuperado');
      expect(allText).not.toContain('alta confirmada');
      expect(allText).not.toContain('aumente a carga agora');
    }
    expect(getFollowUpCopy(6, 'pt').body).toContain('não confirma alta');
  });

  it('turns stored region ids into concise localized labels and removes duplicates', () => {
    expect(formatPainRegions(['right_shoulder', 'right_shoulder_back'], 'pt')).toBe('ombro direito');
    expect(formatPainRegions(['left_knee'], 'en')).toBe('left knee');
    expect(formatPainRegions(['left_knee'], 'es')).toBe('rodilla izquierda');
    expect(formatPainRegions(['unknown_internal_code'], 'pt')).toBe('');
  });

  it('uses safe fallbacks for missing or unsupported personalization', () => {
    expect(normalizeFollowUpLanguage('pt-BR')).toBe('pt');
    expect(normalizeFollowUpLanguage('en-US')).toBe('en');
    expect(normalizeFollowUpLanguage(undefined)).toBe('pt');
    expect(firstName('  Marina Duarte  ')).toBe('Marina');
    expect(firstName('x'.repeat(41))).toBe('');
    expect(formatPainRegions(null, 'pt')).toBe('');
    expect(formatPainRegions(['lower_back'], 'pt')).toBe('região lombar');
  });

  it('removes AI, the external sender and preview URLs from the delivery path', () => {
    const source = readFileSync('supabase/functions/send-follow-up/index.ts', 'utf8');
    expect(source).not.toContain('RESEND');
    expect(source).not.toContain('ai.gateway');
    expect(source).not.toContain('lovable.app');
    expect(source).toContain('sendTemplateEmail');
  });

  it('deduplicates each scheduled row and never retries suppressed recipients', () => {
    const source = readFileSync('supabase/functions/send-follow-up/index.ts', 'utf8');
    expect(source).toContain("idempotencyKey: `self-assessment-follow-up-${followUp.id}`");
    expect(source).toContain("const outcome = result.sent ? 'sent' : 'suppressed'");
    expect(source).toContain(".eq('status', 'pending')");
    expect(source).toContain('recipient_suppressed');
  });

  it('keeps rate-limited rows pending instead of recording a terminal failure', () => {
    const source = readFileSync('supabase/functions/send-follow-up/index.ts', 'utf8');
    const rateLimitBlock = source.match(/if \(isRateLimited\(error\)\) \{([\s\S]*?)\n        \}/)?.[1] ?? '';
    expect(rateLimitBlock).toContain('rateLimited = true');
    expect(rateLimitBlock).toContain('break');
    expect(rateLimitBlock).not.toContain("status: 'failed'");
  });
});
