import {
  AfterViewChecked,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  ArrowDown,
  BookOpen,
  Calculator,
  ChevronDown,
  Download,
  Loader,
  LucideAngularModule,
  Menu,
  Mic,
  Plus,
  RotateCw,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-angular';
import { marked } from 'marked';
import { environment } from '../../environments/environment';
import {
  Article,
  ChatMessage,
  ChatService,
  Session,
  SourcesResponse,
  ToolResult,
  UsageInfo,
} from './chat.service';
import { MarkdownPipe } from './markdown.pipe';
import { VoiceService } from './voice.service';

interface ToolBlock {
  type: 'tool';
  name: string;
  input: Record<string, unknown>;
  result: ToolResult;
}
interface ToolPendingBlock {
  type: 'tool_pending';
  name: string;
}
interface TextBlock {
  type: 'text';
  text: string;
}
type StreamBlock = TextBlock | ToolBlock | ToolPendingBlock;

const TOOL_LABELS: Record<string, string> = {
  calc_indemnizacao_despedimento: 'Indemnização por despedimento',
  calc_ferias_proporcionais: 'Férias proporcionais',
  calc_subsidio_natal_proporcional: 'Subsídio de Natal proporcional',
  calc_horas_extras: 'Horas extras',
  calc_aviso_previo: 'Aviso prévio',
};

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [FormsModule, MarkdownPipe, LucideAngularModule],
  templateUrl: './chat.component.html',
  styleUrl: './chat.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatComponent implements OnInit, AfterViewChecked {
  private readonly chat = inject(ChatService);
  private readonly router = inject(Router);
  readonly voice = inject(VoiceService);

  readonly icons = {
    ArrowDown,
    BookOpen,
    Calculator,
    ChevronDown,
    Download,
    Loader,
    Menu,
    Mic,
    Plus,
    RotateCw,
    Send,
    Square,
    Volume2,
    X,
  };

  readonly sessions = signal<Session[]>([]);
  readonly currentId = signal<string | null>(null);
  readonly messages = signal<ChatMessage[]>([]);
  readonly streamBlocks = signal<StreamBlock[]>([]);
  readonly input = signal<string>('');
  readonly busy = signal<boolean>(false);
  readonly usage = signal<UsageInfo | null>(null);
  readonly sources = signal<SourcesResponse | null>(null);
  readonly sidebarOpen = signal<boolean>(false);
  readonly sourcesOpen = signal<boolean>(false);
  readonly openedArticles = signal<Article[]>([]);
  readonly openedArticleNumber = signal<number | null>(null);
  readonly articleLoading = signal<boolean>(false);

  readonly hoverArticles = signal<Article[]>([]);
  readonly hoverArticleN = signal<number | null>(null);
  readonly hoverPosition = signal<{ left: number; top: number } | null>(null);
  readonly hoverLoading = signal<boolean>(false);
  private readonly articleCache = new Map<string, Article[]>();
  private hoverShowTimer: ReturnType<typeof setTimeout> | null = null;
  private hoverHideTimer: ReturnType<typeof setTimeout> | null = null;
  private currentHoverEl: HTMLElement | null = null;

  readonly listening = signal<boolean>(false);
  readonly speakingIndex = signal<number | null>(null);
  private inputBeforeListening = '';

  readonly thinking = computed(
    () => this.busy() && this.streamBlocks().length === 0,
  );

  readonly stuckLevel = signal<'none' | 'slow' | 'stuck'>('none');

  readonly sessionUsage = signal<UsageInfo>({
    inputTokens: 0,
    outputTokens: 0,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
  });
  readonly sessionTurns = signal<number>(0);
  readonly sessionCostUsd = signal<number>(0);
  readonly usagePanelOpen = signal<boolean>(false);

  readonly creditRemainingKz = signal<number>(environment.initialCreditKz);
  readonly creditDepleted = computed(() => this.creditRemainingKz() <= 0);
  readonly creditLow = computed(() => {
    const r = this.creditRemainingKz();
    return r > 0 && r < environment.initialCreditKz * 0.2;
  });
  readonly initialCreditKz = environment.initialCreditKz;

  readonly canSend = computed(
    () =>
      !this.busy() &&
      !!this.currentId() &&
      this.input().trim().length > 0 &&
      !this.creditDepleted(),
  );

  readonly atBottom = signal<boolean>(true);
  readonly showScrollButton = computed(
    () => !this.atBottom() && (this.busy() || this.messages().length > 0),
  );

  @ViewChild('messagesEl') messagesEl?: ElementRef<HTMLDivElement>;

  private abortController: AbortController | null = null;
  private stuckSlowTimer: ReturnType<typeof setTimeout> | null = null;
  private stuckHardTimer: ReturnType<typeof setTimeout> | null = null;
  private stuckAbortTimer: ReturnType<typeof setTimeout> | null = null;
  private static readonly STUCK_SLOW_MS = 25_000;
  private static readonly STUCK_HARD_MS = 60_000;
  private static readonly STUCK_ABORT_MS = 120_000;

  async ngOnInit(): Promise<void> {
    this.loadCredit();
    const [list, sources] = await Promise.all([
      this.chat.listSessions(),
      this.chat.getSources().catch(() => null),
    ]);
    this.sessions.set(list);
    this.sources.set(sources);
    if (list.length > 0) {
      await this.selectSession(list[0].id);
    } else {
      await this.newSession();
    }
  }

  private loadCredit(): void {
    try {
      const stored = localStorage.getItem(environment.creditStorageKey);
      if (stored !== null) {
        const v = parseFloat(stored);
        if (!Number.isNaN(v) && v >= 0) {
          this.creditRemainingKz.set(v);
        }
      }
    } catch {
      // localStorage indisponível
    }
  }

  private saveCredit(): void {
    try {
      localStorage.setItem(
        environment.creditStorageKey,
        this.creditRemainingKz().toString(),
      );
    } catch {
      // ignorar
    }
  }

  resetCredit(): void {
    this.creditRemainingKz.set(environment.initialCreditKz);
    this.saveCredit();
  }

  openSubscribe(): void {
    void this.router.navigate(['/subscribe']);
  }

  ngAfterViewChecked(): void {
    if (this.atBottom() && this.messagesEl) {
      const el = this.messagesEl.nativeElement;
      el.scrollTop = el.scrollHeight;
    }
  }

  onMessagesScroll(): void {
    const el = this.messagesEl?.nativeElement;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const wasAtBottom = this.atBottom();
    const nowAtBottom = distanceFromBottom < 80;
    if (wasAtBottom !== nowAtBottom) {
      this.atBottom.set(nowAtBottom);
    }
  }

  scrollToBottom(): void {
    const el = this.messagesEl?.nativeElement;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    this.atBottom.set(true);
  }

  private snapToBottomSmooth(): void {
    queueMicrotask(() => {
      const el = this.messagesEl?.nativeElement;
      if (!el) return;
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    });
  }

  private resetStuckWatchdog(): void {
    this.clearStuckWatchdog();
    this.stuckLevel.set('none');
    this.stuckSlowTimer = setTimeout(
      () => this.stuckLevel.set('slow'),
      ChatComponent.STUCK_SLOW_MS,
    );
    this.stuckHardTimer = setTimeout(
      () => this.stuckLevel.set('stuck'),
      ChatComponent.STUCK_HARD_MS,
    );
    this.stuckAbortTimer = setTimeout(() => {
      this.cancel();
    }, ChatComponent.STUCK_ABORT_MS);
  }

  private clearStuckWatchdog(): void {
    if (this.stuckSlowTimer) {
      clearTimeout(this.stuckSlowTimer);
      this.stuckSlowTimer = null;
    }
    if (this.stuckHardTimer) {
      clearTimeout(this.stuckHardTimer);
      this.stuckHardTimer = null;
    }
    if (this.stuckAbortTimer) {
      clearTimeout(this.stuckAbortTimer);
      this.stuckAbortTimer = null;
    }
  }

  parseAssistant(text: string): { clean: string; followups: string[] } {
    const regex = /```followups\s*\n([\s\S]*?)\n?```/;
    const match = text.match(regex);
    if (!match) return { clean: text, followups: [] };
    const followups = match[1]
      .split('\n')
      .map((l) => l.replace(/^[-*]\s*/, '').trim())
      .filter((l) => l.length > 0);
    const clean = text.replace(regex, '').trim();
    return { clean, followups };
  }

  toolLabel(name: string): string {
    return TOOL_LABELS[name] ?? name;
  }

  titleFor(session: Session): string {
    const first = session.messages[0]?.content ?? '';
    if (!first) return 'Nova conversa';
    return first.length > 50 ? `${first.slice(0, 50)}…` : first;
  }

  toggleSidebar(): void {
    this.sidebarOpen.update((v) => !v);
  }
  closeSidebar(): void {
    this.sidebarOpen.set(false);
  }
  toggleSources(): void {
    this.sourcesOpen.update((v) => !v);
  }

  formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }

  formatTokens(n: number): string {
    if (n < 1000) return `${n}`;
    if (n < 1_000_000) return `${(n / 1000).toFixed(1)}K`;
    return `${(n / 1_000_000).toFixed(2)}M`;
  }

  formatKzAmount(kz: number): string {
    const fractionDigits = kz < 100 ? 2 : 0;
    const formatted = new Intl.NumberFormat('pt-PT', {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(kz);
    return `Kz ${formatted}`;
  }

  formatKz(usd: number): string {
    return this.formatKzAmount(usd * environment.kzPerUsd);
  }

  get kzRate(): number {
    return environment.kzPerUsd;
  }

  cacheHitRate(): number {
    const u = this.sessionUsage();
    const totalInput =
      u.inputTokens + u.cacheCreationTokens + u.cacheReadTokens;
    if (totalInput === 0) return 0;
    return (u.cacheReadTokens / totalInput) * 100;
  }

  toggleUsagePanel(): void {
    this.usagePanelOpen.update((v) => !v);
  }

  detailEntries(detalhes: Record<string, number | string>): [string, string][] {
    return Object.entries(detalhes).map(([k, v]) => [k, String(v)]);
  }

  private readonly pricing: Record<
    string,
    {
      input: number;
      output: number;
      cacheWrite: number;
      cacheRead: number;
    }
  > = {
    'claude-sonnet-4-6': {
      input: 3,
      output: 15,
      cacheWrite: 3.75,
      cacheRead: 0.3,
    },
    'claude-haiku-4-5-20251001': {
      input: 1,
      output: 5,
      cacheWrite: 1.25,
      cacheRead: 0.1,
    },
    'claude-haiku-4-5': {
      input: 1,
      output: 5,
      cacheWrite: 1.25,
      cacheRead: 0.1,
    },
  };

  private costForTurn(usage: UsageInfo, model: string): number {
    const p = this.pricing[model] ?? this.pricing['claude-sonnet-4-6'];
    return (
      (usage.inputTokens * p.input +
        usage.outputTokens * p.output +
        usage.cacheCreationTokens * p.cacheWrite +
        usage.cacheReadTokens * p.cacheRead) /
      1_000_000
    );
  }

  private resetSessionUsage(): void {
    this.sessionUsage.set({
      inputTokens: 0,
      outputTokens: 0,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
    });
    this.sessionTurns.set(0);
    this.sessionCostUsd.set(0);
  }

  private accumulateUsage(usage: UsageInfo, model: string): void {
    const turnCostUsd = this.costForTurn(usage, model);
    this.sessionUsage.update((cur) => ({
      inputTokens: cur.inputTokens + usage.inputTokens,
      outputTokens: cur.outputTokens + usage.outputTokens,
      cacheCreationTokens: cur.cacheCreationTokens + usage.cacheCreationTokens,
      cacheReadTokens: cur.cacheReadTokens + usage.cacheReadTokens,
    }));
    this.sessionTurns.update((n) => n + 1);
    this.sessionCostUsd.update((c) => c + turnCostUsd);

    const turnCostKz = turnCostUsd * environment.kzPerUsd;
    this.creditRemainingKz.update((r) => Math.max(0, r - turnCostKz));
    this.saveCredit();
  }

  async newSession(): Promise<void> {
    const session = await this.chat.createSession();
    this.sessions.update((list) => [session, ...list]);
    this.currentId.set(session.id);
    this.messages.set([]);
    this.streamBlocks.set([]);
    this.usage.set(null);
    this.resetSessionUsage();
    this.atBottom.set(true);
    this.closeSidebar();
  }

  async selectSession(id: string): Promise<void> {
    const session = await this.chat.getSession(id);
    this.currentId.set(id);
    this.messages.set([...session.messages]);
    this.streamBlocks.set([]);
    this.usage.set(null);
    this.resetSessionUsage();
    this.atBottom.set(true);
    this.closeSidebar();
  }

  async deleteSession(id: string, event: Event): Promise<void> {
    event.stopPropagation();
    await this.chat.deleteSession(id);
    this.sessions.update((list) => list.filter((s) => s.id !== id));
    if (this.currentId() === id) {
      const remaining = this.sessions();
      if (remaining.length > 0) {
        await this.selectSession(remaining[0].id);
      } else {
        await this.newSession();
      }
    }
  }

  async reloadSources(): Promise<void> {
    const updated = await this.chat.reloadSources();
    this.sources.set(updated);
  }

  cancel(): void {
    this.abortController?.abort();
  }

  sendFollowup(question: string): void {
    if (this.busy()) return;
    this.input.set(question);
    void this.send();
  }

  async onMessagesClick(event: MouseEvent): Promise<void> {
    const target = event.target as HTMLElement;
    if (!target.classList.contains('article-ref')) return;
    const num = target.getAttribute('data-article');
    if (!num) return;
    event.preventDefault();
    const n = parseInt(num, 10);
    const source = target.getAttribute('data-source') ?? undefined;
    this.articleLoading.set(true);
    this.openedArticles.set([]);
    this.openedArticleNumber.set(n);
    try {
      const articles = await this.chat.getArticle(n, source);
      this.openedArticles.set(articles);
    } catch {
      this.openedArticles.set([
        {
          number: n,
          title: 'Não encontrado',
          text: 'Este artigo não foi encontrado nas fontes carregadas.',
          source: '',
        },
      ]);
    } finally {
      this.articleLoading.set(false);
    }
  }

  closeArticle(): void {
    this.openedArticles.set([]);
    this.openedArticleNumber.set(null);
  }

  onMessagesMouseOver(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    const ref = target?.closest?.('.article-ref') as HTMLElement | null;
    if (!ref || ref === this.currentHoverEl) return;
    this.currentHoverEl = ref;
    const num = ref.getAttribute('data-article');
    if (!num) return;
    const n = parseInt(num, 10);
    const source = ref.getAttribute('data-source') ?? undefined;
    const rect = ref.getBoundingClientRect();

    if (this.hoverHideTimer) {
      clearTimeout(this.hoverHideTimer);
      this.hoverHideTimer = null;
    }
    if (this.hoverShowTimer) clearTimeout(this.hoverShowTimer);

    this.hoverShowTimer = setTimeout(
      () => this.showHoverPreview(n, source, rect),
      250,
    );
  }

  onMessagesMouseOut(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    const ref = target?.closest?.('.article-ref') as HTMLElement | null;
    if (!ref) return;
    const related = event.relatedTarget as HTMLElement | null;
    if (related?.closest?.('.article-ref') === ref) return;
    if (related?.closest?.('.article-preview')) return;
    this.currentHoverEl = null;
    if (this.hoverShowTimer) {
      clearTimeout(this.hoverShowTimer);
      this.hoverShowTimer = null;
    }
    this.hoverHideTimer = setTimeout(() => this.hideHoverPreview(), 200);
  }

  onPreviewEnter(): void {
    if (this.hoverHideTimer) {
      clearTimeout(this.hoverHideTimer);
      this.hoverHideTimer = null;
    }
  }

  onPreviewLeave(): void {
    this.hideHoverPreview();
  }

  private showHoverPreview(
    n: number,
    source: string | undefined,
    rect: DOMRect,
  ): void {
    const previewWidth = 420;
    const previewMaxHeight = 320;
    const margin = 12;

    let left = rect.left;
    let top = rect.bottom + 6;

    if (left + previewWidth > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - previewWidth - margin);
    }
    if (top + previewMaxHeight > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - previewMaxHeight - 6);
    }

    this.hoverArticleN.set(n);
    this.hoverPosition.set({ left, top });

    const cacheKey = `${n}:${source ?? ''}`;
    const cached = this.articleCache.get(cacheKey);
    if (cached) {
      this.hoverArticles.set(cached);
      this.hoverLoading.set(false);
      return;
    }

    this.hoverLoading.set(true);
    this.hoverArticles.set([]);
    this.chat
      .getArticle(n, source)
      .then((arts) => {
        this.articleCache.set(cacheKey, arts);
        if (this.hoverArticleN() === n) {
          this.hoverArticles.set(arts);
        }
      })
      .catch(() => {
        if (this.hoverArticleN() === n) {
          this.hoverArticles.set([
            {
              number: n,
              title: 'Não encontrado',
              text: 'Este artigo não foi encontrado nas fontes.',
              source: '',
            },
          ]);
        }
      })
      .finally(() => this.hoverLoading.set(false));
  }

  private hideHoverPreview(): void {
    this.hoverArticleN.set(null);
    this.hoverArticles.set([]);
    this.hoverPosition.set(null);
    this.hoverLoading.set(false);
  }

  truncateText(text: string, max = 500): string {
    if (text.length <= max) return text;
    return text.slice(0, max).replace(/\s+\S*$/, '') + '…';
  }

  toggleListening(): void {
    if (this.listening()) {
      this.voice.stopRecognition();
      return;
    }
    this.inputBeforeListening = this.input();
    this.listening.set(true);
    this.voice.startRecognition({
      onResult: ({ transcript, isFinal }) => {
        const prefix = this.inputBeforeListening
          ? `${this.inputBeforeListening} `
          : '';
        this.input.set(prefix + transcript);
        if (isFinal) {
          this.inputBeforeListening = this.input();
        }
      },
      onEnd: () => {
        this.listening.set(false);
      },
      onError: () => {
        this.listening.set(false);
      },
    });
  }

  toggleSpeak(index: number, text: string): void {
    if (this.speakingIndex() === index) {
      this.voice.stopSpeaking();
      this.speakingIndex.set(null);
      return;
    }
    const { clean } = this.parseAssistant(text);
    this.speakingIndex.set(index);
    this.voice.speak(clean, () => this.speakingIndex.set(null));
  }

  exportPdf(): void {
    const messages = this.messages();
    if (messages.length === 0) return;

    const date = new Date().toLocaleDateString('pt-PT');
    const escape = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const messagesHtml = messages
      .map((m) => {
        if (m.role === 'user') {
          return `<div class="msg user"><div class="role">Você</div><div class="content">${escape(m.content)}</div></div>`;
        }
        const parsed = this.parseAssistant(m.content);
        const html = marked.parse(parsed.clean, { async: false }) as string;
        return `<div class="msg assistant"><div class="role">Mestre Ndaka</div><div class="content">${html}</div></div>`;
      })
      .join('');

    const doc = `<!DOCTYPE html><html lang="pt"><head><meta charset="UTF-8"><title>Conversa Mestre Ndaka — ${date}</title><style>
body{font-family:Georgia,'Times New Roman',serif;max-width:720px;margin:40px auto;padding:0 24px;color:#18181b;line-height:1.6}
h1{font-size:22px;border-bottom:2px solid #18181b;padding-bottom:8px;margin-bottom:4px}
.meta{color:#71717a;font-size:12px;margin-bottom:32px}
.msg{margin:24px 0;page-break-inside:avoid}
.role{font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#71717a;margin-bottom:6px;font-weight:700}
.user .content{background:#f4f4f5;padding:12px 16px;border-radius:8px;white-space:pre-wrap}
.assistant .content h1,.assistant .content h2,.assistant .content h3{page-break-after:avoid;font-family:system-ui,sans-serif}
.assistant .content h2{font-size:16px;margin-top:16px}
.assistant .content h3{font-size:14px;margin-top:12px}
.assistant .content code{background:#f4f4f5;padding:2px 4px;border-radius:3px;font-size:0.9em}
.assistant .content pre{background:#f4f4f5;padding:10px;border-radius:6px;overflow:auto;font-size:11px}
.assistant .content blockquote{border-left:3px solid #d4d4d8;padding-left:12px;color:#52525b;margin:8px 0}
.assistant .content table{border-collapse:collapse;width:100%;margin:12px 0;font-size:12px}
.assistant .content th,.assistant .content td{border:1px solid #d4d4d8;padding:6px 10px;text-align:left}
.assistant .content th{background:#f4f4f5}
@media print{body{margin:20px auto}.no-print{display:none}}
.actions{position:fixed;top:16px;right:16px}
.actions button{padding:8px 14px;background:#18181b;color:white;border:none;border-radius:6px;cursor:pointer;font-size:13px}
</style></head><body>
<div class="actions no-print"><button onclick="window.print()">Imprimir / Guardar PDF</button></div>
<h1>Conversa com Mestre Ndaka</h1>
<div class="meta">Especialista em Lei Geral do Trabalho · ${date}</div>
${messagesHtml}
</body></html>`;

    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(doc);
    win.document.close();
    setTimeout(() => win.print(), 300);
  }

  async send(): Promise<void> {
    const sessionId = this.currentId();
    const text = this.input().trim();
    if (!sessionId || !text || this.busy()) return;

    this.busy.set(true);
    this.input.set('');
    this.messages.update((m) => [...m, { role: 'user', content: text }]);
    this.streamBlocks.set([]);
    this.usage.set(null);
    this.atBottom.set(true);
    this.snapToBottomSmooth();

    const controller = new AbortController();
    this.abortController = controller;
    this.resetStuckWatchdog();

    let accumulated = '';
    const appendText = (delta: string) => {
      accumulated += delta;
      this.streamBlocks.update((blocks) => {
        const last = blocks[blocks.length - 1];
        if (last?.type === 'text') {
          return [
            ...blocks.slice(0, -1),
            { type: 'text', text: last.text + delta },
          ];
        }
        return [...blocks, { type: 'text', text: delta }];
      });
    };

    try {
      for await (const event of this.chat.sendMessage(
        sessionId,
        text,
        controller.signal,
      )) {
        this.resetStuckWatchdog();
        if (event.type === 'token') {
          appendText(event.text);
        } else if (event.type === 'tool_start') {
          this.streamBlocks.update((blocks) => [
            ...blocks,
            { type: 'tool_pending', name: event.name },
          ]);
        } else if (event.type === 'tool_result') {
          this.streamBlocks.update((blocks) => {
            const idx = blocks.findIndex(
              (b) => b.type === 'tool_pending' && b.name === event.name,
            );
            const newBlock: ToolBlock = {
              type: 'tool',
              name: event.name,
              input: event.input,
              result: event.result,
            };
            if (idx >= 0) {
              const next = [...blocks];
              next[idx] = newBlock;
              return next;
            }
            return [...blocks, newBlock];
          });
        } else if (event.type === 'usage') {
          this.usage.set(event.usage);
          this.accumulateUsage(event.usage, event.model);
        } else if (event.type === 'done') {
          this.messages.update((m) => [
            ...m,
            { role: 'assistant', content: accumulated },
          ]);
          this.streamBlocks.set([]);
        } else if (event.type === 'error') {
          this.messages.update((m) => [
            ...m,
            { role: 'assistant', content: `[erro: ${event.message}]` },
          ]);
          this.streamBlocks.set([]);
        }
      }
    } catch (err) {
      if (controller.signal.aborted) {
        const partial = accumulated
          ? `${accumulated}\n\n*[interrompido]*`
          : '*[resposta cancelada]*';
        this.messages.update((m) => [
          ...m,
          { role: 'assistant', content: partial },
        ]);
        this.streamBlocks.set([]);
      } else {
        const message = err instanceof Error ? err.message : 'Erro desconhecido';
        this.messages.update((m) => [
          ...m,
          { role: 'assistant', content: `[erro: ${message}]` },
        ]);
        this.streamBlocks.set([]);
      }
    } finally {
      this.clearStuckWatchdog();
      this.stuckLevel.set('none');
      this.busy.set(false);
      this.abortController = null;
    }
  }

  onEnter(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void this.send();
    }
  }
}
