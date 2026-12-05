export function renderCard(
  template: string,
  summary: Record<string, string | number>,
  codeUrl: string,
) {
  return template.replace(/{{([^{}]+)}}/g, (_, key: string) => {
    if (key === "code_url") return codeUrl;
    if (!Object.hasOwn(summary, key)) {
      throw new Error(`Unknown dataset card placeholder: ${key}`);
    }
    const value = summary[key];
    return typeof value === "number"
      ? value.toLocaleString("en-US", { maximumFractionDigits: 20 })
      : value;
  });
}
