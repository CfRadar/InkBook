export type InkColor = 'black' | 'blue' | 'red' | 'green';
export type PaperStyle = 'ruled' | 'grid' | 'dotted' | 'plain';
export type TopicType = 'NOTES' | 'PYQ';

export const INK_HEX: Record<InkColor, string> = {
  black: '#1a1a1a',
  blue: '#1f3fbf',
  red: '#c62828',
  green: '#1b7a3d',
};

export const BLOCK_PALETTE = [
  { name: 'Red', hex: '#f9d6d5' },
  { name: 'Orange', hex: '#fde4c8' },
  { name: 'Yellow', hex: '#fff3b0' },
  { name: 'Green', hex: '#d4efd2' },
  { name: 'Teal', hex: '#cdeeea' },
  { name: 'Blue', hex: '#d6e6fa' },
  { name: 'Purple', hex: '#e4d9f5' },
  { name: 'Pink', hex: '#f8d9ea' },
  { name: 'Grey', hex: '#e7e5e0' },
] as const;

export interface User {
  id: string;
  username: string;
}

export interface SubjectItem {
  id: string;
  name: string;
  color: string;
  order: number;
}

export interface UnitItem {
  id: string;
  subjectId: string;
  name: string;
  color: string;
  order: number;
}

export interface TopicItem {
  id: string;
  unitId: string;
  subjectId: string;
  name: string;
  type: TopicType;
  color: string;
  order: number;
  pinned: boolean;
}

export interface TreeData {
  subjects: SubjectItem[];
  units: UnitItem[];
  topics: TopicItem[];
}

export interface UserSettings {
  defaultInk: InkColor;
  paper: PaperStyle;
  theme: 'day' | 'night';
  fontFamily: 'Kalam' | 'Patrick Hand' | 'Caveat';
  sidebarWidths: { left: number; right: number };
  lastTopicId: string | null;
}

export interface Block {
  id: string;
  color: string;
  content: Record<string, unknown>;
  ink?: InkColor;
  collapsed?: boolean;
  starred?: boolean;
}

export type FloatingImageItem = {
  id: string;
  type: 'image';
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  rotation?: number;
  locked?: boolean;
  caption?: string;
};

export type FloatingDrawingItem = {
  id: string;
  type: 'drawing';
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  locked?: boolean;
  scene: Record<string, unknown>;
  svgPreview?: string;
};

export type FloatingItem = FloatingImageItem | FloatingDrawingItem;

export interface PageDoc {
  version: 1;
  blocks: Block[];
  floating: FloatingItem[];
  ink: InkColor;
  paper: PaperStyle;
  headingColor?: string;
}

export interface PageResponse {
  page: {
    topicId: string;
    content: PageDoc;
    version: number;
    readOnly: boolean;
  };
}

export interface QAItem {
  id: string;
  question: { color: string; content: Record<string, unknown> };
  answer: { color: string; content: Record<string, unknown>; collapsed?: boolean };
  tag?: string;
  done?: boolean;
}

export interface QADoc {
  version: 1;
  items: QAItem[];
  floating: FloatingItem[];
  headingColor?: string;
}

export interface QAResponse {
  qa: {
    topicId: string;
    content: QADoc;
    version: number;
    readOnly: boolean;
  };
}
