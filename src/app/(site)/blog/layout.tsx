export default function BlogLayout({ children }: LayoutProps<"/blog">) {
  return <div className="px-(--site-gutter)">{children}</div>;
}
