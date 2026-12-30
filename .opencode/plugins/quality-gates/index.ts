type ToolHookEvent = {
  tool: string;
  input: unknown;
  sessionID: string;
};

type PluginContext = {
  tool: {
    hook(
      name: 'execute.before',
      callback: (event: ToolHookEvent) => void | Promise<void>,
    ): Promise<unknown>;
  };
};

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

export function createQualityGatesPlugin() {
  return {
    id: 'quality-gates',
    async setup(ctx: PluginContext): Promise<void> {
      await ctx.tool.hook('execute.before', (event) => {
        assertNoEnvEdit(event.tool, event.input);
      });
    },
  };
}

export default createQualityGatesPlugin();
