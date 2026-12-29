import { spawn } from 'node:child_process';

type ToolHookEvent = {
  tool: string;
  input: unknown;
  sessionID: string;
};

type PromptHookEvent = {
  sessionID: string;
  metadata?: Record<string, unknown>;
};

type IdleHookEvent = {
  sessionID: string;
  background: readonly unknown[];
};

type SessionInfo = {
  parentID?: string;
};

type PluginContext = {
  location: { directory: string };
  session: {
    get(input: { sessionID: string }): Promise<SessionInfo>;
    prompt(input: {
      sessionID: string;
      text: string;
      metadata?: Record<string, unknown>;
    }): Promise<unknown>;
    hook(
      name: 'prompt',
      callback: (event: PromptHookEvent) => void | Promise<void>,
    ): Promise<unknown>;
    hook(
      name: 'experimental.idle',
      callback: (event: IdleHookEvent) => void | Promise<void>,
    ): Promise<unknown>;
  };
  tool: {
    hook(
      name: 'execute.before',
      callback: (event: ToolHookEvent) => void | Promise<void>,
    ): Promise<unknown>;
  };
};

type CheckResult = {
  ok: boolean;
  output: string;
};

type Dependencies = {
  runCheck: (directory: string) => Promise<CheckResult>;
};

const PLUGIN_SOURCE = 'quality-gates';
const MAX_OUTPUT_CHARS = 12_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function basename(filePath: string): string {
  const parts = filePath.replaceAll('\\', '/').split('/');
  return parts[parts.length - 1] ?? '';
}

export function isEnvFile(filePath: string): boolean {
  const name = basename(filePath).toLowerCase();
  if (name === '.env.example') return false;
  return name === '.env' || name.startsWith('.env.');
}

function patchTargets(patchText: string): string[] {
  const targets: string[] = [];
  for (const line of patchText.split(/\r?\n/u)) {
    const match = /^\*\*\* (?:Add File|Update File|Delete File|Move to):\s*(.+)$/u.exec(
      line.trim(),
    );
    const target = match?.[1]?.trim();
    if (target) targets.push(target);
  }
  return targets;
}

function shellTouchesEnvFile(command: string): boolean {
  const withoutExample = command.replaceAll('.env.example', '');
  if (!/\.env(?:\.|(?=$|[\s"'`;&|]))/iu.test(withoutExample)) return false;
  return /(?:>|\btee\b|\bsed\s+-i\b|\bperl\s+-i\b|\b(?:cp|mv|rm|del|erase|touch|truncate|Set-Content|Add-Content|Out-File|Remove-Item|Copy-Item|Move-Item)\b)/iu.test(
    withoutExample,
  );
}

export function assertNoEnvEdit(tool: string, input: unknown): void {
  if (!isRecord(input)) return;

  let targets: string[] = [];
  if (tool === 'edit' || tool === 'write') {
    if (typeof input.path === 'string') targets = [input.path];
  } else if (tool === 'patch') {
    if (typeof input.patchText === 'string') targets = patchTargets(input.patchText);
  } else if (tool === 'shell') {
    if (typeof input.command === 'string' && shellTouchesEnvFile(input.command)) {
      targets = ['.env'];
    }
  }

  if (targets.some(isEnvFile)) {
    throw new Error(
      'Editing .env files is blocked by the quality-gates hook. Use .env.example for variable names.',
    );
  }
}

export function runCheckQuick(directory: string): Promise<CheckResult> {
  return new Promise((resolve) => {
    const child = spawn('npm run check:quick', {
      cwd: directory,
      shell: true,
      env: { ...process.env, CI: '1' },
    });
    let output = '';
    let settled = false;

    const finish = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      const trimmed =
        output.length > MAX_OUTPUT_CHARS ? output.slice(output.length - MAX_OUTPUT_CHARS) : output;
      resolve({ ok, output: trimmed });
    };

    const timer = setTimeout(() => {
      output += '\ncheck:quick timed out after 5 minutes.';
      child.kill();
      finish(false);
    }, 300_000);

    child.stdout?.on('data', (chunk: Buffer | string) => {
      output += chunk.toString();
    });
    child.stderr?.on('data', (chunk: Buffer | string) => {
      output += chunk.toString();
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      output += `\n${error.message}`;
      finish(false);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      finish(code === 0);
    });
  });
}

export function createQualityGatesPlugin(dependencies: Dependencies = { runCheck: runCheckQuick }) {
  return {
    id: 'quality-gates',
    async setup(ctx: PluginContext): Promise<void> {
      const blockedSessions = new Set<string>();

      await ctx.tool.hook('execute.before', (event) => {
        assertNoEnvEdit(event.tool, event.input);
      });

      await ctx.session.hook('prompt', (event) => {
        if (event.metadata?.source !== PLUGIN_SOURCE) {
          blockedSessions.delete(event.sessionID);
        }
      });

      await ctx.session.hook('experimental.idle', async (event) => {
        if (event.background.length > 0) return;
        if (blockedSessions.has(event.sessionID)) return;

        const session = await ctx.session.get({ sessionID: event.sessionID });
        if (session.parentID) return;

        const result = await dependencies.runCheck(ctx.location.directory);
        if (result.ok) return;

        blockedSessions.add(event.sessionID);
        try {
          await ctx.session.prompt({
            sessionID: event.sessionID,
            metadata: { source: PLUGIN_SOURCE },
            text: `npm run check:quick failed after your turn. Fix these failures, then finish your turn:\n\n${result.output}`,
          });
        } catch (error) {
          blockedSessions.delete(event.sessionID);
          throw error;
        }
      });
    },
  };
}

export default createQualityGatesPlugin();
