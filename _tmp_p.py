from pathlib import Path
p = Path('packages/core/src/ui/shell.ts')
t = p.read_text(encoding='utf-8-sig')
t = t.replace("import { Tooltip, type PopupEvents, type TooltipProps } from './overlays'", "import { Tooltip, type TooltipProps } from './overlays'")
t = t.replace("  private titleTooltip: ComponentHandle<TooltipProps, PopupEvents>", "  private titleTooltip: { dispose(): void; setProps(props: TooltipProps): void }")
p.write_text(t, encoding='utf-8', newline='\n')
print('patched')
