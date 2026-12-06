"""One-off: make the shared header and pickers use translations."""
from pathlib import Path

root = Path(__file__).resolve().parent.parent / "src" / "components" / "shared"


def patch(name, replacements):
    path = root / name
    text = path.read_text(encoding="utf-8")
    for old, new in replacements:
        assert old in text, (name, old)
        text = text.replace(old, new)
    path.write_text(text, encoding="utf-8", newline="\n")


patch(
    "PageHeader.tsx",
    [
        ("import { SidebarTrigger }", "import { t } from '@/i18n'\nimport { SidebarTrigger }"),
        ('"-ml-1.5 size-7 text-muted-foreground"', '"-ms-1.5 size-7 text-muted-foreground"'),
        ("{children ?? 'Simulated data'}", "{children ?? t('common:demo.simulated')}"),
    ],
)

patch(
    "DatasetModelPicker.tsx",
    [
        (
            "import { MODEL_LABELS, percent } from '@/lib/format'",
            "import { t } from '@/i18n'\nimport { MODEL_LABELS, datasetLabel, percent } from '@/lib/format'",
        ),
        ('aria-label="Reference set"', "aria-label={t('common:dataset.picker')}"),
        ('placeholder="Reference set"', "placeholder={t('common:dataset.picker')}"),
        ("{item.label}", "{datasetLabel(item.id)}"),
        (
            "{item.status === 'ready' ? ` · ${item.identities} identities` : ' · preparing'}",
            "{' · '}\n            {item.status === 'ready'\n              ? t('common:dataset.identities', { count: item.identities })\n              : t('common:dataset.preparing')}",
        ),
        ('aria-label="Algorithm"', "aria-label={t('common:model.picker')}"),
        ('placeholder="Algorithm"', "placeholder={t('common:model.picker')}"),
        (
            '<SelectItem value="all">Compare all three algorithms</SelectItem>',
            "<SelectItem value=\"all\">{t('common:model.compareAll')}</SelectItem>",
        ),
        (
            "{accuracy !== undefined && ` · ${percent(accuracy)} accurate`}",
            "{accuracy !== undefined && ` · ${t('common:model.accurate', { value: percent(accuracy) })}`}",
        ),
    ],
)
print("patched")
