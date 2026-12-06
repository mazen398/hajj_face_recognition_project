// "Clear recognition log" behind a confirmation dialog.
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { queryKeys, useRecognitionSummary } from '@/hooks/use-platform'
import { api } from '@/lib/api'
import { errorText, plural } from '../data/text'

export function ClearLogDialog() {
  const { t } = useTranslation('reports')
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const summary = useRecognitionSummary()
  const total = summary.data?.total

  const clear = useMutation({
    mutationFn: api.clearRecognitions,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.recognitions })
      setOpen(false)
      toast.success(t('log.cleared'))
    },
  })

  return (
    <section aria-labelledby="log-heading" className="space-y-2">
      <h2 id="log-heading" className="eyebrow">
        {t('log.heading')}
      </h2>
      <p className="tabular text-sm text-muted-foreground">
        {summary.isError
          ? t('log.sizeError')
          : total === undefined
            ? t('log.reading')
            : total === 0
              ? t('log.empty')
              : plural('reports:log.size', total)}
      </p>
      <Dialog open={open} onOpenChange={(next) => !clear.isPending && setOpen(next)}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm" disabled={!total} className="bg-card">
            <Trash2 aria-hidden />
            {t('log.clear')}
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-medium">{t('log.confirmTitle')}</DialogTitle>
            <DialogDescription>{plural('reports:log.confirmDescription', total ?? 0)}</DialogDescription>
          </DialogHeader>
          {clear.isError && (
            <p role="alert" className="text-sm text-destructive">
              {t('log.notCleared', { error: errorText(clear.error, t('log.unknownError')) })}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={clear.isPending}>
              {t('log.keep')}
            </Button>
            <Button variant="destructive" onClick={() => clear.mutate()} disabled={clear.isPending}>
              {clear.isPending && <Loader2 className="animate-spin" aria-hidden />}
              {clear.isPending ? t('log.clearing') : t('log.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
