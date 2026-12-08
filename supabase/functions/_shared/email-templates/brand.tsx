/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import { Img, Link, Text } from 'npm:@react-email/components@0.0.22'

const SITE_URL = 'https://aliviawebapp.com.br'
const LOGO_URL = `${SITE_URL}/__l5e/assets-v1/f3cea384-1409-4d86-a8ae-7dc81f49c84e/logo-alivia.png`

export const BrandHeader = () => <>
  <Img src={LOGO_URL} alt="" width="56" height="56" style={{ margin: '0 0 12px' }} />
  <Text style={{ color: '#247d6d', fontSize: '22px', fontWeight: 'bold', margin: '0 0 28px' }}>Aliv.iA</Text>
</>

export const LinkFallback = ({ url }: { url: string }) => <Text style={{ ...footer, margin: '24px 0 0', overflowWrap: 'anywhere', wordBreak: 'break-all' }}>
  Se o botão não abrir, copie e cole este endereço no navegador:<br />
  <Link href={url} style={link}>{url}</Link>
</Text>

export const BrandFooter = () => <Text style={{ ...footer, borderTop: '1px solid #e8e2dc', paddingTop: '20px' }}>
  Aliv.iA · Fisioterapia e raciocínio clínico<br />
  Mensagem automática. Este endereço não recebe respostas.<br />
  Nunca compartilhe links de acesso ou códigos de segurança.
</Text>

export const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, Helvetica, sans-serif', margin: '0', padding: '24px 0' }
export const container = { maxWidth: '480px', width: '100%', padding: '28px 24px', borderTop: '4px solid #2c967f', borderRadius: '12px' }
export const h1 = { fontSize: '24px', fontWeight: 'bold' as const, color: '#28201b', lineHeight: '1.3', margin: '0 0 20px' }
export const text = { fontSize: '16px', color: '#51473f', lineHeight: '1.6', margin: '0 0 22px' }
export const link = { color: '#247d6d', textDecoration: 'underline' }
export const button = { backgroundColor: '#247d6d', color: '#ffffff', fontSize: '16px', fontWeight: 'bold' as const, border: '1px solid #247d6d', borderRadius: '10px', padding: '14px 22px', textDecoration: 'none' }
export const footer = { fontSize: '13px', color: '#6d625a', lineHeight: '1.6', margin: '28px 0 0' }
export const codeStyle = { fontFamily: 'Courier, monospace', fontSize: '30px', fontWeight: 'bold' as const, letterSpacing: '6px', color: '#247d6d', backgroundColor: '#f3f8f6', borderRadius: '10px', padding: '18px', textAlign: 'center' as const, margin: '0 0 24px' }
// Keep CSS free of HTML-escaped characters; white bodies and contrasting buttons in dark-mode clients.
export const darkModeCss = `
  @media (prefers-color-scheme: dark) {
    .dm-btn { background-color: #247d6d !important; color: #ffffff !important; }
  }
  [data-ogsc] .dm-btn { background-color: #247d6d !important; color: #ffffff !important; }
  [data-ogsb] .dm-btn { background-color: #247d6d !important; color: #ffffff !important; }
`
