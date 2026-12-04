export default function DiffEditorLayout({ children }: LayoutProps<"/diffeditor">) {
  return <div className="px-(--site-gutter)">{children}</div>;
}
