import { setEnabled } from "../playbooks/registry";
import { registry } from "./files";

export async function setRegisteredEnabled(id: string, on: boolean) {
  const versions = registry(process.cwd())
    .filter((entry) => entry.id === id)
    .map(({ version }) => version);
  if (!versions.length) throw new Error(`Playbook ${id} is not registered`);
  await setEnabled(id, Math.max(...versions), on);
}
