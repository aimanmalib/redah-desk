import site from "../config/site.json";
import { renderIcon } from "../src/site/icon";

export const alt = site.name;
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return renderIcon(size);
}
