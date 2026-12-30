// Sistema de diseño de ARZA ONE (numeral 16.2, ADR-019). Los tokens están en ./styles.css.
export { cn } from './lib/cn.js';

export { Alert, AlertDescription, AlertTitle, type AlertProps } from './components/alert.js';
export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './components/alert-dialog.js';
export {
  AttentionList,
  type AttentionItem,
  type AttentionListProps,
} from './components/attention-list.js';
export { Avatar, type AvatarProps } from './components/avatar.js';
export { HighlightCard, type HighlightCardProps } from './components/highlight-card.js';
export { ChangeMark, type ChangeMarkProps } from './components/change-mark.js';
export {
  ExpandableGroup,
  ExpandableList,
  ExpandableRow,
  type ExpandableListProps,
  type ExpandableRowProps,
} from './components/expandable-list.js';
export { FactGroups, FactList, type Fact, type FactGroup } from './components/fact-groups.js';
export {
  ProgressPath,
  ProgressStrips,
  type ProgressPathProps,
  type ProgressStripsProps,
  type StripState,
} from './components/progress-strips.js';
export { PageHeader, type PageHeaderProps } from './components/page-header.js';
export { SectionTabs, type SectionTab } from './components/section-tabs.js';
export { StageSummary, type Stage, type StageSummaryProps } from './components/stage-summary.js';
export { ToastProvider, useToast } from './components/toast.js';
export type { LinkComponent, LinkProps } from './lib/link.js';
export { Badge, type BadgeProps } from './components/badge.js';
export { BarChart, type BarItem } from './charts/bar-chart.js';
export { DonutChart, type DonutItem } from './charts/donut-chart.js';
export { FunnelBars, type FunnelStep } from './charts/funnel-bars.js';
export { LineChart, type LineSeries } from './charts/line-chart.js';
export { StatCard, type StatCardProps } from './charts/stat-card.js';
export { ErrorSummary, type FieldProblem } from './states/error-summary.js';
export {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from './components/breadcrumb.js';
export { Button, type ButtonProps } from './components/button.js';
export { buttonVariants } from './components/button-variants.js';
export {
  ModuleScope,
  useModuleScope,
  type ActionLook,
  type ActionMotion,
  type ActionTone,
} from './lib/module-scope.js';
export { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/card.js';
export {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './components/dialog.js';
export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './components/dropdown-menu.js';
export { Checkbox, Radio } from './components/choice.js';
export { Input } from './components/input.js';
export { Label } from './components/label.js';
export { Pager, useCursorTrail } from './components/pager.js';
export { Select } from './components/select.js';
export { Separator } from './components/separator.js';
export { SimpleTable } from './components/simple-table.js';
export { Textarea } from './components/textarea.js';
export { FormField } from './fields/form-field.js';
export {
  SearchSelectField,
  plainText,
  type SearchSelectFieldProps,
} from './fields/search-select-field.js';
export { SelectField, type SelectOption } from './fields/select-field.js';
export { TextareaField } from './fields/textarea-field.js';
export {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from './components/sheet.js';
export { Skeleton } from './components/skeleton.js';
export {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './components/table.js';
export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './components/tooltip.js';

export { EmptyState, type EmptyStateProps } from './states/empty-state.js';
export { ErrorState, type ErrorStateProps } from './states/error-state.js';
export { ForbiddenState, type ForbiddenStateProps } from './states/forbidden-state.js';
export { LoadingState, type LoadingStateProps } from './states/loading-state.js';
