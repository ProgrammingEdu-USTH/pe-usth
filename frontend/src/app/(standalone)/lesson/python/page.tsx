import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Programming EDU',
};

export default function LessonPythonPage() {
  notFound();
}
