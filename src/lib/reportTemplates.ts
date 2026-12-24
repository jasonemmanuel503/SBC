import type {
  ReportCardCustomization,
  ReportTemplateId,
  RowHeightKey,
  SubjectGroupKey,
} from '@/types/domain';

export interface ReportTemplateSpec {
  id: ReportTemplateId;
  name: string;
  description: string;
  rootClass: string;
  deptColors?: Record<SubjectGroupKey, string>;
  vars: Record<string, string>;
}

export const REPORT_TEMPLATES: ReportTemplateSpec[] = [
  {
    id: 'classic',
    name: 'Classic',
    description: 'The school’s original blue-band layout',
    rootClass: '',
    vars: {
      '--title': '#2c3a4e',
      '--band': '#c6d9eb',
      '--band2': '#c9dcec',
      '--sum': '#bfd4e8',
      '--thb': '#bcd2e6',
      '--row': '#e8f0f7',
      '--row2': '#e8f0f7',
      '--bar': '#3b4a8a',
      '--tot': '#dfe9f3',
      '--info': '#e9eff6',
      '--info2': '#e7eef5',
      '--obh': '#e3ecf5',
      '--obb': '#f2f6fa',
      '--mo': '#3f7f69',
      '--yr': '#6b5a30',
      '--ln': '#f5f9fc',
    },
  },
  {
    id: 'modern-emerald',
    name: 'Modern Emerald',
    description: 'Rounded corners, soft green tones',
    rootClass: 'rnd',
    vars: {
      '--title': '#064e3b',
      '--band': '#d3eee2',
      '--band2': '#d3eee2',
      '--sum': '#cdeadf',
      '--thb': '#b5e0cc',
      '--row': '#eef8f3',
      '--row2': '#e1f2e9',
      '--bar': '#065f46',
      '--tot': '#cdeadf',
      '--info': '#eef8f3',
      '--info2': '#e3f3ea',
      '--obh': '#d9f0e6',
      '--obb': '#f2faf6',
      '--mo': '#065f46',
      '--yr': '#0b5b45',
      '--ln': '#ffffff',
    },
  },
  {
    id: 'print-saver',
    name: 'Print Saver',
    description: 'Black and white, saves ink',
    rootClass: 'bw',
    vars: {
      '--title': '#111111',
      '--band': '#e4e4e4',
      '--band2': '#e4e4e4',
      '--sum': '#ececec',
      '--thb': '#d8d8d8',
      '--row': '#ffffff',
      '--row2': '#f4f4f4',
      '--bar': '#222222',
      '--tot': '#e4e4e4',
      '--info': '#ffffff',
      '--info2': '#ffffff',
      '--obh': '#e9e9e9',
      '--obb': '#ffffff',
      '--mo': '#222222',
      '--yr': '#222222',
      '--ln': '#bbbbbb',
    },
  },
  {
    id: 'departments',
    name: 'Departments',
    description: 'A color for each department',
    rootClass: 'rnd',
    deptColors: {
      languages: '#2f5fa8',
      sciences: '#1f8a5f',
      social: '#d0752a',
      personal: '#7a4cb0',
    },
    vars: {
      '--title': '#27364d',
      '--band': '#e0e8f5',
      '--band2': '#e0e8f5',
      '--sum': '#e6ecf7',
      '--thb': '#dce5f3',
      '--row': '#f7f9fc',
      '--row2': '#eef2f9',
      '--bar': '#2f5fa8',
      '--tot': '#dce5f3',
      '--info': '#f4f7fb',
      '--info2': '#eef2f9',
      '--obh': '#e0e8f5',
      '--obb': '#f7f9fc',
      '--mo': '#3f7f69',
      '--yr': '#6b5a30',
      '--ln': '#ffffff',
    },
  },
  {
    id: 'elegant-serif',
    name: 'Elegant Serif',
    description: 'Serif type with navy and gold',
    rootClass: 'eg',
    vars: {
      '--font': "Georgia, 'Times New Roman', serif",
      '--title': '#1f2d4d',
      '--band': '#efe7d4',
      '--band2': '#efe7d4',
      '--sum': '#f1eadb',
      '--thb': '#e6dcc3',
      '--row': '#fbf8f1',
      '--row2': '#f4efe2',
      '--bar': '#1f2d4d',
      '--tot': '#e6dcc3',
      '--info': '#fbf8f1',
      '--info2': '#f6f1e4',
      '--obh': '#efe7d4',
      '--obb': '#fbf8f1',
      '--mo': '#1f2d4d',
      '--yr': '#8a6d2a',
      '--ln': '#ffffff',
    },
  },
];

export const REPORT_ACCENT_SWATCHES = [
  { label: 'Template default', value: null, preview: 'linear-gradient(135deg,#3b4a8a 50%,#065f46 50%)' },
  { label: 'Royal Blue', value: '#3b4a8a', preview: '#3b4a8a' },
  { label: 'Emerald', value: '#065f46', preview: '#065f46' },
  { label: 'Burgundy', value: '#9f1239', preview: '#9f1239' },
  { label: 'Indigo', value: '#4338ca', preview: '#4338ca' },
  { label: 'Amber', value: '#b45309', preview: '#b45309' },
  { label: 'Charcoal', value: '#222222', preview: '#222222' },
];

export const ROW_HEIGHT_PX: Record<RowHeightKey, string> = {
  compact: '16px',
  normal: '19px',
  relaxed: '23px',
};

export const DEFAULT_REPORT_CUSTOMIZATION: ReportCardCustomization = {
  templateId: 'classic',
  accentOverride: null,
  rowHeight: 'normal',
  showEvaluationSummary: true,
  showAttendance: true,
  showObservations: true,
  showQr: true,
  showTeacherColumn: true,
  showRemarkColumn: true,
};

export function getTemplateSpec(id: ReportTemplateId): ReportTemplateSpec {
  return REPORT_TEMPLATES.find((t) => t.id === id) ?? REPORT_TEMPLATES[0];
}
