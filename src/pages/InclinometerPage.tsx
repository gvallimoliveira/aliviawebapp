import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, LockKeyhole, Save, TrendingUp, ArrowRight } from 'lucide-react';
import logo from '@/assets/logo-alivia.png';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import Inclinometer from '@/components/inclinometer/Inclinometer';
import { setSeo } from '@/lib/seo';

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
export default function InclinometerPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const s = (key: string) => t(`inclinometer.${key}`);
  const [gate, setGate] = useState(false);
  const [installHelp, setInstallHelp] = useState(false);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [standalone, setStandalone] = useState(false);
  useEffect(() => {
    setSeo({ title: `${s('title')} | Aliv.iA`, description: s('description'), url: 'https://aliviawebapp.com.br/inclinometro' });
    const manifest = document.querySelector('link[rel="manifest"]');
    const prior = manifest?.getAttribute('href');
    manifest?.setAttribute('href', '/inclinometer-manifest.webmanifest');
    return () => { if (prior) manifest?.setAttribute('href', prior); };
  }, [t]);
  useEffect(() => {
    const check = () => setStandalone(window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    check();
    const onPrompt = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', check);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', check); };
  }, []);
  const install = async () => {
    if (!prompt) { setInstallHelp(true); return; }
    await prompt.prompt(); await prompt.userChoice; setPrompt(null);
  };
  return <main className="min-h-[100dvh] bg-background text-foreground pb-8">
    <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 border-b border-border px-5 py-3">
      <Link to="/" aria-label="Aliv.iA"><img src={logo} alt="Aliv.iA" className="h-9 w-auto" /></Link>
      {!standalone && <Button type="button" variant="ghost" size="sm" onClick={() => void install()} className="gap-2"><Download className="h-4 w-4" />{s('shortcut')}</Button>}
    </header>
    <div className="mx-auto max-w-md px-5 pt-5">
      <div className="mb-5 flex items-end justify-between gap-2">
        <div><p className="mb-1 text-xs font-medium text-primary">Aliv.iA · {s('free')}</p><h1 className="text-2xl font-semibold">{s('title')}</h1></div>
        <span className="text-xs text-muted-foreground">{s('no_login')}</span>
      </div>
      <Inclinometer />
      <div className="mt-6 border-t border-border pt-4 space-y-2">
        <Button type="button" variant="outline" className="w-full justify-between gap-2 h-auto min-h-11 py-3 text-left whitespace-normal" onClick={() => setGate(true)}><span className="flex items-center gap-2"><Save className="h-4 w-4 shrink-0" />{s('save')}</span><LockKeyhole className="h-4 w-4 shrink-0 text-primary" /></Button>
        <Button type="button" variant="outline" className="w-full justify-between gap-2 h-auto min-h-11 py-3 text-left whitespace-normal" onClick={() => setGate(true)}><span className="flex items-center gap-2"><TrendingUp className="h-4 w-4 shrink-0" />{s('report')}</span><LockKeyhole className="h-4 w-4 shrink-0 text-primary" /></Button>
        <p className="pt-2 text-xs text-muted-foreground leading-relaxed">{s('caution')}</p>
      </div>
    </div>
    <Dialog open={gate} onOpenChange={setGate}><DialogContent><DialogTitle>{s('gate_title')}</DialogTitle><DialogDescription>{s('gate_description')}</DialogDescription>
      <Button asChild className="gap-2 h-auto min-h-11 whitespace-normal"><Link to={user ? '/dashboard' : '/profissionais?source=inclinometro'}>{s(user ? 'dashboard' : 'trial')}<ArrowRight className="h-4 w-4 shrink-0" /></Link></Button>
      {user && <Button asChild variant="outline"><Link to="/profissionais?source=inclinometro">{s('plans')}</Link></Button>}
    </DialogContent></Dialog>
    <Dialog open={installHelp} onOpenChange={setInstallHelp}><DialogContent><DialogTitle>{s('shortcut')}</DialogTitle><DialogDescription className="whitespace-pre-line leading-relaxed">{s('install_help')}</DialogDescription></DialogContent></Dialog>
  </main>;
}
