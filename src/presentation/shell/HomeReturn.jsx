// The non-React exam template uses the same home-return class and visible label.
export function HomeReturn({ tone = "dark", ...props }) {
  return (
    <button type="button" className="home-return" data-tone={tone} {...props}>
      返回首页
    </button>
  );
}
