/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import { BrandHeader, button, container, footer, h1, main, text } from '../email-templates/brand.tsx'
import { firstName, formatPainRegions, getFollowUpCopy, normalizeFollowUpLanguage, type FollowUpWeek } from './followUpContent.ts'

export interface FollowUpEmailProps {
  week: FollowUpWeek
  language?: string
  name?: string
  painRegions?: unknown
}

export const FollowUpEmail = ({ week, language, name, painRegions }: FollowUpEmailProps) => {
  const lang = normalizeFollowUpLanguage(language)
  const content = getFollowUpCopy(week, lang)
  const recipientName = firstName(name)
  const regions = formatPainRegions(painRegions, lang)
  const regionLabel = lang === 'pt' ? 'Região avaliada' : lang === 'es' ? 'Región evaluada' : 'Assessed region'

  return (
    <Html lang={lang === 'pt' ? 'pt-BR' : lang} dir="ltr">
      <Head />
      <Preview>{content.preview}</Preview>
      <Body style={main}>
        <Container style={container}>
          <BrandHeader />
          <Heading style={h1}>{content.heading}</Heading>
          <Text style={text}>{content.greeting}{recipientName ? `, ${recipientName}` : ''}.</Text>
          <Text style={text}>{content.intro}</Text>
          {regions && <Text style={regionStyle}><strong>{regionLabel}:</strong> {regions}.</Text>}
          <Text style={text}>{content.body}</Text>
          <Section style={highlightBox}>
            <Text style={highlightHeading}>{content.highlightTitle}</Text>
            <Text style={highlightText}>{content.highlight}</Text>
          </Section>
          <Section style={{ textAlign: 'center', margin: '26px 0' }}>
            <Button style={button} href="https://aliviawebapp.com.br/dashboard">{content.cta}</Button>
          </Section>
          <Text style={footer}>{content.context}</Text>
        </Container>
      </Body>
    </Html>
  )
}

const regionStyle = { ...text, fontSize: '14px', color: '#6d625a', margin: '-8px 0 20px' }
const highlightBox = { backgroundColor: '#f3f8f6', borderLeft: '3px solid #247d6d', borderRadius: '8px', padding: '16px 18px', margin: '0 0 22px' }
const highlightHeading = { ...text, fontSize: '15px', fontWeight: 'bold' as const, color: '#28201b', margin: '0 0 8px' }
const highlightText = { ...text, fontSize: '14px', lineHeight: '1.55', margin: '0' }
