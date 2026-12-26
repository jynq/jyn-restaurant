import { useI18n } from "./i18n";

export function JynLogo() {
  const { text } = useI18n();
  return (
    <a className="jyn-logo" href={text.portfolioUrl} target="_blank" rel="noopener" aria-label={text.portfolioLabel}>
      <span>{"<"}</span>JYN<span>{"/>"}</span>
    </a>
  );
}
