/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'

import { BrandHeader, BrandFooter, main, container, h1, text, footer, darkModeCss, codeStyle } from './brand.tsx'

interface ReauthenticationEmailProps {
  token: string
}

export const ReauthenticationEmail = ({ token }: ReauthenticationEmailProps) => (
  <Html lang="pt-BR" dir="ltr">
    <Head><style>{darkModeCss}</style></Head>
    <Preview>Seu código de segurança Aliv.iA</Preview>
    <Body style={main}>
      <Container style={container}>
        <BrandHeader />
        <Heading style={h1}>Confirme sua identidade</Heading>
        <Text style={text}>Digite o código abaixo na tela do Aliv.iA que solicitou a confirmação:</Text>
        <Text style={codeStyle}>{token}</Text>
        <Text style={footer}>
          O código tem validade limitada. Se você não fez esse pedido, ignore
          esta mensagem. Nunca informe este código a outra pessoa.
        </Text>
        <BrandFooter />
      </Container>
    </Body>
  </Html>
)

export default ReauthenticationEmail
