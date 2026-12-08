import type { ComponentType } from 'npm:react@18.3.1'
import { template as selfAssessmentFollowUpWeek1 } from './self-assessment-follow-up-week-1.tsx'
import { template as selfAssessmentFollowUpWeek2 } from './self-assessment-follow-up-week-2.tsx'
import { template as selfAssessmentFollowUpWeek4 } from './self-assessment-follow-up-week-4.tsx'
import { template as selfAssessmentFollowUpWeek6 } from './self-assessment-follow-up-week-6.tsx'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome.tsx'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  'self-assessment-follow-up-week-1': selfAssessmentFollowUpWeek1,
  'self-assessment-follow-up-week-2': selfAssessmentFollowUpWeek2,
  'self-assessment-follow-up-week-4': selfAssessmentFollowUpWeek4,
  'self-assessment-follow-up-week-6': selfAssessmentFollowUpWeek6,
}
