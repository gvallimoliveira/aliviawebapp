/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'

import { BrandHeader, BrandFooter, main, container, h1, text, footer, darkModeCss, LinkFallback, button, link } from './brand.tsx'

interface MagicLinkEmailProps {
  siteName: string
  confirmationUrl: string
}

export const MagicLinkEmail = ({
  siteName,
  confirmationUrl,
}: MagicLinkEmailProps) => (
  <Html lang="pt-BR" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>Seu link de acesso ao {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <BrandHeader />
        <Heading style={h1}>Confirme seu e-mail e acesse</Heading>
        <Text style={text}>
          Toque no botão abaixo para confirmar que este e-mail é seu e entrar
          no {siteName}, sem digitar a senha. Essa confirmação ajuda a proteger
          sua conta e seus dados pessoais. Use o link assim que possível.
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Confirmar e acessar
        </Button>
        <LinkFallback url={confirmationUrl} />
        <Text style={footer}>
          Se você não pediu este link, ignore esta mensagem e não o compartilhe.
        </Text>
        <BrandFooter />
      </Container>
    </Body>
  </Html>
)

export default MagicLinkEmail
