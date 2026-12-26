import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  EyeOff,
  Group,
  Lock,
  Ungroup,
  Unlock,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type {
  AlignmentMode,
  DistributionMode,
  LayerCapabilities,
  LayerOrderDirection,
} from '@/components/whiteboards/canvasAdapter';

interface ToolAction<T extends string> {
  key: T;
  label: string;
  icon: LucideIcon;
  enabled: boolean;
}

interface WhiteboardAlignmentToolbarProps {
  capabilities: LayerCapabilities;
  onReorder: (direction: LayerOrderDirection) => void;
  onAlign: (mode: AlignmentMode) => void;
  onDistribute: (mode: DistributionMode) => void;
  onGroup: () => void;
  onUngroup: () => void;
  onToggleLock: () => void;
  onHide: () => void;
}

export function WhiteboardAlignmentToolbar({
  capabilities,
  onReorder,
  onAlign,
  onDistribute,
  onGroup,
  onUngroup,
  onToggleLock,
  onHide,
}: WhiteboardAlignmentToolbarProps) {
  const alignActions: ToolAction<AlignmentMode>[] = [
    { key: 'left', label: 'Align left', icon: AlignStartVertical, enabled: capabilities.canAlign },
    { key: 'center', label: 'Align horizontal centers', icon: AlignCenterVertical, enabled: capabilities.canAlign },
    { key: 'right', label: 'Align right', icon: AlignEndVertical, enabled: capabilities.canAlign },
    { key: 'top', label: 'Align top', icon: AlignStartHorizontal, enabled: capabilities.canAlign },
    { key: 'middle', label: 'Align vertical centers', icon: AlignCenterHorizontal, enabled: capabilities.canAlign },
    { key: 'bottom', label: 'Align bottom', icon: AlignEndHorizontal, enabled: capabilities.canAlign },
  ];

  const distributeActions: ToolAction<DistributionMode>[] = [
    {
      key: 'horizontal',
      label: 'Distribute horizontally',
      icon: AlignHorizontalDistributeCenter,
      enabled: capabilities.canDistribute,
    },
    {
      key: 'vertical',
      label: 'Distribute vertically',
      icon: AlignVerticalDistributeCenter,
      enabled: capabilities.canDistribute,
    },
    {
      key: 'equalSpacingHorizontal',
      label: 'Equal horizontal spacing',
      icon: AlignHorizontalDistributeCenter,
      enabled: capabilities.canDistribute,
    },
    {
      key: 'equalSpacingVertical',
      label: 'Equal vertical spacing',
      icon: AlignVerticalDistributeCenter,
      enabled: capabilities.canDistribute,
    },
  ];

  const orderActions: ToolAction<LayerOrderDirection>[] = [
    { key: 'front', label: 'Bring to front', icon: ArrowUpToLine, enabled: capabilities.canReorder },
    { key: 'forward', label: 'Bring forward', icon: ArrowUp, enabled: capabilities.canReorder },
    { key: 'backward', label: 'Send backward', icon: ArrowDown, enabled: capabilities.canReorder },
    { key: 'back', label: 'Send to back', icon: ArrowDownToLine, enabled: capabilities.canReorder },
  ];

  return (
    <div
      role="toolbar"
      aria-label="Arrange and align"
      className="absolute left-1/2 top-3 z-10 flex max-w-[calc(100%-19rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-xl border bg-background/95 p-1 shadow-lg backdrop-blur"
    >
      {alignActions.map((action) => {
        const Icon = action.icon;
        return (
          <Button
            key={action.key}
            type="button"
            variant="ghost"
            size="icon"
            aria-label={action.label}
            title={action.label}
            disabled={!action.enabled}
            onClick={() => onAlign(action.key)}
            className="h-8 w-8"
          ><Icon className="h-3.5 w-3.5" /></Button>
        );
      })}
      <div className="mx-0.5 h-5 w-px bg-border" />
      {distributeActions.map((action) => {
        const Icon = action.icon;
        return (
          <Button
            key={action.key}
            type="button"
            variant="ghost"
            size="icon"
            aria-label={action.label}
            title={action.label}
            disabled={!action.enabled}
            onClick={() => onDistribute(action.key)}
            className="h-8 w-8"
          ><Icon className="h-3.5 w-3.5" /></Button>
        );
      })}
      <div className="mx-0.5 h-5 w-px bg-border" />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Group selected"
        title="Group selected"
        disabled={!capabilities.canGroup}
        onClick={onGroup}
        className="h-8 w-8"
      ><Group className="h-3.5 w-3.5" /></Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Ungroup selected"
        title="Ungroup selected"
        disabled={!capabilities.canUngroup}
        onClick={onUngroup}
        className="h-8 w-8"
      ><Ungroup className="h-3.5 w-3.5" /></Button>
      <div className="mx-0.5 h-5 w-px bg-border" />
      {orderActions.map((action) => {
        const Icon = action.icon;
        return (
          <Button
            key={action.key}
            type="button"
            variant="ghost"
            size="icon"
            aria-label={action.label}
            title={action.label}
            disabled={!action.enabled}
            onClick={() => onReorder(action.key)}
            className="h-8 w-8"
          ><Icon className="h-3.5 w-3.5" /></Button>
        );
      })}
      <div className="mx-0.5 h-5 w-px bg-border" />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={capabilities.allSelectedLocked ? 'Unlock selected' : 'Lock selected'}
        title={capabilities.allSelectedLocked ? 'Unlock selected' : 'Lock selected'}
        disabled={!capabilities.canLock}
        onClick={onToggleLock}
        className={cn('h-8 w-8', capabilities.allSelectedLocked && 'bg-amber-500/15 text-amber-600 dark:text-amber-400')}
      >
        {capabilities.allSelectedLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Hide selected"
        title="Hide selected"
        disabled={!capabilities.canHide}
        onClick={onHide}
        className="h-8 w-8"
      ><EyeOff className="h-3.5 w-3.5" /></Button>
    </div>
  );
}
