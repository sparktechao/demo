import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  ArrowLeft,
  Check,
  LucideAngularModule,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-angular';
import { environment } from '../../environments/environment';

interface Plan {
  id: 'trial' | 'trabalhador' | 'empresarial';
  name: string;
  tagline: string;
  priceLabel: string;
  pricePeriod?: string;
  features: string[];
  ctaLabel: string;
  ctaKind: 'primary' | 'outline' | 'disabled' | 'contact';
  /** Crédito adicionado (Kz) ao "comprar" no modo de teste. */
  creditAddedKz?: number;
  highlighted?: boolean;
}

@Component({
  selector: 'app-subscribe',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './subscribe.component.html',
  styleUrl: './subscribe.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubscribeComponent {
  private readonly router = inject(Router);

  readonly icons = {
    ArrowLeft,
    Check,
    Mail,
    ShieldCheck,
    Sparkles,
  };

  readonly creditRemaining = signal<number>(this.loadCredit());
  readonly initialCredit = environment.initialCreditKz;
  readonly successMessage = signal<string>('');
  readonly kzRate = environment.kzPerUsd;

  readonly plans: Plan[] = [
    {
      id: 'trial',
      name: 'Trial',
      tagline: 'Para experimentar',
      priceLabel: 'Grátis',
      pricePeriod: 'crédito único',
      features: [
        '1.000 Kz de crédito inicial',
        'Sem cartão de crédito',
        'Acesso a todas as fontes legais (LGT, INSS, IRT)',
        'Calculadoras laborais incluídas',
        'Histórico durante a sessão',
      ],
      ctaLabel: 'Plano actual',
      ctaKind: 'disabled',
    },
    {
      id: 'trabalhador',
      name: 'Trabalhador',
      tagline: 'Para uso pessoal regular',
      priceLabel: 'Kz 4.000',
      pricePeriod: '/mês',
      features: [
        '10.000 Kz de crédito recarregado mensalmente',
        'Tudo o que está no Trial',
        'Histórico ilimitado entre sessões',
        'Suporte prioritário por email',
        'Cancelamento a qualquer momento',
      ],
      ctaLabel: 'Subscrever',
      ctaKind: 'primary',
      creditAddedKz: 10000,
      highlighted: true,
    },
    {
      id: 'empresarial',
      name: 'Empresarial',
      tagline: 'Para empresas com talentOS',
      priceLabel: 'Personalizado',
      features: [
        'Crédito ajustado ao volume de utilizadores',
        'Multi-utilizador (RH, gestores, colaboradores)',
        'Integração nativa com talentOS',
        'SSO e gestão de permissões',
        'SLA 99,9 % e apoio dedicado',
      ],
      ctaLabel: 'Contactar vendas',
      ctaKind: 'contact',
    },
  ];

  private loadCredit(): number {
    try {
      const stored = localStorage.getItem(environment.creditStorageKey);
      if (stored !== null) {
        const v = parseFloat(stored);
        if (!Number.isNaN(v) && v >= 0) return v;
      }
    } catch {
      // localStorage indisponível em modo privado
    }
    return environment.initialCreditKz;
  }

  formatKz(kz: number): string {
    const fractionDigits = kz < 100 ? 2 : 0;
    const formatted = new Intl.NumberFormat('pt-PT', {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(kz);
    return `Kz ${formatted}`;
  }

  simulatePurchase(plan: Plan): void {
    if (!plan.creditAddedKz) return;
    this.addCredit(plan.creditAddedKz, plan.name);
  }

  simulateTopup(amountKz: number): void {
    this.addCredit(amountKz, `Top-up ${this.formatKz(amountKz)}`);
  }

  private addCredit(amountKz: number, label: string): void {
    const newBalance = this.creditRemaining() + amountKz;
    try {
      localStorage.setItem(
        environment.creditStorageKey,
        newBalance.toString(),
      );
      this.creditRemaining.set(newBalance);
      this.successMessage.set(
        `${label} activado. ${this.formatKz(amountKz)} adicionados ao crédito.`,
      );
      setTimeout(() => this.successMessage.set(''), 4500);
    } catch {
      this.successMessage.set(
        'Não foi possível guardar o crédito (localStorage indisponível).',
      );
    }
  }

  onCtaClick(plan: Plan): void {
    switch (plan.ctaKind) {
      case 'primary':
        this.simulatePurchase(plan);
        break;
      case 'contact':
        window.location.href =
          'mailto:vendas@example.com?subject=Plano%20Empresarial%20-%20Mestre%20Ndaka';
        break;
      case 'disabled':
      case 'outline':
        break;
    }
  }

  goToChat(): void {
    void this.router.navigate(['/']);
  }
}
