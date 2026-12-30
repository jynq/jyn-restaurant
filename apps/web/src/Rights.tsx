import { version } from "../package.json";
import { useI18n } from "./i18n";

const YEAR = new Date().getFullYear();

export function Rights() {
  const { text } = useI18n();
  return <p className="rights">© {YEAR} Łukasz Filip Jyn. {text.rights} v{version}</p>;
}
