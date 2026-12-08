/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'

import { BrandHeader, BrandFooter, main, container, h1, text, footer, darkModeCss, LinkFallback, button, link } from './brand.tsx'

interface SignupEmailProps {
  siteName: string
  siteUrl: string
  recipient: string
  confirmationUrl: string
}

export const SignupEmail = ({
  siteName,
  siteUrl,
  recipient,
  confirmationUrl,
}: SignupEmailProps) => (
  <Html lang="pt-BR" dir="ltr">
    <Head>
      <style>{darkModeCss}</style>
    </Head>
    <Preview>Confirme seu e-mail no {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <BrandHeader />
        <Heading style={h1}>Confirme seu e-mail</Heading>
        <Text style={text}>
          Você criou uma conta no{' '}
          <Link href={siteUrl} style={link}>
            <strong>{siteName}</strong>
          </Link>
          !
        </Text>
        <Text style={text}>
          Para confirmar que este e-mail é seu (
          <Link href={`mailto:${recipient}`} style={link}>
            {recipient}
          </Link>
          ), toque no botão abaixo. Isso ajuda a proteger sua conta e seus dados pessoais.
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Confirmar meu e-mail
        </Button>
        <LinkFallback url={confirmationUrl} />
        <Text style={footer}>
          Se você não criou esta conta, ignore esta mensagem e não abra o link.
        </Text>
        <BrandFooter />
      </Container>
    </Body>
  </Html>
)

export default SignupEmail
