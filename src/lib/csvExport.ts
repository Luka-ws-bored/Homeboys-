import { formatNaira } from './money';
import type { LookbookEntry, Product } from '../types';

function escapeCsvCell(value: string | number | boolean | undefined | null): string {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvContent(
  headers: string[],
  rows: Array<Array<string | number | boolean | undefined | null>>,
): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(',');
  const dataLines = rows.map((row) =>
    row.map((cell) => escapeCsvCell(cell)).join(','),
  );
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}

function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getDateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export function exportProductsCsv(products: Product[]): void {
  const headers = [
    'id',
    'slug',
    'name',
    'description',
    'priceNaira',
    'priceFormatted',
    'condition',
    'audience',
    'category',
    'status',
    'featuredOnHome',
    'size',
    'measurements',
    'details',
    'fabric',
    'care',
    'fabricCare',
    'imageUrl',
    'createdAt',
  ];

  const rows = products.map((item) => [
    item.id,
    item.slug,
    item.name,
    item.description,
    item.priceNaira,
    formatNaira(item.priceNaira),
    item.condition,
    item.audience,
    item.category,
    item.status,
    Boolean(item.featuredOnHome),
    item.size ?? '',
    item.measurements ?? '',
    (item.details ?? []).join(' | '),
    item.fabric ?? '',
    item.care ?? '',
    item.fabricCare ?? '',
    item.imageUrl,
    item.createdAt ?? '',
  ]);

  triggerCsvDownload(
    `homeboys-products-${getDateStamp()}.csv`,
    buildCsvContent(headers, rows),
  );
}

export function exportLookbookCsv(
  looks: LookbookEntry[],
  productsById: Record<string, Product>,
): void {
  const headers = [
    'id',
    'title',
    'caption',
    'lookImageUrl',
    'taggedProductIds',
    'taggedProductNames',
    'pins',
  ];

  const rows = looks.map((look) => {
    const taggedNames = look.taggedProductIds
      .map((id) => productsById[id]?.name ?? id)
      .join(' | ');
    return [
      look.id,
      look.title,
      look.caption ?? '',
      look.lookImageUrl,
      look.taggedProductIds.join(' | '),
      taggedNames,
      JSON.stringify(look.pins ?? []),
    ];
  });

  triggerCsvDownload(
    `homeboys-lookbook-${getDateStamp()}.csv`,
    buildCsvContent(headers, rows),
  );
}

export function exportArchiveCsv(
  products: Product[],
  looks: LookbookEntry[],
  productsById: Record<string, Product>,
): void {
  const headers = [
    'recordType',
    'id',
    'slug',
    'titleOrName',
    'descriptionOrCaption',
    'priceNaira',
    'priceFormatted',
    'condition',
    'audience',
    'category',
    'status',
    'featuredOnHome',
    'size',
    'measurements',
    'details',
    'fabric',
    'care',
    'fabricCare',
    'taggedProductIds',
    'taggedProductNames',
    'pins',
    'imageUrl',
    'createdAt',
  ];

  const productRows = products.map((item) => [
    'product',
    item.id,
    item.slug,
    item.name,
    item.description,
    item.priceNaira,
    formatNaira(item.priceNaira),
    item.condition,
    item.audience,
    item.category,
    item.status,
    Boolean(item.featuredOnHome),
    item.size ?? '',
    item.measurements ?? '',
    (item.details ?? []).join(' | '),
    item.fabric ?? '',
    item.care ?? '',
    item.fabricCare ?? '',
    '',
    '',
    '',
    item.imageUrl,
    item.createdAt ?? '',
  ]);

  const lookRows = looks.map((look) => {
    const taggedNames = look.taggedProductIds
      .map((id) => productsById[id]?.name ?? id)
      .join(' | ');
    return [
      'lookbook',
      look.id,
      '',
      look.title,
      look.caption ?? '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      look.taggedProductIds.join(' | '),
      taggedNames,
      JSON.stringify(look.pins ?? []),
      look.lookImageUrl,
      '',
    ];
  });

  triggerCsvDownload(
    `homeboys-archive-${getDateStamp()}.csv`,
    buildCsvContent(headers, [...productRows, ...lookRows]),
  );
}
