import { ArrowRightLeft, CalendarClock, CalendarSync, ChartNoAxesColumn, Code2, HardDrive, ImageDown, KeyRound, Play, Rows3, ScanSearch, type IconNode } from 'lucide'

/**
 * The tools listed on `/tools`, in display order. A new tool adds an entry
 * here, its page under `pages/tools/`, its `tools.items.<key>` messages and,
 * for the card's picture, a branch in `ToolsCardArt`.
 */
export interface ToolEntry {
  key: string
  to: string
  icon: IconNode
  /** Short facts shown as tags on the card: `tools.tags.<key>`. */
  tags: { key: string, icon: IconNode }[]
}

export const TOOLS: readonly ToolEntry[] = [
  {
    key: 'api',
    to: '/docs/api',
    icon: Code2,
    tags: [
      { key: 'noKey', icon: KeyRound },
      { key: 'tryIt', icon: Play },
    ],
  },
  {
    key: 'tierlist',
    to: '/tools/tierlist',
    icon: Rows3,
    tags: [
      { key: 'local', icon: HardDrive },
      { key: 'export', icon: ImageDown },
    ],
  },
  {
    key: 'playCheck',
    to: '/tools/play-check',
    icon: ScanSearch,
    tags: [
      { key: 'statistics', icon: ChartNoAxesColumn },
      { key: 'monthly', icon: CalendarSync },
    ],
  },
  {
    key: 'saveTransfer',
    to: '/tools/save-transfer',
    icon: ArrowRightLeft,
    tags: [{ key: 'weekly', icon: CalendarClock }],
  },
]
