import site from "../config/site.json";
import { renderIcon } from "../src/site/icon";

export const alt = site.name;
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return renderIcon(size);
}
