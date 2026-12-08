import * as React from 'npm:react@18.3.1'
import type { TemplateEntry } from './registry.ts'
import { FollowUpEmail, type FollowUpEmailProps } from './followUpEmail.tsx'
import { getFollowUpCopy } from './followUpContent.ts'

const Email = (props: Omit<FollowUpEmailProps, 'week'>) => <FollowUpEmail {...props} week={1} />

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => getFollowUpCopy(1, data.language).subject,
  displayName: 'Autoavaliação — acompanhamento da semana 1',
  previewData: { language: 'pt', name: 'Marina', painRegions: ['left_knee'] },
} satisfies TemplateEntry
