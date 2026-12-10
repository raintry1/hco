import type { LucideIcon } from 'lucide-react';
import { FileText } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
}

/** Clean empty state used wherever a list legitimately has no content yet. */
export function EmptyState({ title, description, icon: Icon = FileText }: EmptyStateProps) {
  return (
    <Card>
      <CardContent className="p-12 text-center">
        <Icon className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" aria-hidden="true" />
        <h3 className="text-xl font-semibold mb-2">{title}</h3>
        {description && <p className="text-muted-foreground">{description}</p>}
      </CardContent>
    </Card>
  );
}
